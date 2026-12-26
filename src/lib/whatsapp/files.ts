import type { ChatMessage } from "./types";

/** The files of a customer that open inside the chat. Everything else stays a note that the file is in Telegram. */
export type Opened = "audio" | "image";

/**
 * What the browser is allowed to play or show. A customer chooses the file, so the kind is checked
 * here as well as in the bot: an "image" that is really SVG or HTML could carry a script.
 */
const SHOWN: Record<Opened, RegExp> = {
  audio: /^audio\/(ogg|opus|mpeg|mp3|mp4|aac|amr|wav|x-wav|webm|m4a|x-m4a)$/,
  image: /^image\/(jpeg|png|webp|gif)$/,
};
/** A little over what the bot sends at most (3 MB), written as base64. */
const LONGEST = 4_200_000;

/** How a message's file opens here, or null when it only says that the file is in Telegram. */
export function opensHere(message: Pick<ChatMessage, "author" | "file" | "fileType">): Opened | null {
  if (!message.file || message.author !== "customer") return null;
  return message.fileType === "audio" || message.fileType === "image" ? message.fileType : null;
}

/**
 * The file the bot answered with, ready for the browser to play or show. Null when the answer is
 * not the kind of file that was asked for, or is not a file at all.
 */
export function fileBlob(answer: unknown, wanted: Opened): Blob | null {
  if (!answer || typeof answer !== "object") return null;
  const { type, mime, data } = answer as Record<string, unknown>;
  if (type !== wanted || typeof mime !== "string" || !SHOWN[wanted].test(mime)) return null;
  if (typeof data !== "string" || !data || data.length > LONGEST || data.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return null;
  const text = atob(data);
  const bytes = new Uint8Array(text.length);
  for (let at = 0; at < text.length; at++) bytes[at] = text.charCodeAt(at);
  return new Blob([bytes], { type: mime });
}
