/** What Brand Publisher's `/api/v1` answers with. Times are ISO strings; texts in `error`, `message` and `fix` are Azerbaijani. */
export type Platform = "instagram" | "tiktok";
export type SlotStatus = "pending" | "done" | "skipped_empty" | "skipped_late" | "skipped_paused" | "blocked" | "cancelled";
export type TargetStatus = "queued" | "uploading" | "processing" | "published" | "failed";

export type BrandAccount = {
  id: number;
  platform: Platform;
  username: string;
  status: "active" | "needs_reconnect";
  driver: "instagram" | "tiktok_draft" | "tiktok_direct";
  error: string | null;
};
export type BrandSchedule = { postsPerDay: number; windowStart: string; windowEnd: string; timezone: string };
export type BrandSlot = { id: number; at: string; status: SlotStatus; note: string | null };
export type Brand = {
  id: number;
  name: string;
  present: boolean;
  paused: boolean;
  queue: number;
  captions: number;
  lowStock: boolean;
  schedule: BrandSchedule;
  accounts: BrandAccount[];
  slots: BrandSlot[];
};
export type Problem = { key: string; level: "warn" | "error"; message: string; fix: string; brandId: number | null; since: string };
export type Overview = {
  panelUrl: string;
  dryRun: boolean;
  setup: { ready: boolean; missing: string[] };
  problems: Problem[];
  brands: Brand[];
};

export type QueuedVideo = { id: string; name: string; size: number; at: string; taken: boolean };
export type Caption = { id: string; text: string; at: string; problem: string | null };
export type PostTarget = {
  id: number;
  platform: Platform;
  username: string;
  status: TargetStatus;
  draft: boolean;
  link: string | null;
  error: string | null;
};
export type Post = { id: number; brandId: number; brandName: string; at: string; file: string; caption: string; manual: boolean; targets: PostTarget[] };
export type Limits = { uploadBytes: number; captionLength: number; captionHashtags: number };
export type BrandDetails = {
  panelUrl: string;
  dryRun: boolean;
  brand: Brand;
  videos: QueuedVideo[];
  captions: Caption[];
  contentError: string | null;
  canWrite: boolean;
  posts: Post[];
  limits: Limits;
};
export type LogEvent = { id: number; at: string; level: "info" | "warn" | "error"; message: string };
