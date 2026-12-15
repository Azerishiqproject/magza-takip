import { asError, send } from "./client";
import { t } from "./text";

/**
 * Video uploads, kept outside the page so they go on while the person looks at another part of
 * Mithra. The bytes go from the browser straight to Google Drive in resumable pieces; Mithra and
 * Brand Publisher only start the upload and hear that it is finished.
 */
export type UploadState = "waiting" | "uploading" | "retrying" | "done" | "failed" | "cancelled";
export type UploadJob = { id: number; brandId: number; file: File; name: string; sent: number; state: UploadState; message?: string };
export type UploadResult = { brandId: number; done: number; failed: number; queue: number | null };

const CHUNK = 8 * 1024 * 1024; // Drive wants a multiple of 256 KiB for every piece but the last.
const MAX_RETRIES = 6;

let jobs: readonly UploadJob[] = [];
let nextId = 1;
let running = false;
const requests = new Map<number, XMLHttpRequest>();
const listeners = new Set<() => void>();
const resultListeners = new Set<(result: UploadResult) => void>();

const EMPTY: readonly UploadJob[] = [];
export const getUploads = () => jobs;
export const getServerUploads = () => EMPTY;
export function subscribeUploads(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
export function onUploadResult(listener: (result: UploadResult) => void) {
  resultListeners.add(listener);
  return () => void resultListeners.delete(listener);
}

function publish(next: readonly UploadJob[]) {
  jobs = next;
  listeners.forEach((listener) => listener());
}
const find = (id: number) => jobs.find((job) => job.id === id);
const update = (id: number, change: Partial<UploadJob>) => publish(jobs.map((job) => (job.id === id ? { ...job, ...change } : job)));

const warnBeforeLeaving = (event: BeforeUnloadEvent) => event.preventDefault();

export function addUploads(brandId: number, files: File[]) {
  publish([...jobs, ...files.map((file) => ({ id: nextId++, brandId, file, name: file.name, sent: 0, state: "waiting" as const }))]);
  void run();
}
export function cancelUpload(id: number) {
  update(id, { state: "cancelled", message: undefined });
  requests.get(id)?.abort();
}
export function retryUpload(id: number) {
  update(id, { state: "waiting", sent: 0, message: undefined });
  void run();
}
export const dismissUpload = (id: number) => publish(jobs.filter((job) => job.id !== id));

class UploadError extends Error {
  constructor(message: string, readonly temporary = false) {
    super(message);
  }
}

function put(id: number, url: string, range: string, body: Blob | null, onProgress?: (bytes: number) => void): Promise<XMLHttpRequest> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    requests.set(id, xhr);
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Range", range);
    if (onProgress) xhr.upload.onprogress = (event) => onProgress(event.loaded);
    xhr.onload = () => resolve(xhr);
    xhr.onerror = () => reject(new UploadError(t("Bağlantı kesildi"), true));
    xhr.onabort = () => reject(new UploadError(t("İptal edildi")));
    xhr.send(body);
  });
}

/** The first byte Drive still needs, from its 308 answer. */
function nextByte(xhr: XMLHttpRequest, fallback: number): number {
  const match = /bytes=0-(\d+)/.exec(xhr.getResponseHeader("Range") ?? "");
  return match ? Number(match[1]) + 1 : fallback;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const cancelled = (id: number) => find(id)?.state === "cancelled";

async function transfer({ id, brandId, file }: UploadJob): Promise<void> {
  const { url, name } = await send<{ url: string; name: string }>(`brands/${brandId}/uploads`, { name: file.name, size: file.size, type: file.type });
  if (cancelled(id)) return;
  update(id, { name });
  let offset = 0;
  let failures = 0;
  while (offset < file.size) {
    const end = Math.min(offset + CHUNK, file.size);
    try {
      const start = offset;
      const xhr = await put(id, url, `bytes ${start}-${end - 1}/${file.size}`, file.slice(start, end), (bytes) =>
        update(id, { sent: Math.min(file.size, start + bytes) }),
      );
      if (xhr.status === 200 || xhr.status === 201) return;
      if (xhr.status === 308) {
        offset = nextByte(xhr, end);
        failures = 0;
        continue;
      }
      if (xhr.status === 404 || xhr.status === 410) throw new UploadError(t("Yükleme oturumunun süresi doldu. Yeniden deneyin."));
      throw new UploadError(t("Drive yüklemeyi kabul etmedi ({0})", [xhr.status]), xhr.status >= 500 || xhr.status === 429);
    } catch (error) {
      if (cancelled(id) || !(error instanceof UploadError) || !error.temporary || ++failures > MAX_RETRIES) throw error;
      update(id, { state: "retrying", message: t("{0}. Yeniden deneniyor ({1}/{2})", [error.message, failures, MAX_RETRIES]) });
      await wait(Math.min(1000 * 2 ** failures, 20_000));
      if (cancelled(id)) return;
      // Drive says how much it has; when it cannot be asked either, the same piece is sent again.
      const probe = await put(id, url, `bytes */${file.size}`, null).catch(() => null);
      if (probe?.status === 200 || probe?.status === 201) return;
      if (probe?.status === 308) offset = nextByte(probe, offset);
      if (cancelled(id)) return;
      update(id, { state: "uploading", sent: offset, message: undefined });
    }
  }
}

async function report(brandId: number): Promise<void> {
  const mine = jobs.filter((job) => job.brandId === brandId);
  const done = mine.filter((job) => job.state === "done");
  const failed = mine.filter((job) => job.state === "failed").length;
  if (!done.length && !failed) return;
  const answer = done.length
    ? await send<{ queue: number }>(`brands/${brandId}/uploads/finished`, { names: done.map((job) => job.name) }).catch(() => null)
    : null;
  // Finished videos are shown in the queue from here on.
  publish(jobs.filter((job) => !done.some((item) => item.id === job.id)));
  resultListeners.forEach((listener) => listener({ brandId, done: done.length, failed, queue: answer?.queue ?? null }));
}

async function run(): Promise<void> {
  if (running) return;
  running = true;
  window.addEventListener("beforeunload", warnBeforeLeaving);
  const touched = new Set<number>();
  try {
    for (let job = jobs.find((item) => item.state === "waiting"); job; job = jobs.find((item) => item.state === "waiting")) {
      touched.add(job.brandId);
      update(job.id, { state: "uploading" });
      try {
        await transfer(job);
        if (!cancelled(job.id)) update(job.id, { state: "done", sent: job.file.size });
      } catch (error) {
        const message = error instanceof UploadError ? error.message : asError(error).message;
        if (!cancelled(job.id)) update(job.id, { state: "failed", message });
      } finally {
        requests.delete(job.id);
      }
    }
  } finally {
    window.removeEventListener("beforeunload", warnBeforeLeaving);
    running = false;
  }
  for (const brandId of touched) await report(brandId);
}
