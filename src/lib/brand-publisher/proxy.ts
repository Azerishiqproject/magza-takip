import { bridge, webOrigin, type Env } from "../bridge";

/**
 * The server side of the Brand Publisher page. The browser talks only to Mithra; this passes the
 * allowed calls on to Brand Publisher's API with the token it was given at sign-in. The token stays
 * in an HttpOnly cookie, so no script can read it, and Mithra itself stores nothing.
 */
export const SESSION_COOKIE = "mithra_bp";
export const API_PATH = "/api/brand-publisher";
const PRODUCTION_URL = "https://brand-publisher-production.up.railway.app";

const READABLE = /^(overview|history|events|brands\/\d+)$/;
const CALLABLE =
  /^(sync|problems\/dismiss|brands\/\d+\/(settings|pause|resume|publish-now|videos\/delete|captions|captions\/update|captions\/delete|uploads|uploads\/finished)|accounts\/\d+\/(driver|disconnect))$/;

/**
 * Only the deployed app reaches the live Brand Publisher by itself. Anywhere else the address must
 * be given, so a test on a developer's machine can never publish to the real accounts by accident.
 */
export const publisherUrl = (env: Env): string | null => webOrigin(env.BRAND_PUBLISHER_URL?.trim() || (env.VERCEL ? PRODUCTION_URL : ""));

export const handle = bridge({
  cookie: SESSION_COOKIE,
  path: API_PATH,
  readable: READABLE,
  callable: CALLABLE,
  address: publisherUrl,
  // Google Drive takes the pieces of an upload only from the page that is named when it starts.
  prepare: (path, body, request) => {
    if (path.endsWith("/uploads")) body.origin = request.headers.get("origin");
  },
});
