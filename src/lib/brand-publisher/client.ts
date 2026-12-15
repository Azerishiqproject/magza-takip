import type { Message } from "./messages";
import { API_PATH } from "./proxy";
import { t } from "./text";

/** Every code the bridge or Brand Publisher can answer with that has a fixed meaning here. */
const MESSAGES: Record<string, Message> = {
  unauthorized: "Oturum sona erdi. Panel parolasıyla yeniden giriş yapın.",
  "wrong-password": "Parola yanlış.",
  "rate-limited": "Çok fazla hatalı deneme yapıldı. 15 dakika sonra yeniden deneyin.",
  "not-configured": "Brand Publisher panelinin parolası henüz belirlenmemiş. Önce paneli açıp parola belirleyin.",
  "not-linked": "Brand Publisher adresi tanımlı değil. Sunucuda BRAND_PUBLISHER_URL değerini ekleyin.",
  outdated: "Brand Publisher bu sayfayı henüz desteklemiyor. Önce oradaki API sürümünü yayınlayın.",
  unreachable: "Brand Publisher yanıt vermiyor. Biraz sonra yeniden deneyin.",
  offline: "Mithra sunucusuna ulaşılamadı. Sunucu kapalı veya internet bağlantınız kesilmiş olabilir.",
};

export class PublisherError extends Error {
  constructor(readonly code: string, detail?: string) {
    super(MESSAGES[code] ? t(MESSAGES[code]) : (detail ?? t("İşlem tamamlanamadı. Yeniden deneyin.")));
  }
}

async function call<T>(method: "GET" | "POST" | "DELETE", path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_PATH}/${path}`, {
      method,
      cache: "no-store",
      ...(method === "GET" ? {} : { headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}) }),
    });
  } catch {
    throw new PublisherError("offline");
  }
  const json = (await response.json().catch(() => ({}))) as { code?: string; error?: string };
  if (!response.ok) throw new PublisherError(json.code ?? "failed", json.error || undefined);
  return json as T;
}

export const read = <T>(path: string) => call<T>("GET", path);
export const send = <T = { ok: true }>(path: string, body?: unknown) => call<T>("POST", path, body);
export const signIn = (password: string) => call("POST", "session", { password });
export const signOut = () => call("DELETE", "session");

export const asError = (error: unknown) => (error instanceof PublisherError ? error : new PublisherError("failed"));
