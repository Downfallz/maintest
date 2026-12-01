// The two sentences every player page shows when a request of its own fails without a sentence from the game (#1288,
// #1341). They are written once here, in the words of docs/domain/player-terminology.md. Every player page takes them
// from here; `terminology.test.js` refuses a second copy.

// The request never reached the game: no network, a timeout, the browser refused it.
export const UNREACHABLE = 'Could not reach the game. Try again.';

// The game answered with a refusal that carries no sentence of its own (a proxy's empty 502).
export const answeredWith = status => `The game answered ${status}. Try again.`;

// Marks the failure `unreached`. It keeps the error itself, so its type and message stay for a log. When the error
// cannot carry a mark (undefined, a string, a frozen object), it is a new Error with UNREACHABLE.
function marked(error) {
  const failure = typeof error === 'object' && error !== null && Object.isExtensible(error) ? error : new Error(UNREACHABLE);
  return Object.assign(failure, { unreached: true });
}

/**
 * Calls `fetchImpl(...args)` and marks any failure `unreached`. A fetch that never arrived rejects with the browser's
 * own words ("Failed to fetch", "NetworkError when attempting to fetch resource.") or an AbortError, which a page must
 * not show. Code outside the call is not marked and keeps its own message (#1288).
 */
export async function reach(fetchImpl, ...args) {
  try { return await fetchImpl(...args); } catch (error) { throw marked(error); }
}

/** `response.text()`, its failure marked `unreached` too: a connection lost while the answer was on its way. */
export async function readText(response) {
  try { return await response.text(); } catch (error) { throw marked(error); }
}

/**
 * The answer's JSON, read through `readText`. A body that is not JSON is no answer this page can read: it fails with
 * `answeredWith` its status, never with the browser's parse error.
 */
export async function readJson(response) {
  const text = await readText(response);
  try { return JSON.parse(text); } catch { throw Object.assign(new Error(answeredWith(response.status)), { status: response.status }); }
}

/**
 * The game's own sentence in a refusal's body, or null. The game answers a refusal as JSON with a `message`, or as one
 * line of plain text (`StudioResponse.OfPlainText`). A page of HTML is a proxy's (a 52x of Cloudflare, an error page
 * in front of the game): its words are not shown, and the page says `answeredWith` its status instead.
 */
export function ownMessage(text) {
  if (typeof text !== 'string' || text.trim() === '') return null;
  try {
    const message = JSON.parse(text)?.message;
    return typeof message === 'string' && message !== '' ? message : null;
  } catch {
    return isPage(text) ? null : text.trim();
  }
}

// A body that is a page, not a sentence: markup, or longer than any line the game writes.
const isPage = text => /^\s*</.test(text) || text.length > 500;

/** What a failed request says: UNREACHABLE when it never arrived or has no words, else its own words. */
export function reachLine(error) {
  return !error?.message || error.unreached ? UNREACHABLE : error.message;
}
