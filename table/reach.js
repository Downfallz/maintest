// What every page a player reads says when a request of its own fails without a sentence from the game (#1288, #1341):
// one copy of each sentence, in the words of docs/domain/player-terminology.md. The lobby, the seat page, the battle
// view, the notification pages and the rulebook take them from here; `terminology.test.js` refuses a second copy.

// The request never reached the game: no network, a timeout, the browser refused it.
export const UNREACHABLE = 'Could not reach the game. Try again.';

// The game answered with a refusal that carries no sentence of its own (a proxy's empty 502).
export const answeredWith = status => `The game answered ${status}. Try again.`;

/**
 * `fetchImpl(...args)`, its failure marked `unreached`: a fetch that never arrived rejects with the browser's own
 * words ("Failed to fetch", "NetworkError when attempting to fetch resource.") or an AbortError, which a page must not
 * show; a TypeError of the page's own code is not marked and keeps its words (#1288).
 */
export async function reach(fetchImpl, ...args) {
  try { return await fetchImpl(...args); } catch (error) {
    const failure = error instanceof Error || (typeof error === 'object' && error !== null) ? error : new Error(UNREACHABLE);
    throw Object.assign(failure, { unreached: true });
  }
}

/** What a failed request says: UNREACHABLE when it never arrived or has no words, else its own words. */
export function reachLine(error) {
  return !error?.message || error.unreached ? UNREACHABLE : error.message;
}
