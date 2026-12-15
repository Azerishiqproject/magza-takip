/**
 * The server side of the Brand Publisher page. The browser talks only to Mithra; this passes the
 * allowed calls on to Brand Publisher's API with the token it was given at sign-in. The token stays
 * in an HttpOnly cookie, so no script can read it, and Mithra itself stores nothing.
 */
export const SESSION_COOKIE = "mithra_bp";
export const API_PATH = "/api/brand-publisher";
const PRODUCTION_URL = "https://brand-publisher-production.up.railway.app";
const MAX_BODY = 64 * 1024;
const TIMEOUT_MS = 55_000;

const READABLE = /^(overview|history|events|brands\/\d+)$/;
const CALLABLE =
  /^(sync|problems\/dismiss|brands\/\d+\/(settings|pause|resume|publish-now|videos\/delete|captions|captions\/update|captions\/delete|uploads|uploads\/finished)|accounts\/\d+\/(driver|disconnect))$/;

type Env = Record<string, string | undefined>;

/**
 * Only the deployed app reaches the live Brand Publisher by itself. Anywhere else the address must
 * be given, so a test on a developer's machine can never publish to the real accounts by accident.
 */
export function publisherUrl(env: Env): string | null {
  const value = env.BRAND_PUBLISHER_URL?.trim() || (env.VERCEL ? PRODUCTION_URL : "");
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.origin : null;
  } catch {
    return null;
  }
}

function reply(status: number, body: unknown, cookie?: string): Response {
  const headers = new Headers({ "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  if (cookie) headers.set("set-cookie", cookie);
  return new Response(JSON.stringify(body), { status, headers });
}

const fail = (status: number, code: string, error = "", cookie?: string) => reply(status, { code, error }, cookie);

function sessionCookie(request: Request, token: string, maxAge: number): string {
  const secure = new URL(request.headers.get("origin") ?? request.url).protocol === "https:";
  return `${SESSION_COOKIE}=${token}; Path=${API_PATH}; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure ? "; Secure" : ""}`;
}

function readToken(request: Request): string {
  const pair = (request.headers.get("cookie") ?? "").split(/;\s*/).find((part) => part.startsWith(`${SESSION_COOKIE}=`));
  const token = pair?.slice(SESSION_COOKIE.length + 1) ?? "";
  return /^\d+\.[\w-]+$/.test(token) ? token : "";
}

/** A change is accepted only from Mithra's own page, as JSON: another site's form cannot send either. */
function fromOwnPage(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return false;
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") return false;
  try {
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? new URL(request.url).host;
    return new URL(request.headers.get("origin") ?? "").host === host;
  } catch {
    return false;
  }
}

async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  const text = await request.text();
  if (text.length > MAX_BODY) return null;
  try {
    const body: unknown = JSON.parse(text || "{}");
    return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export async function handle(request: Request, env: Env): Promise<Response> {
  const path = new URL(request.url).pathname.slice(API_PATH.length + 1);
  const isSession = path === "session";
  const changes = request.method !== "GET";

  if (changes && !fromOwnPage(request)) return fail(403, "forbidden");
  if (isSession && request.method === "DELETE") return reply(200, { ok: true }, sessionCookie(request, "", 0));
  if (isSession ? request.method !== "POST" : !(changes ? request.method === "POST" && CALLABLE.test(path) : READABLE.test(path))) {
    return fail(404, "not-found");
  }

  const base = publisherUrl(env);
  if (!base) return fail(503, "not-linked");
  const token = readToken(request);
  if (!isSession && !token) return fail(401, "unauthorized");

  const body = changes ? await readBody(request) : undefined;
  if (body === null) return fail(400, "bad-request");
  // Google Drive takes the pieces of an upload only from the page that is named when it starts.
  if (body && path.endsWith("/uploads")) body.origin = request.headers.get("origin");

  let answer: Response;
  let json: Record<string, unknown>;
  try {
    answer = await fetch(`${base}/api/v1/${isSession ? "login" : path}`, {
      method: request.method,
      headers: {
        ...(isSession ? {} : { authorization: `Bearer ${token}` }),
        ...(changes ? { "content-type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      // A redirect means that this Brand Publisher has no API yet: it sends unknown visitors to its sign-in page.
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!answer.headers.get("content-type")?.includes("application/json")) return fail(502, "outdated");
    json = (await answer.json()) as Record<string, unknown>;
  } catch {
    return fail(502, "unreachable");
  }

  if (isSession) {
    if (!answer.ok || typeof json.token !== "string") return reply(answer.ok ? 502 : answer.status, json);
    const seconds = Math.max(0, Math.floor((Date.parse(String(json.expiresAt)) - Date.now()) / 1000)) || 3600;
    return reply(200, { ok: true }, sessionCookie(request, json.token, seconds));
  }
  // The password changed or the token ran out: forget it, so the page asks for the password again.
  return reply(answer.status, json, answer.status === 401 ? sessionCookie(request, "", 0) : undefined);
}
