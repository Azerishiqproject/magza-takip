"use client";

import { MessageSquareText, Pencil, Plus, Trash2 } from "lucide-react";
import { useId, useState } from "react";
import { send } from "@/lib/brand-publisher/client";
import { captionSize } from "@/lib/brand-publisher/format";
import { t } from "@/lib/brand-publisher/text";
import type { BrandDetails, Caption, Limits } from "@/lib/brand-publisher/types";
import { Button, Confirm, Empty, Pill, Section, useAction } from "./ui";

export function Captions({ data, onChanged, onLocked }: { data: BrandDetails; onChanged: () => Promise<void>; onLocked: () => void }) {
  const { brand, captions, limits, canWrite, contentError } = data;
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [removing, setRemoving] = useState<Caption | null>(null);
  const { running, run } = useAction(onLocked);
  const usable = captions.filter((caption) => !caption.problem).length;

  const close = () => {
    setAdding(false);
    setEditing(null);
  };
  const save = async (text: string, id?: string) => {
    const saved = id
      ? await run("save", () => send(`brands/${brand.id}/captions/update`, { file: id, text }), t("Metin kaydedildi"))
      : await run("save", () => send(`brands/${brand.id}/captions`, { text }), t("Metin eklendi"));
    if (!saved) return;
    await onChanged();
    close();
  };

  return (
    <Section
      title={t("Açıklama metinleri")}
      description={t("Her videoya bunlardan biri seçilir. Hepsi bir kez kullanılmadan hiçbiri tekrarlanmaz.")}
      action={
        <div className="flex items-center gap-2">
          <Pill text={t("{0} metin", [usable])} tone={usable === 0 ? "bad" : "neutral"} />
          {canWrite && !adding && <Button onClick={() => { setEditing(null); setAdding(true); }}><Plus size={14} aria-hidden />{t("Yeni metin")}</Button>}
        </div>
      }
    >
      {adding && <Editor limits={limits} busy={running === "save"} onSave={(text) => save(text)} onClose={close} />}
      {captions.length === 0 && !contentError && !adding && <Empty icon={MessageSquareText} title={t("Henüz metin yok")} text={t("Açıklama metni olmadan video yayınlanmaz.")} />}
      {captions.length > 0 && (
        <ul aria-label={t("Metin listesi")} className={`divide-y divide-line ${adding ? "mt-4" : ""}`}>
          {captions.map((caption) => {
            const size = captionSize(caption.text);
            return (
              <li key={caption.id} className="py-3.5 first:pt-0 last:pb-0">
                {editing === caption.id ? (
                  <Editor initial={caption.text} limits={limits} busy={running === "save"} onSave={(text) => save(text, caption.id)} onClose={close} />
                ) : (
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-5 whitespace-pre-line break-words text-[13px] leading-6 text-ink">{caption.text || t("(metin okunamadı)")}</p>
                      <p className="mt-1.5 text-[12px] text-muted">{t("{0} karakter", [size.characters])} · {t("{0} etiket", [size.hashtags])}</p>
                      {caption.problem && <p className="mt-1 text-[12px] text-danger">{t("Kullanılmayacak:")} <span lang="az">{caption.problem}</span></p>}
                    </div>
                    {canWrite && (
                      <div className="flex shrink-0">
                        <Button look="quiet" className="px-2.5" aria-label={t("Metni düzenle")} onClick={() => { setAdding(false); setEditing(caption.id); }}><Pencil size={14} aria-hidden /></Button>
                        <Button look="quietDanger" className="px-2.5" aria-label={t("Metni sil")} onClick={() => setRemoving(caption)}><Trash2 size={15} aria-hidden /></Button>
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {removing && (
        <Confirm
          danger
          title={t("Metin silinsin mi?")}
          action={t("Metni sil")}
          busy={running === "remove"}
          text={<><span className="line-clamp-3 whitespace-pre-line break-words text-ink">{removing.text}</span><span className="mt-2 block">{t("Dosya 30 gün Drive çöp kutusunda kalır.")}</span></>}
          onClose={() => setRemoving(null)}
          onConfirm={async () => {
            await run("remove", () => send(`brands/${brand.id}/captions/delete`, { file: removing.id }), t("Metin silindi"));
            setRemoving(null);
            await onChanged();
          }}
        />
      )}
    </Section>
  );
}

function Editor({ initial = "", limits, busy, onSave, onClose }: { initial?: string; limits: Limits; busy: boolean; onSave: (text: string) => void; onClose: () => void }) {
  const [text, setText] = useState(initial);
  const id = useId();
  const { characters, hashtags } = captionSize(text);
  const tooLong = characters > limits.captionLength;
  const tooMany = hashtags > limits.captionHashtags;
  const ready = characters > 0 && !tooLong && !tooMany && text !== initial;
  return (
    <form
      className="rounded-lg border border-line bg-surface-muted p-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (ready && !busy) onSave(text);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !busy) onClose();
        if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) event.currentTarget.requestSubmit();
      }}
    >
      <label htmlFor={id} className="mb-1.5 block text-[12px] font-medium text-muted">{t(initial ? "Metni düzenle" : "Yeni metin")}</label>
      <textarea id={id} autoFocus rows={7} value={text} disabled={busy} onChange={(event) => setText(event.target.value)} aria-describedby={`${id}-size`} className="input resize-y leading-6" placeholder={t("Videonun altında görünecek metin, emojiler ve etiketler")} />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p id={`${id}-size`} className="text-[12px] tabular-nums text-muted">
          <span className={tooLong ? "font-semibold text-danger" : ""}>{t("{0} karakter", [`${characters} / ${limits.captionLength}`])}</span>
          {" · "}
          <span className={tooMany ? "font-semibold text-danger" : ""}>{t("{0} etiket", [`${hashtags} / ${limits.captionHashtags}`])}</span>
        </p>
        <div className="flex gap-2">
          <Button look="quiet" disabled={busy} onClick={onClose}>{t("Vazgeç")}</Button>
          <Button type="submit" look="primary" busy={busy} disabled={!ready}>{t("Kaydet")}</Button>
        </div>
      </div>
    </form>
  );
}
