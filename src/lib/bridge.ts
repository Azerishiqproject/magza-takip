/**
 * The server side of a section that shows another app of ours inside Mithra. The browser talks only
 * to Mithra; a bridge passes the allowed calls on to the other app's `/api/v1` with the token it was
 * given at sign-in. The token stays in an HttpOnly cookie, so no script can read it, and Mithra
 * itself stores nothing.
 */
const MAX_BODY = 64 * 1024;
const TOKEN = /^\d+\.[\w-]+$/;
/** Long enough for an app on a sleeping host to wake up, short enough to end before Mithra's own limit of 60 seconds. */
const TIMEOUT_MS = 55_000;

export type Env = Record<string, string | undefined>;
type Body = Record<string, unknown>;
export type Ask = (url: string, init: RequestInit) => Promise<Response>;

export type Bridge = {
  cookie: string;
  /** Where Mithra serves the bridge, like "/api/brand-publisher". */
  path: string;
  /** What may be read and what may be called. Nothing else reaches the other app. */
  readable: RegExp;
  callable: RegExp;
  /** Where the other app is, or null when this Mithra is not linked to one. */
  address: (env: Env) => string | null;
  /** What a read may ask with: the query to pass on, or null when it holds anything else. Without this no query is passed on. */
  query?: (path: string, asked: URLSearchParams) => string | null;
  /** The last word on the body of a change. */
  prepare?: (path: string, body: Body, request: Request) => void;
  /** Something that answers in place of the other app, for trying the section out without one. */
  standIn?: (env: Env) => Promise<Ask | null>;
  /** The other app's host sleeps: an error page from it means "not awake", not "too old". */
  sleeps?: boolean;
};

/** An address from the settings counts only when it is a web address; the rest of it is dropped. */
export function webOrigin(value: string): string | null {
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

async function readBody(request: Request): Promise<Body | null> {
  const text = await request.text();
  if (text.length > MAX_BODY) return null;
  try {
    const body: unknown = JSON.parse(text || "{}");
    return body && typeof body === "object" && !Array.isArray(body) ? (body as Body) : null;
  } catch {
    return null;
  }
}

export function bridge(config: Bridge) {
  const sessionCookie = (request: Request, token: string, maxAge: number) => {
    const secure = new URL(request.headers.get("origin") ?? request.url).protocol === "https:";
    return `${config.cookie}=${token}; Path=${config.path}; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure ? "; Secure" : ""}`;
  };
  const readToken = (request: Request) => {
    const pair = (request.headers.get("cookie") ?? "").split(/;\s*/).find((part) => part.startsWith(`${config.cookie}=`));
    const token = pair?.slice(config.cookie.length + 1) ?? "";
    return TOKEN.test(token) ? token : "";
  };

  return async function handle(request: Request, env: Env): Promise<Response> {
    const asked = new URL(request.url);
    const path = asked.pathname.slice(config.path.length + 1);
    const isSession = path === "session";
    const changes = request.method !== "GET";

    if (changes && !fromOwnPage(request)) return fail(403, "forbidden");
    if (isSession && request.method === "DELETE") return reply(200, { ok: true }, sessionCookie(request, "", 0));
    if (isSession ? request.method !== "POST" : !(changes ? request.method === "POST" && config.callable.test(path) : config.readable.test(path))) {
      return fail(404, "not-found");
    }

    const standIn = (await config.standIn?.(env)) ?? null;
    const base = standIn ? "http://stand-in.invalid" : config.address(env);
    if (!base) return fail(503, "not-linked");
    const token = readToken(request);
    if (!isSession && !token) return fail(401, "unauthorized");

    const query = changes || !config.query ? "" : config.query(path, asked.searchParams);
    const body = changes ? await readBody(request) : undefined;
    if (body === null || query === null) return fail(400, "bad-request");
    if (body) config.prepare?.(path, body, request);

    let answer: Response;
    let json: Body;
    try {
      answer = await (standIn ?? fetch)(`${base}/api/v1/${isSession ? "login" : path}${query && `?${query}`}`, {
        method: request.method,
        headers: {
          ...(isSession ? {} : { authorization: `Bearer ${token}` }),
          ...(changes ? { "content-type": "application/json" } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
        // A redirect means that the other app has no API yet: it sends unknown visitors to its sign-in page.
        redirect: "manual",
        cache: "no-store",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!answer.headers.get("content-type")?.includes("application/json")) {
        return fail(502, config.sleeps && answer.status >= 500 ? "unreachable" : "outdated");
      }
      json = (await answer.json()) as Body;
    } catch {
      return fail(502, "unreachable");
    }

    if (isSession) {
      if (!answer.ok || typeof json.token !== "string") return reply(answer.ok ? 502 : answer.status, json);
      // A token of another shape could not be read back, and could carry cookie settings of its own.
      if (!TOKEN.test(json.token)) return fail(502, "outdated");
      const seconds = Math.max(0, Math.floor((Date.parse(String(json.expiresAt)) - Date.now()) / 1000)) || 3600;
      return reply(200, { ok: true }, sessionCookie(request, json.token, seconds));
    }
    // The password changed or the token ran out: forget it, so the page asks for the password again.
    return reply(answer.status, json, answer.status === 401 ? sessionCookie(request, "", 0) : undefined);
  };
}
