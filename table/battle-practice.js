// A match scenario's practice in the battle view (ADR 0179, docs/tabletop/scenarios-plan.md, S4): the scenario an
// address names, the practice it opens, and what the band over the field says of it. The page asks the host for the
// account's practice of that scenario first, so a reload resumes it, and starts one from the cut when there is none or
// when the player restarts the round.

import { answeredWith, reach } from './reach.js';

const SCENARIO = /^sc-[A-Za-z0-9-]{1,60}$/;

/** The scenario an address names (`/battle?scenario=<id>`), or none. */
export function practiceOf(search) {
  const id = new URLSearchParams(search ?? '').get('scenario');
  return id && SCENARIO.test(id) ? id : null;
}

/** What the band over the field says: the practice's title, where it starts, and what it does not touch. */
export function practiceBand(label) {
  return {
    title: label?.title || 'Practice',
    detail: `From the top of round ${label?.round ?? '—'} · the recorded match is unchanged`,
    goal: label?.goal ?? '',
  };
}

/**
 * The card shown before the first question of a practice, and again from the band (S6): what it is called, what it asks,
 * the seat the person plays and where it starts, and that nothing played here counts.
 */
export function practiceBrief(label, seat) {
  return {
    title: label?.title || 'Practice',
    goal: label?.goal || 'No goal is set: play the position your way.',
    start: `You play ${seat === 'player2' ? 'player 2' : 'player 1'} from the top of round ${label?.round ?? '—'}, against a bot.`,
    note: 'The recorded match is unchanged, and nothing played here counts: no rating, no statistics, no finished game.',
  };
}

/**
 * The account's practice of a scenario: the one it has when `fresh` is false and there is one, a new one from the cut
 * otherwise. Resolves to the seat the battle view opens (`{ seat, token, table, practice, fresh }`), `fresh` when it was
 * started from the cut rather than resumed; rejects with the host's words and status, 401 when nobody is signed in.
 */
export async function openPractice(id, request, { fresh = false } = {}) {
  const path = `/api/scenarios/${encodeURIComponent(id)}/practice`;
  let response = fresh ? null : await reach(request, path);
  let started = false;
  if (!response || response.status === 404) {
    response = await reach(request, path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    started = true;
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(body.message || answeredWith(response.status));
    error.status = response.status;
    throw error;
  }
  return { ...body, fresh: started };
}
