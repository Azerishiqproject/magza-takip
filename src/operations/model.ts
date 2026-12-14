import type { Order } from "../lib/types";
import { z } from "zod";

export const brands = {
  BEL: { name: "BelviaMed", color: "#38d4bc" },
  SIB: { name: "Sibotes", color: "#80baff" },
  DEC: { name: "DeCobra", color: "#f5b965" },
  VEL: { name: "Velora", color: "#bd9bfa" },
};
export const brandKeys = Object.keys(brands) as Brand[];
export type Brand = keyof typeof brands;
export const brandSchema = z.enum(["BEL", "SIB", "DEC", "VEL"]);
export const configSchema = z
  .object({
    enabled: z.boolean(),
    initial: z.boolean(),
    location: z.boolean(),
    thanks: z.boolean(),
    ai: z.boolean(),
    handoff: z.boolean(),
    reminder: z.number().int().min(0).max(1440),
    from: z.number().int().min(0).max(23),
    until: z.number().int().min(1).max(24),
    limit: z.number().int().min(0).max(100000),
    tone: z.string().trim().max(1200),
    faq: z.string().max(3000),
    shipping: z.string().max(1000),
    examples: z.string().max(1800),
  })
  .refine((c) => c.until > c.from, "Mesai bitişi başlangıçtan sonra olmalı.");
export type Settings = z.infer<typeof configSchema>;
export const defaults: Settings = {
  enabled: true,
  initial: true,
  location: true,
  thanks: true,
  ai: false,
  handoff: true,
  reminder: 0,
  from: 0,
  until: 24,
  limit: 10000,
  tone: "Qısa, səmimi və nəzakətli yaz. Azərbaycan dilində cavab ver.",
  faq: "",
  shipping: "Təsdiqlənməmiş çatdırılma saatı vəd etmə.",
  examples: "",
};
export type Member = { id: string; name: string; role: "admin" | "agent" };
export type Customer = { id: string; name: string; phone: string; note: string; blocked: boolean };
export type Chat = {
  id: string;
  orderId: string;
  at: string;
  from: "team" | "client" | "draft";
  text: string;
};
export type Operation = Order & {
  shopifyId: string;
  code: string;
  brand: Brand;
  customerId: string;
  paused: boolean;
  attention: boolean;
  assigned: string;
  courierAt?: string;
  reminderAt?: string;
  reminded?: boolean;
  location?: { lat: number; lng: number };
};
export type Review = {
  id: string;
  brand: Brand;
  shopifyId: string;
  reason: string;
  at: string;
  state: string;
  input?: Incoming;
};
export type Log = { id: string; actor: string; action: string; target: string; at: string };
export type Incoming = {
  brand: Brand;
  shopifyId: string;
  customerName: string;
  phone: string;
  amount: number;
  currency: string;
  lines: { sku: string; quantity: number }[];
  createdAt: string;
};
export function stage(o: Operation) {
  if (o.status === "cancelled") return "İptal";
  if (o.status === "completed") return "Teslim edildi";
  if (o.attention) return "Admin gerekli";
  if (o.courierAt) return "Karqo";
  return {
    new: "Yeni",
    contacted: "Wait",
    responded: "Cevap geldi",
    addressed: "Konum",
    delivered: "Teslim edildi",
  }[o.stage];
}
export function businessTime(c: Settings, now = new Date()) {
  const hour = (now.getUTCHours() + 4) % 24;
  return hour >= c.from && hour < c.until;
}
export function sampleReply(message: string, c: Settings) {
  if (/sabah|bu gün|bugün|saat|vaxt|ne zaman|zaman|nə vaxt|ne vaxt/i.test(message))
    return "Çatdırılma vaxtını dəqiqləşdirib sizə məlumat verəcəyik.";
  return c.location
    ? "Salam! Zəhmət olmasa, çatdırılma üçün lokasiyanızı göndərərdiniz 🙏"
    : "Salam! Sizə necə kömək edə bilərik?";
}
