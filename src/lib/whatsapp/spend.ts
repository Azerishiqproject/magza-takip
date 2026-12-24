import type { Budget, Spend, SpendPart, StoreStatus } from "./types";
import type { Tone } from "./format";

/**
 * What the bot spends: paid WhatsApp template messages and the tokens of its AI replies, in US dollars.
 * The bot counts and prices them; the page only adds stores up and writes the numbers. An amount is
 * null when the bot had no price to count with. Then the page shows the count and no invented money.
 */
const count = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0);
const money = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null);
const plus = (a: number | null, b: number | null): number | null => (a === null || b === null ? null : Math.round((a + b) * 10_000) / 10_000);

const NOTHING: SpendPart = {
  whatsapp: { messages: 0, amount: 0, exact: true },
  ai: { replies: 0, inputTokens: 0, cachedTokens: 0, outputTokens: 0, amount: 0 },
  total: 0,
};

/** One part as the bot sent it, with anything missing or broken read as "nothing counted, amount unknown". */
function part(sent: unknown): SpendPart {
  const given = (sent && typeof sent === "object" ? sent : {}) as Partial<SpendPart>;
  const whatsapp = (given.whatsapp ?? {}) as Partial<SpendPart["whatsapp"]>;
  const ai = (given.ai ?? {}) as Partial<SpendPart["ai"]>;
  return {
    whatsapp: { messages: count(whatsapp.messages), amount: money(whatsapp.amount), exact: whatsapp.exact === true },
    ai: { replies: count(ai.replies), inputTokens: count(ai.inputTokens), cachedTokens: count(ai.cachedTokens), outputTokens: count(ai.outputTokens), amount: money(ai.amount) },
    total: money(given.total),
  };
}

function add(a: SpendPart, b: SpendPart): SpendPart {
  return {
    whatsapp: { messages: a.whatsapp.messages + b.whatsapp.messages, amount: plus(a.whatsapp.amount, b.whatsapp.amount), exact: a.whatsapp.exact && b.whatsapp.exact },
    ai: {
      replies: a.ai.replies + b.ai.replies, inputTokens: a.ai.inputTokens + b.ai.inputTokens, cachedTokens: a.ai.cachedTokens + b.ai.cachedTokens,
      outputTokens: a.ai.outputTokens + b.ai.outputTokens, amount: plus(a.ai.amount, b.ai.amount),
    },
    total: plus(a.total, b.total),
  };
}

/** The spending of the given stores as one. null when none of them reports any, which an older bot never does. */
export function spendOf(stores: readonly Pick<StoreStatus, "spend">[]): Spend | null {
  const reported = stores.map((store) => store.spend).filter((spend): spend is Spend => Boolean(spend) && typeof spend === "object");
  if (!reported.length) return null;
  return reported.reduce<Spend>((sum, spend) => ({ today: add(sum.today, part(spend.today)), month: add(sum.month, part(spend.month)) }), { today: NOTHING, month: NOTHING });
}

/** "$0.42", "$12.00"; under a cent "$0.0040", so a small amount does not read as nothing. Unknown is a dash. */
export function usd(amount: number | null | undefined): string {
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount < 0) return "—";
  return "$" + (amount > 0 && amount < 0.01 ? amount.toFixed(4) : amount.toFixed(2));
}

export type BudgetState = { monthly: number; spent: number | null; percent: number | null; tone: Tone };

/** The monthly budget of all stores together. null when none is set. From 80% it warns, from 100% it is over. */
export function budgetOf(budget: Budget | null | undefined): BudgetState | null {
  const monthly = money(budget?.monthly);
  if (!monthly) return null;
  const spent = money(budget?.spent);
  const percent = spent === null ? null : Math.floor((spent / monthly) * 100);
  return { monthly, spent, percent, tone: percent === null ? "neutral" : percent >= 100 ? "bad" : percent >= 80 ? "warn" : "ok" };
}
