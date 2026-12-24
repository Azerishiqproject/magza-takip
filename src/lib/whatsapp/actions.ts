import type { BulkAction, BulkResult, Order, OrderAction, OrderRef } from "./types";

/**
 * What can be done to an order, and to many at once. The bot says per order what it takes right
 * now; this page only offers that, so a button that is shown is a button that works.
 */
export const ORDER_ACTIONS: readonly OrderAction[] = ["confirm", "resend", "ship", "deliver", "return", "undo"];
/** The routine steps that are offered for many orders at once. A return is marked one order at a time. */
export const BULK_ACTIONS: readonly BulkAction[] = ["confirm", "ship", "deliver"];
/** How many orders the bot takes in one bulk change. */
export const BULK_LIMIT = 100;

export const orderKey = (order: OrderRef) => `${order.store}/${order.id}`;

/**
 * The actions an order takes, in the order of its life. An older bot says it with two flags instead
 * of a list. An action a newer bot may know and this page does not is left out.
 */
export function orderActions(order: Partial<Pick<Order, "actions" | "canConfirm" | "canResend">>): OrderAction[] {
  const listed = order.actions;
  if (Array.isArray(listed)) return ORDER_ACTIONS.filter((action) => listed.includes(action));
  return ORDER_ACTIONS.filter((action) => (action === "confirm" && order.canConfirm === true) || (action === "resend" && order.canResend === true));
}

/** The chosen orders that are still in the list: one that left it after a refresh is no longer chosen. */
export function keepShown(selected: readonly string[], orders: readonly OrderRef[]): string[] {
  const shown = new Set(orders.map(orderKey));
  return selected.filter((key, index) => shown.has(key) && selected.indexOf(key) === index);
}

/** Chooses or releases orders, keeping the order in which they were chosen. */
export function toggleKeys(selected: readonly string[], keys: readonly string[], on: boolean): string[] {
  if (!on) return selected.filter((key) => !keys.includes(key));
  return [...selected, ...keys.filter((key, index) => !selected.includes(key) && keys.indexOf(key) === index)];
}

/** The bulk actions that at least one of the chosen orders takes. */
export function bulkChoices(orders: readonly Order[], selected: readonly string[]): BulkAction[] {
  const chosen = orders.filter((order) => selected.includes(orderKey(order)));
  return BULK_ACTIONS.filter((action) => chosen.some((order) => orderActions(order).includes(action)));
}

export type BulkPlan = { targets: OrderRef[]; skipped: string[] };

/** Which of the chosen orders an action goes to. Those that do not take it are passed over, not sent. */
export function bulkPlan(orders: readonly Order[], selected: readonly string[], action: BulkAction): BulkPlan {
  const plan: BulkPlan = { targets: [], skipped: [] };
  for (const order of orders) {
    const key = orderKey(order);
    if (!selected.includes(key)) continue;
    if (orderActions(order).includes(action)) plan.targets.push({ store: order.store, id: order.id });
    else plan.skipped.push(key);
  }
  return plan;
}

/** A long list in pieces the bot takes one at a time. */
export function chunks<T>(list: readonly T[], size: number = BULK_LIMIT): T[][] {
  const step = Math.max(1, Math.floor(size) || 1);
  const parts: T[][] = [];
  for (let at = 0; at < list.length; at += step) parts.push(list.slice(at, at + step));
  return parts;
}

export type BulkOutcome = {
  /** Orders the bot changed. */
  done: number;
  /** Orders that stayed as they were: passed over here, or refused by the bot. */
  left: number;
  /** What stays chosen afterwards: everything that was not changed, so it can be tried another way. */
  keep: string[];
  /** The bot's sentence about the first order it refused. */
  error: string | null;
};

/**
 * How a bulk change ended. An order the bot said nothing about counts as not changed: the list is
 * read again afterwards and shows what really happened to it.
 */
export function bulkOutcome(plan: BulkPlan, results: readonly BulkResult[]): BulkOutcome {
  const answers = new Map<string, BulkResult>();
  for (const result of Array.isArray(results) ? results : []) {
    if (result && typeof result.store === "string" && typeof result.id === "string" && !answers.has(orderKey(result))) answers.set(orderKey(result), result);
  }
  const refused = plan.targets.filter((target) => answers.get(orderKey(target))?.ok !== true);
  const first = refused.map((target) => answers.get(orderKey(target))?.error).find((error) => typeof error === "string" && error.trim());
  return {
    done: plan.targets.length - refused.length,
    left: plan.skipped.length + refused.length,
    keep: [...plan.skipped, ...refused.map(orderKey)],
    error: first?.trim() ?? null,
  };
}
