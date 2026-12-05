// What the battle's loading card says while the board is on its way (G3 of
// docs/tabletop/slow-network-invitation-plan.md; the brief is `opening` in docs/art/journeys/match.md): the seat the
// address names from the first paint, then the other players once the host's resume answer names the table. It imports
// nothing but the seat's name, so battle.html's inline script can say the first line before any module arrives;
// battle-loading.test.js holds that script to these words.

import { seatLabel } from './invitation.js';

const SEATS = ['player1', 'player2'];
const TITLE = 'Opening your battle';
const VERIFYING = 'Verifying the seats saved in this browser…';

/** A practice's card, from the first paint to its board (ADR 0179). */
export const PRACTICE_WORDS = { title: 'Opening the practice', detail: 'Setting the board at the top of its round…' };

/**
 * The one seat the address names: a seat's token (`player2=<key>`) or the seat the lobby chose (`seat=player2`). None
 * when it names both, none, or a recording or a practice, which say their own words.
 */
export function seatOfAddress(search) {
  const query = new URLSearchParams(search ?? '');
  if (query.has('replay') || query.has('scenario')) return null;
  const linked = SEATS.filter(seat => query.get(seat));
  if (linked.length) return linked.length === 1 ? linked[0] : null;
  const named = query.get('seat');
  return SEATS.includes(named) ? named : null;
}

// A player as the lobby names them: a bot says it is one; an open seat, or one the host calls "Player", is nobody yet.
// A bot's name and its "(bot)" never part across two lines of the title: a no-break space holds them.
function named(seat) {
  if (seat.kind === 'open' || !seat.name || seat.name === 'Player') return null;
  return seat.kind === 'bot' ? `${seat.name}\u00a0(bot)` : seat.name;
}

const together = names => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

/**
 * The card's title and line for `seat`, and for the `table` the host described once it answered. A seat this browser
 * also holds (`held`, two people at one device) is not named, as the lobby leaves it out.
 * @param {{ seat?: string | null, held?: string[], table?: { seats?: { seat: string, name?: string, kind?: string }[] } | null }} [opened]
 * @returns {{ title: string, detail: string }}
 */
export function loadingWords({ seat = null, held = [], table = null } = {}) {
  const others = (table?.seats ?? []).filter(one => one.seat !== seat && !held.includes(one.seat)).map(named).filter(Boolean);
  return {
    title: seat && others.length ? `${TITLE} with ${together(others)}` : TITLE,
    detail: seat ? `You play ${seatLabel(seat)}.` : VERIFYING,
  };
}

/**
 * The card as the first paint shows it, from the address alone: a recording shows none (its board is the host's to
 * send, and its refusals say their own words), a practice says it is one, and a seat says which it is.
 */
export function firstWords(search) {
  const query = new URLSearchParams(search ?? '');
  if (query.has('replay')) return { hidden: true, ...loadingWords() };
  if (query.has('scenario')) return { hidden: false, ...PRACTICE_WORDS };
  return { hidden: false, ...loadingWords({ seat: seatOfAddress(search) }) };
}
