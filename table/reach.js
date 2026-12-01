// The two sentences every player page shows when a request of its own fails without a sentence from the game (#1288,
// #1341). They are written once here, in the words of docs/domain/player-terminology.md: the lobby, the account pages,
// the seat page, the battle view and the notification pages take them from here, and `terminology.test.js` refuses a
// second copy.

// The request never reached the game: no network, a timeout, the browser refused it.
export const UNREACHABLE = 'Could not reach the game. Try again.';

// The game answered with a refusal that carries no sentence of its own (a proxy's empty 502).
export const answeredWith = status => `The game answered ${status}. Try again.`;

// The failure marked `unreached`: the error itself, so its kind and words stay for a log, or a new one when it cannot
// carry the mark (nothing, a string, a frozen object).
function marked(error) {
  const failure = typeof error === 'object' && error !== null && Object.isExtensible(error) ? error : new Error(UNREACHABLE);
  return Object.assign(failure, { unreached: true });
}

/**
 * `fetchImpl(...args)`, its failure marked `unreached`: a fetch that never arrived rejects with the browser's own
 * words ("Failed to fetch", "NetworkError when attempting to fetch resource.") or an AbortError, which a page must not
 * show; a TypeError of the page's own code is not marked and keeps its words (#1288).
 */
export async function reach(fetchImpl, ...args) {
  try { return await fetchImpl(...args); } catch (error) { throw marked(error); }
}

/** `response.text()`, its failure marked `unreached` too: a connection lost while the answer was on its way. */
export async function readText(response) {
  try { return await response.text(); } catch (error) { throw marked(error); }
}

/** What a failed request says: UNREACHABLE when it never arrived or has no words, else its own words. */
export function reachLine(error) {
  return !error?.message || error.unreached ? UNREACHABLE : error.message;
}
