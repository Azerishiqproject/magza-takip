import type { Pipeline, StoreStatus } from "./types";

/**
 * The one store choice of the section: which store the overview, the orders and the chats show.
 * The choice is remembered in the browser as the store's key and nothing else. No customer, order
 * or chat is ever kept there.
 */
export const STORE_STORAGE_KEY = "mithra-whatsapp-store";
/** Up to this many stores stand side by side as chips. More become a list to search in. */
export const CHIP_LIMIT = 5;
const KEY = /^[a-z][a-z0-9_]*$/;

type Named = Pick<StoreStatus, "key" | "name">;
type Box = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** A browser may refuse storage altogether; the section works without it. */
function box(): Box | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/** The store chosen on an earlier visit, or "" for all stores. Anything that is not a store key is not read. */
export function readStore(storage: Box | null = box()): string {
  try {
    const saved: unknown = storage?.getItem(STORE_STORAGE_KEY);
    return typeof saved === "string" && KEY.test(saved) ? saved : "";
  } catch {
    return "";
  }
}

/** Remembers the choice. "All stores" is remembered by keeping nothing. */
export function saveStore(store: string, storage: Box | null = box()): void {
  try {
    if (KEY.test(store)) storage?.setItem(STORE_STORAGE_KEY, store);
    else storage?.removeItem(STORE_STORAGE_KEY);
  } catch {
    // The choice still holds for this visit.
  }
}

/**
 * The store that is shown: the wanted one while the bot still has it, otherwise all of them ("").
 * With a single store there is nothing to choose between.
 */
export function chosenStore(stores: readonly Pick<StoreStatus, "key">[], wanted: unknown): string {
  return stores.length > 1 && typeof wanted === "string" && stores.some((store) => store.key === wanted) ? wanted : "";
}

export type StoreFilterShape = "none" | "chips" | "picker";

/** How the choice is offered: not at all for one store, as chips for a few, as a searchable list for many. */
export const storeFilterShape = (count: number): StoreFilterShape => (count < 2 ? "none" : count > CHIP_LIMIT ? "picker" : "chips");

/**
 * Letters as a search compares them. Azerbaijani has a dotted and a dotless i, and a keyboard in
 * capitals or in another layout gives the other one, so the two count as the same letter.
 */
const fold = (text: unknown): string => String(text ?? "").toLocaleLowerCase("az").replace(/ı/g, "i");

/** The stores whose name or key holds what was typed, in the bot's order. Nothing typed finds them all. */
export function searchStores<T extends Named>(stores: readonly T[], typed: string): T[] {
  const wanted = fold(typed.trim());
  return wanted ? stores.filter((store) => [store.name, store.key].some((text) => fold(text).includes(wanted))) : [...stores];
}

/** The stores a choice shows: the chosen one, or all of them. */
export function shownStores<T extends Pick<StoreStatus, "key">>(stores: readonly T[], store: string): T[] {
  return store ? stores.filter((item) => item.key === store) : [...stores];
}

const PIPELINE = ["awaiting", "confirmed", "shipped", "toCall"] as const;
const whole = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);

/** The pipelines of the given stores as one. null when none of them reports one, which an older bot never does. */
export function pipelineOf(stores: readonly Pick<StoreStatus, "pipeline">[]): Pipeline | null {
  const reported = stores.map((store) => store.pipeline).filter((pipeline): pipeline is Pipeline => Boolean(pipeline) && typeof pipeline === "object");
  if (!reported.length) return null;
  const sum: Pipeline = { awaiting: 0, confirmed: 0, shipped: 0, toCall: 0 };
  for (const pipeline of reported) for (const stage of PIPELINE) sum[stage] += whole(pipeline[stage]);
  return sum;
}
