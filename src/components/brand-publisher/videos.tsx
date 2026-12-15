"use client";

import { Film, RotateCcw, Trash2, UploadCloud, X } from "lucide-react";
import { useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { send } from "@/lib/brand-publisher/client";
import { dayAndClock, fileProblem, fileSize, plannedTimes } from "@/lib/brand-publisher/format";
import type { BrandDetails, QueuedVideo } from "@/lib/brand-publisher/types";
import { addUploads, cancelUpload, dismissUpload, getServerUploads, getUploads, retryUpload, subscribeUploads, type UploadJob } from "@/lib/brand-publisher/uploads";
import { Button, Confirm, Empty, Pill, Section, useAction } from "./ui";

export function Videos({ data, onChanged, onLocked }: { data: BrandDetails; onChanged: () => Promise<void>; onLocked: () => void }) {
  const { brand, videos, limits, canWrite, contentError, panelUrl } = data;
  const [removing, setRemoving] = useState<QueuedVideo | null>(null);
  const { running, run } = useAction(onLocked);
  const jobs = useSyncExternalStore(subscribeUploads, getUploads, getServerUploads).filter((job) => job.brandId === brand.id);
  const zone = brand.schedule.timezone;
  const planned = plannedTimes(videos, brand);
  const waiting = videos.filter((video) => !video.taken);

  return (
    <Section title="Videolar" description="Kuyruk eskiden yeniye yayınlanır. Her saatte sıradaki video gider." action={<Pill text={`${waiting.length} kuyrukta`} tone={waiting.length === 0 ? "bad" : brand.lowStock ? "warn" : "neutral"} />}>
      {canWrite ? (
        <DropZone brandId={brand.id} maxBytes={limits.uploadBytes} />
      ) : (
        <p className="rounded-lg border border-line bg-surface-muted p-4 text-[12px] leading-5 text-ink">
          Buradan yüklemek için Brand Publisher&apos;da Google hesabınızı bağlayın.{" "}
          <a href={`${panelUrl}/setup`} target="_blank" rel="noreferrer" className="font-semibold text-accent underline underline-offset-4">Kurulum sayfasını aç</a>
        </p>
      )}
      {jobs.length > 0 && <ul aria-label="Yüklemeler" className="mt-3 space-y-2">{jobs.map((job) => <UploadRow key={job.id} job={job} />)}</ul>}
      {contentError && <p role="alert" lang="az" className="mt-3 rounded-lg border border-danger/30 bg-danger-soft p-3 text-[12px] leading-5 text-danger">{contentError}</p>}
      {videos.length === 0 && !contentError && <Empty icon={Film} title="Kuyruk boş" text="Video ekleyin, ilk boş saatte yayınlanır." />}
      {videos.length > 0 && (
        <ol aria-label="Video kuyruğu" className="mt-4 divide-y divide-line">
          {videos.map((video) => {
            const position = waiting.indexOf(video) + 1;
            const time = planned.get(video.id);
            return (
              <li key={video.id} className="flex items-center gap-3 py-2.5">
                <span aria-hidden className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-ink/[.05] text-[12px] font-semibold tabular-nums text-muted">{video.taken ? "↗" : position}</span>
                <div className="min-w-0 flex-1">
                  <p className="break-words text-[13px] font-medium">{video.name}</p>
                  <p className="mt-0.5 text-[12px] text-muted">{fileSize(video.size)} · {dayAndClock(video.at, zone)} eklendi</p>
                </div>
                {video.taken ? (
                  <Pill text="yayınlanıyor" tone="warn" />
                ) : time ? (
                  <Pill text={`bugün ${time}`} tone={position === 1 ? "ok" : "neutral"} />
                ) : position === 1 ? (
                  <Pill text="sıradaki" tone="ok" />
                ) : null}
                {canWrite && !video.taken && (
                  <Button look="quietDanger" className="px-2.5" aria-label={`${video.name} videosunu kuyruktan çıkar`} onClick={() => setRemoving(video)}><Trash2 size={15} aria-hidden /></Button>
                )}
              </li>
            );
          })}
        </ol>
      )}
      {removing && (
        <Confirm
          danger
          title="Video kuyruktan çıkarılsın mı?"
          action="Kuyruktan çıkar"
          busy={running === "remove"}
          text={<><strong className="break-words text-ink">{removing.name}</strong> yayınlanmayacak. Dosya 30 gün Drive çöp kutusunda kalır.</>}
          onClose={() => setRemoving(null)}
          onConfirm={async () => {
            await run("remove", () => send(`brands/${brand.id}/videos/delete`, { file: removing.id }), "Video kuyruktan çıkarıldı");
            setRemoving(null);
            await onChanged();
          }}
        />
      )}
    </Section>
  );
}

function DropZone({ brandId, maxBytes }: { brandId: number; maxBytes: number }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const accept = (files: FileList | null) => {
    const good: File[] = [];
    for (const file of files ?? []) {
      const problem = fileProblem(file, maxBytes);
      if (problem) toast.error(`${file.name}: ${problem}`);
      else good.push(file);
    }
    if (good.length) addUploads(brandId, good);
  };
  return (
    <div
      onDragOver={(event) => { event.preventDefault(); setOver(true); }}
      onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false); }}
      onDrop={(event) => { event.preventDefault(); setOver(false); accept(event.dataTransfer.files); }}
      className={`flex flex-col items-center gap-3 rounded-lg border border-dashed px-4 py-6 text-center transition ${over ? "border-accent bg-accent-soft" : "border-line-strong bg-surface-muted"}`}
    >
      <UploadCloud size={24} className="text-accent" aria-hidden />
      <div>
        <p className="text-[13px] font-medium">Videoları buraya bırakın</p>
        <p className="mt-1 text-[12px] leading-5 text-muted">MP4 veya MOV, en fazla {Math.round(maxBytes / 1024 ** 2)} MB. Dosyalar doğrudan Google Drive&apos;a gider.</p>
      </div>
      <Button look="primary" onClick={() => input.current?.click()}>Video seç</Button>
      <input ref={input} type="file" multiple hidden aria-label="Video dosyaları" accept=".mp4,.mov,.m4v,video/mp4,video/quicktime" onChange={(event) => { accept(event.target.files); event.target.value = ""; }} />
    </div>
  );
}

function UploadRow({ job }: { job: UploadJob }) {
  const percent = job.file.size ? Math.floor((job.sent / job.file.size) * 100) : 0;
  const active = job.state === "uploading" || job.state === "retrying" || job.state === "waiting";
  const stopped = job.state === "failed" || job.state === "cancelled";
  const text =
    job.message ??
    {
      waiting: "Sırada",
      uploading: `${fileSize(job.sent)} / ${fileSize(job.file.size)} · %${percent}`,
      retrying: "Yeniden deneniyor",
      done: "Yüklendi",
      failed: "Yüklenemedi",
      cancelled: "İptal edildi",
    }[job.state];
  const tone = job.state === "failed" ? "text-danger" : job.state === "retrying" ? "text-warning" : "text-muted";
  return (
    <li className="rounded-lg border border-line bg-surface-muted p-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="min-w-0 flex-1 basis-40">
          <p className="break-words text-[13px] font-medium">{job.name}</p>
          <p role={job.state === "failed" ? "alert" : undefined} className={`mt-0.5 text-[12px] tabular-nums ${tone}`}>{text}</p>
        </div>
        {active && <Button look="quiet" className="px-2.5" aria-label={`${job.name} yüklemesini iptal et`} onClick={() => cancelUpload(job.id)}><X size={15} aria-hidden /></Button>}
        {stopped && (
          <div className="flex gap-1">
            <Button onClick={() => retryUpload(job.id)}><RotateCcw size={13} aria-hidden />Yeniden dene</Button>
            <Button look="quiet" className="px-2.5" aria-label={`${job.name} satırını kaldır`} onClick={() => dismissUpload(job.id)}><X size={15} aria-hidden /></Button>
          </div>
        )}
      </div>
      {!stopped && (
        <div role="progressbar" aria-label={job.name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-ink/10">
          <div className="h-full rounded-full bg-accent transition-[width] motion-reduce:transition-none" style={{ width: `${percent}%` }} />
        </div>
      )}
    </li>
  );
}
