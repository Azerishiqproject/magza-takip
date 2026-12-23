/**
 * What is being written to each customer. A draft stays with its chat while the person looks at
 * other chats and tabs, and never shows up in another one. Nothing here outlives the page.
 */
type Draft = { text: string; attempt?: { text: string; key: string } };

export const REPLY_LIMIT = 4000;
const drafts = new Map<string, Draft>();

export const chatKey = (chat: { store: string; id: number }) => `${chat.store}/${chat.id}`;

export const getDraft = (chat: string): string => drafts.get(chat)?.text ?? "";

export function setDraft(chat: string, text: string): void {
  const attempt = drafts.get(chat)?.attempt;
  if (text || attempt) drafts.set(chat, { text, attempt });
  else drafts.delete(chat);
}

/** A key the bot accepts: 8 to 64 letters, digits, "_" or "-". */
function newKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  // Pages opened over plain http on another machine have no randomUUID.
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12).padEnd(10, "0")}`;
}

/**
 * The key that goes to the bot with a message. The bot sends each key only once, so the same text
 * tried again after a failure keeps its key: if the first try did reach the customer, the second
 * cannot reach them again. A text that was changed is another message and gets a key of its own.
 */
export function sendKey(chat: string, text: string, make: () => string = newKey): string {
  const draft = drafts.get(chat);
  if (draft?.attempt?.text === text) return draft.attempt.key;
  const key = make();
  drafts.set(chat, { text: draft?.text ?? text, attempt: { text, key } });
  return key;
}

/** The message went out: its text and its key are done with. */
export const forgetDraft = (chat: string): void => void drafts.delete(chat);

/** When the section locks, what was being written goes with everything else. */
export const clearDrafts = (): void => drafts.clear();

/** What a reply looks like against the rules: trimmed, not empty, at most 4000 characters. */
export function checkReply(written: string): { text: string; ready: boolean; over: boolean; near: boolean; size: number } {
  const text = written.trim();
  const over = text.length > REPLY_LIMIT;
  return { text, ready: text.length > 0 && !over, over, near: text.length >= REPLY_LIMIT * 0.9, size: text.length };
}

/** A reply the bot refused for a reason that typing again cannot change. `theirs` is the customer's last message of that moment. */
export type Refusal = { code: string; text: string; theirs: number };

/**
 * Whether a refused reply still keeps the box closed. The 24 hours of WhatsApp start again with
 * the customer's next message, so that refusal ends there. A chat on another channel stays closed.
 */
export function stillRefused(refusal: Refusal | null, lastTheirs: number): boolean {
  if (!refusal) return false;
  if (refusal.code === "not-whatsapp") return true;
  return refusal.code === "window-closed" && refusal.theirs === lastTheirs;
}

export type Sent = { id: number; after: number; text: string; at: string };

/**
 * Replies that were sent from here and are not in the bot's list yet. Each is shown under the
 * messages until the bot's list holds it, so a sent message is on the screen at once and never twice.
 */
export function unconfirmed(sent: Sent[], messages: { id: number; author: string; text: string }[]): Sent[] {
  const taken = new Set<number>();
  return sent.filter((mine) => {
    const match = messages.find((message) => message.id > mine.after && message.author === "human" && message.text === mine.text && !taken.has(message.id));
    if (match) taken.add(match.id);
    return !match;
  });
}
