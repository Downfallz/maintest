import { preferredPresentation, presentationPath } from './battle-preferences.js';
import { nextPath } from './account.js';
import { mountDoor } from './door.js';
import { listsMoved, onLobbyChange } from './changes.js';
import { memberOf, mountNavigation } from './navigation.js';
import { mountPushOffer } from './push-offer.js';
import { keyBytes, pushSupported, sameKey } from './push.js';
import { httpTransport } from './transport.js';
import { sinceVisitLine, turnOf } from './players.js';
export { turnOf } from './players.js';
export { codePath } from './navigation.js';
import { activateSeats, savedSeats } from './session.js';
import { mountPracticeList } from './lobby-practice.js';
import { mountTutorials } from './lobby-tutorials.js';
import { mountFeatured } from './lobby-featured.js';
import { initialOf } from './friends.js';
import { motion, wantsLessMotion } from './motion.js';
import { undressScene, wearScene } from './picture.js';
import { answeredWith, ownMessage, reach, reachLine, readText } from './reach.js';

export function visibleTables(tables, mine, all = false) {
  const held = new Set(mine.map(entry => entry.table.id));
  return tables.filter(table => !table.over && (all || (table.openSeats > 0 && !held.has(table.id))));
}

export function tableState(table) {
  if (table.over) return 'Finished';
  if (table.openSeats > 0) return table.waiting ? 'Waiting for a player' : 'Player needed';
  if (table.waiting) return 'Waiting to start';
  return Number.isInteger(table.round) ? `Round ${table.round}` : 'In progress';
}

export async function lobbyRequest(path, body, token, fetchImpl = globalThis.fetch.bind(globalThis), method = body === undefined ? 'GET' : 'POST') {
  const headers = {};
  if (token) headers['X-Seat-Token'] = token;
  const options = { method, headers };
  if (body !== undefined) { headers['Content-Type'] = 'application/json'; options.body = JSON.stringify(body); }
  const response = await reach(fetchImpl, path, options);
  const text = await readText(response);
  // A refusal's words are the game's in JSON or a line of text: a proxy's page (a 52x) says its status instead (#1341).
  if (!response.ok) throw new Error(ownMessage(text) ?? answeredWith(response.status));
  let result;
  try { result = text ? JSON.parse(text) : {}; } catch { result = { message: text }; }
  return result;
}

/** Who sits where, as the card's versus line says it: each side's name and what it is (a person, a bot, an open place). */
export function versus(table) {
  if (Array.isArray(table.seats) && table.seats.length === 2) return table.seats.map(seat => ({ seat: seat.seat, kind: seat.kind, name: seat.name }));
  return (table.players ?? []).map((name, index) => ({ seat: `player${index + 1}`, kind: 'person', name }));
}

export const GAMES_PER_PAGE = 6;
/** The two kinds of game the lobby lists apart (ADR 0147), in the order it shows them. */
export const KINDS = Object.freeze([['players', 'Against players'], ['bots', 'Against bots']]);

/**
 * Every game waiting for this player, whatever its kind, the most pressing first: the one whose time to answer runs
 * out soonest (ADR 0169), then the ones with no time to answer, in the host's order.
 */
export function waitingGames(mine) {
  const waiting = mine.filter(entry => !entry.table.over && turnOf(entry.table, (entry.seats ?? []).map(held => held.seat))?.mine === true);
  const due = entry => { const at = Date.parse(entry.table.answerBy ?? ''); return Number.isFinite(at) ? at : Number.POSITIVE_INFINITY; };
  return waiting.map((entry, index) => ({ entry, index })).sort((a, b) => due(a.entry) - due(b.entry) || a.index - b.index).map(one => one.entry);
}

/**
 * The games against players waiting for this player, the most pressing first: what "Your turn" lists and "Play next"
 * opens the first of. A game against a bot is always waiting for its player, so it would only be in the way here.
 */
export function yourTurn(mine) {
  return waitingGames(mine).filter(entry => gameKind(entry.table) === 'players');
}

/**
 * Whether a game counts on the ladder, as the host decides it (`ranked` on the table, the rule of `MatchResult.Ranked`,
 * ADR 0124, 0171): between players, in 3v3, not opened unranked, each person's seat held by an account of its own. The
 * card reads the host's word and never the seats' accounts, which the lobby gives only to a player seated there (#971).
 */
export function isRanked(table) {
  return table?.ranked === true;
}

/** When a game was created, as a card says it: the day, in the reader's own words for it. */
export function createdOn(createdAt, locale = undefined) {
  const at = createdAt ? new Date(createdAt) : null;
  return at && Number.isFinite(at.getTime()) ? at.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' }) : null;
}

/** Whether a table is played against a bot or between people (a shared device among them), by who sits. */
export function gameKind(table) {
  return (table?.seats ?? []).some(seat => seat.kind === 'bot') ? 'bots' : 'players';
}

/**
 * A game of mine that waits on someone else: against a player who is asked to play, or its seat not yet taken. A bot's
 * round in play waits on nobody (a bot answers at once). Such a game stands on the Warped listening
 * (docs/art/scene-paintings-plan.md, S8).
 */
export function waitsOnAnother(entry) {
  if (!entry || entry.table.over) return false;
  if (entry.table.waiting || entry.table.openSeats > 0) return true;
  // Someone else is asked: a round being played, where nobody is, waits on no one.
  return gameKind(entry.table) === 'players' && turnOf(entry.table, (entry.seats ?? []).map(held => held.seat))?.mine === false;
}

/**
 * A game of mine against a person that waits on the other player: the moment the offer of pop-ups is made (the
 * notifications plan, N4). A device holding both seats waits on nobody away from it.
 */
export function waitsOnAPerson(entry) {
  return gameKind(entry?.table) === 'players' && (entry?.seats ?? []).length === 1 && waitsOnAnother(entry);
}

/** Where a seat's switch is, with accounts off: the game's own Match settings, as Settings shows nobody's (#1160). */
export const SEAT_WHERE = "in the game's Match settings";

/**
 * The offer's source on a host with accounts off (#1127): nobody is signed in, so the account's switch has no device
 * to read. The browser is asked through the seat of the game that waits, as the battle view asks through its own
 * (battle-services.js): the host's key, the subscription this browser holds told to that seat, and Turn on registers
 * the subscription with it (`PUT /api/lobby/push`). `setSeat(entry)` is told the game that waits, or null.
 */
export function seatPushSource({ nav = globalThis.navigator, win = globalThis, transport = httpTransport, onChange = () => {} } = {}) {
  const state = { ready: false, keyed: false, subscribed: false, permission: win?.Notification?.permission ?? 'default', busy: false };
  let seat = null, token = null, registration = null, publicKey = null, reading = 0, failed = false;
  const snapshot = () => ({ ready: state.ready && !state.busy, keyed: state.keyed, subscribed: state.subscribed, permission: state.permission, hotseat: false, where: SEAT_WHERE });

  async function read() {
    const ticket = ++reading, asked = seat;
    state.ready = false; state.keyed = false; state.subscribed = false; failed = false;
    if (!asked) { onChange(); return; }
    try {
      const key = await asked.pushKey();
      if (ticket !== reading) return;
      // A host without keys answers with none; an answer that is not a success is read again with the next list.
      if (!key.ok) failed = true;
      publicKey = key.ok ? key.body?.publicKey ?? null : null;
      state.keyed = Boolean(publicKey);
      if (state.keyed && pushSupported(nav, win)) {
        await nav.serviceWorker.register('/sw.js');
        registration = await nav.serviceWorker.ready;
        const held = await registration.pushManager.getSubscription();
        // A subscription made with another key is nobody's to send to: it is not on, and Turn on makes a fresh one.
        if (held && sameKey(held, publicKey) && ticket === reading) {
          const answer = await asked.push(held.toJSON());
          state.subscribed = answer.ok;
          // Gone from its push service (410): let go of, so Turn on makes a fresh one, as the battle view does.
          if (answer.status === 410) await held.unsubscribe();
        }
      }
    } catch {
      // Read again with the next list of games: one network hiccup does not cost the visit its offer.
      state.keyed = false;
      failed = true;
    }
    if (ticket !== reading) return;
    state.ready = true;
    onChange();
  }

  return {
    state: snapshot,
    async setSeat(entry) {
      const held = entry?.seats?.[0] ?? null;
      if ((held?.token ?? null) === token && !failed) return;
      token = held?.token ?? null;
      try { seat = held ? transport(held.seat, held.token) : null; } catch { seat = null; }
      await read();
    },
    async turnOn() {
      if (state.subscribed || !seat || !registration) return snapshot();
      const asked = seat;
      state.busy = true;
      onChange();
      try {
        state.permission = await win.Notification.requestPermission();
        if (state.permission === 'granted') {
          const held = await registration.pushManager.getSubscription();
          if (held && !sameKey(held, publicKey)) await held.unsubscribe();
          const kept = held && sameKey(held, publicKey) ? held : null;
          const made = kept ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
          const answer = await asked.push(made.toJSON());
          state.subscribed = answer.ok;
          // A subscription the browser already held is every page's: only one made here, or one gone from its push
          // service, is let go of.
          if (!state.subscribed && (!kept || answer.status === 410)) await made.unsubscribe();
        }
      } finally {
        state.busy = false;
        onChange();
      }
      return snapshot();
    },
  };
}

/**
 * The finished game that ended last: `firsts` holds, for each group, the first game of its first page as the host
 * last read it (each lists its most recent first), so turning a group to an older page does not move it. A game the
 * host gave no time it finished, or no table, is never it: without dates no game is the last, and no row is chosen.
 * It alone stands on the stomp's aftermath: a list does not repeat one painting.
 */
export function latestFinished(firsts) {
  const dated = firsts.filter(item => item?.table && item.finishedAt && Number.isFinite(Date.parse(item.finishedAt)));
  if (!dated.length) return null;
  return dated.reduce((best, item) => (Date.parse(item.finishedAt) > Date.parse(best.finishedAt) ? item : best)).table;
}

/**
 * The player's games in progress, by kind: in each, the ones waiting for this player first, the most pressing first as
 * "Your turn" lists them, then the others in the host's order.
 */
export function ongoingGames(mine) {
  const ongoing = mine.filter(entry => !entry.table.over);
  const waiting = waitingGames(ongoing);
  const ordered = [...waiting, ...ongoing.filter(entry => !waiting.includes(entry))];
  return { players: ordered.filter(entry => gameKind(entry.table) === 'players'), bots: ordered.filter(entry => gameKind(entry.table) === 'bots') };
}

/**
 * One page of finished games of one kind where the host keeps no results (a host without accounts): the finished
 * tables this browser's seats reach, in the shape the host's pages have. A page past the end shows the last one.
 */
export function localFinished(mine, kind, page = 0, size = GAMES_PER_PAGE) {
  const list = mine.filter(entry => entry.table.over && gameKind(entry.table) === kind).map(entry => {
    const held = (entry.seats ?? []).map(one => one.seat), other = versus(entry.table).find(side => !held.includes(side.seat));
    return { table: entry.table.id, format: entry.table.format, casual: entry.table.casual === true, finishedAt: null, rounds: entry.table.round ?? null, outcome: null,
      opponent: other ? { kind: other.kind, name: other.name } : { kind: 'self', name: 'Shared device' }, seats: entry.seats, replay: null };
  });
  const pages = Math.max(1, Math.ceil(list.length / size)), at = Math.min(Math.max(0, page), pages - 1);
  return { total: list.length, pages, page: at + 1, items: list.slice(at * size, (at + 1) * size) };
}

const OUTCOMES = Object.freeze({ won: 'Victory', lost: 'Defeat', draw: 'Draw', both: 'Shared device' });
/**
 * What a finished game's card says: the result as a tag, who it was against, and how long it ran. A game the operator
 * voided (ADR 0176) says Voided instead of its result, and why, since it counts nowhere.
 */
export function finishedSummary(item) {
  const voided = item.voided?.explanation ?? null;
  return { title: `${item.format ?? ''} battle`.trim(), tag: voided ? 'Voided' : OUTCOMES[item.outcome] ?? 'Finished', tone: voided ? 'voided' : item.outcome ?? 'finished', casual: item.casual === true,
    // Whether it counted on the ladder, as the host's kept result says; null for a host that did not say (an older one, or
    // a game this browser only knows from its own list).
    ranked: typeof item.ranked === 'boolean' ? item.ranked : null,
    voided,
    against: item.opponent?.name ?? 'Unknown', bot: item.opponent?.kind === 'bot',
    detail: Number.isInteger(item.rounds) && item.rounds > 0 ? `${item.rounds} round${item.rounds === 1 ? '' : 's'}` : '',
    action: item.seats?.length ? 'View game →' : item.replay ? 'Watch the replay →' : null };
}

/** What a group of games in progress says of its limit (ADR 0147): how many of how many, and whether it is full. */
export function ongoingLimit(count, limit) {
  if (!Number.isInteger(limit)) return { text: String(count), full: false };
  return { text: `${count} / ${limit}`, full: count >= limit };
}

/**
 * A table's action as a screen reader is told it: its visible words first, then the battle and whom it is against
 * from the player's side, and the table, so two alike stay apart (UX9; WCAG 2.5.3).
 */
export function actionName(words, table, held = []) {
  const others = versus(table).filter(side => !held.includes(side.seat) && side.kind !== 'open').map(side => side.kind === 'bot' ? `${side.name} (bot)` : side.name).filter(Boolean);
  const against = held.length && others.length ? ` against ${others.join(' and ')}` : '';
  return `${words.endsWith(' →') ? words.slice(0, -2) : words}: ${table.format} battle${against}, table ${table.id}`;
}

function cardAction(table, entry) {
  if (!entry) return 'Take a seat →';
  return table.over ? 'View game →' : 'Resume game →';
}

/**
 * What an inviter's card says of the seat kept for a friend (ADR 0129): waiting, with a cancel; or declined (or
 * run out), with the three ways out; null when the seat is kept for nobody and nobody declined it.
 */
export function invitedState(invited) {
  if (!invited) return null;
  if (invited.free) return { tag: 'Seat kept for nobody', waiting: false, actions: ['reinvite', 'open', 'close'] };
  if (invited.declined) return { tag: `${invited.username} declined`, waiting: false, actions: ['reinvite', 'open', 'close'] };
  return { tag: `Waiting for ${invited.username}…`, waiting: true, actions: ['cancel'] };
}

/**
 * What a "Rematch" link asks of the lobby (ADR 0129, stage 4): the opponent to choose again, as `?rematch=` names
 * it (a friend's account id, `bot`, `hotseat` or `person`), and the format; null when the query asks for none.
 */
export function rematchRequest(search) {
  const params = new URLSearchParams(search ?? '');
  const again = params.get('rematch');
  if (!again) return null;
  const format = params.get('format') || null;
  if (again === 'hotseat') return { opponent: again, friend: null, format };
  // An empty ladder or statistics page opens a ranked table for another player (UX10).
  if (again === 'person') return { opponent: again, friend: null, format, ranked: true };
  // The same bot level again (ADR 0180), when the link names one.
  if (again === 'bot') return { opponent: again, friend: null, format, level: params.get('level') || null };
  // A rematch of an unranked game (ADR 0155) starts unranked too.
  const ranked = params.get('ranked') !== '0';
  return /^acct_[a-z2-7]{16}$/.test(again) ? { opponent: 'friend', friend: again, format, ranked } : null;
}

/**
 * Which friend the create dialog starts on (ADR 0129): the one asked for when they are in the list, nobody when
 * they are not or none was asked for, so a rematch against a player who is not a friend never sends an
 * invitation to whoever happens to be first in the list.
 */
export function friendChoice(friends, wanted) {
  const found = wanted && (friends ?? []).some(friend => friend.id === wanted);
  return { value: found ? wanted : '', missing: Boolean(wanted) && !found };
}

/** The line an invitation card leads with: who asks, to what. */
export function invitationLine(invitation) {
  const from = invitation?.from?.username ?? 'A player';
  return `${from} invites you to a ${invitation?.table?.format ?? ''} battle`.replace('  ', ' ');
}

/**
 * The record against a recent opponent, from this player's side: the score a card shows (won–lost, and drawn
 * when there was a draw), and the words it is read as (the games won, lost and drawn, the ones that happened only).
 */
export function opponentRecord(opponent) {
  const count = value => (Number.isInteger(value) && value > 0 ? value : 0);
  const won = count(opponent?.won), lost = count(opponent?.lost), drawn = count(opponent?.drawn);
  const parts = [['Won', won], ['Lost', lost], ['Drew', drawn]].filter(([, games]) => games > 0);
  if (!parts.length) return { score: '–', text: 'No result kept' };
  return { score: [won, lost, ...(drawn ? [drawn] : [])].join('–'), text: parts.map(([word, games]) => `${word} ${games}`).join(' · ') };
}

/**
 * How a recent opponent is challenged again (ADR 0153): a friend is invited from the create dialog, anyone else is
 * asked to be a friend first (asking one who asked you accepts), and a request already sent waits. Nothing is sent
 * to a stranger. Null where the host keeps no friends.
 */
export function opponentAction(opponent) {
  switch (opponent?.relation) {
    case 'friend': return { label: 'Challenge →', act: 'challenge', primary: true };
    case 'asking': return { label: 'Accept friend', act: 'ask', primary: false };
    case 'none': return { label: 'Add friend', act: 'ask', primary: false };
    case 'asked': return { label: 'Friend request sent', act: null, primary: false };
    default: return null;
  }
}

/**
 * The recent opponents with their friendship read again from a friends list (`GET /api/friends`): a request
 * accepted, declined or withdrawn in the Friends panel changes the way each card offers to play again. An opponent
 * the host gave no relation (no friends kept) keeps none.
 */
export function reconcileRelations(opponents, list) {
  if (!list) return opponents;
  // In this order: a friendship outranks a request either way, as the host reads them.
  const kinds = [['friends', 'friend'], ['outgoing', 'asked'], ['incoming', 'asking']]
    .map(([key, relation]) => [new Set((list[key] ?? []).map(link => link.id)), relation]);
  return opponents.map(opponent => {
    if (opponent.relation == null) return opponent;
    const relation = kinds.find(([ids]) => ids.has(opponent.id))?.[1] ?? 'none';
    return relation === opponent.relation ? opponent : { ...opponent, relation };
  });
}

/**
 * The order the recent opponents are shown in: friends first, the ones a tap challenges, then everyone else, each
 * group met most recently first as the host listed it. A friendship accepted in the page moves its card forward.
 */
export function opponentOrder(opponents) {
  return [...opponents.filter(one => one.relation === 'friend'), ...opponents.filter(one => one.relation !== 'friend')];
}

/** What the create dialog opens on to challenge a friend again: them, in the format and rating of the last game. */
export function challengeRequest(opponent) {
  return { friend: opponent.id, format: opponent.format || null, ranked: opponent.casual !== true };
}

// Empty at rest (UX9): the host's count of every table read as the player's own on an empty home, and was said
// again on every change. Find an opponent counts the tables; the featured space says a turn that arrives.
function statusText(state) {
  return state.recording ? '' : 'The game is not recording matches. New tables are unavailable until recording is enabled.';
}

// The widths a card's and a finished row's ground are drawn at, as table/lobby.css lays Your games (cards at least
// 330 px wide in a column of at most 1280 px): one card a row up to 760 px, two up to 1053 px, three from there; the
// rows across the whole column.
const CARD_SIZES = '(min-width: 1054px) 430px, (min-width: 761px) 50vw, calc(100vw - 36px)';
const ROW_SIZES = '(min-width: 1344px) 1280px, calc(100vw - 36px)';

/**
 * What the home says once an account is signed in where a guest was (UX15): the same account, its tutorials kept; or
 * another account the guest signed in to, which keeps its own. Nothing for anybody else.
 */
export function greetingFor(member, guestBefore) {
  if (!member || !guestBefore) return null;
  return member.id === guestBefore ? `Signed in as ${member.username}. Your tutorials are kept.` : `Signed in as ${member.username}.`;
}

/** Where the tab keeps the guest signed in, so the home a provider's return page loads afresh still knows it (#1299). */
export const GUEST_MARK = 'downfall.guestBefore';

/**
 * The greeting for the account now signed in, from the guest the tab last held: kept in session storage, since Discord's
 * and Microsoft's sign-ins leave the page and come back to a home loaded afresh. The tab then holds the guest now signed
 * in, or nothing, so the greeting is said once. `remembered` is the page's own memory, for a tab that refuses storage;
 * `known` is false while the host cannot be reached, which leaves the mark for the read that answers.
 */
export function greetingAfter(session, member, guestId, remembered = null, { known = true } = {}) {
  // The host could not be reached: nobody is known to be signed in, so the mark waits for the read that answers.
  if (!known) return null;
  let before = null;
  try {
    before = session?.getItem(GUEST_MARK) ?? null;
    if (guestId) session?.setItem(GUEST_MARK, guestId);
    else session?.removeItem(GUEST_MARK);
  } catch { /* Without the tab's storage, a sign-in on this page is still greeted. */ }
  return greetingFor(member, before ?? remembered);
}

export function mountLobby(doc, location, storage, { changes = onLobbyChange, featured = null } = {}) {
  const el = id => doc.getElementById(id);
  // Games open in the battle view (ADR 0157); only a browser that asked for the archived table opens /play.
  const presentation = preferredPresentation(storage);
  let listing = null;
  let mine = [], mineTab = 'ongoing', limit = null;
  // Each kind's finished page, read from the host a page at a time (ADR 0147); `seen` is what the last read was of.
  const finished = { players: { page: 0, data: null }, bots: { page: 0, data: null } };
  let finishedSeen = null, finishedReads = 0;
  let invitations = [];
  let opponents = [];
  let friends = [];
  let reinviting = null;
  let pendingRematch = rematchRequest(location.search);
  let onOutstanding = () => {};
  let onMine = () => {};
  let showAll = false;
  // The page of Find an opponent on show, read from the host a page at a time with the rest of the lobby.
  const publicTables = { page: 0, data: null };
  let loading = false;
  let drawn = '';
  // A time left to answer counts down on its own (ADR 0169): the cards are drawn again each minute while one says
  // it, with nothing read from the host.
  let minute = 0;
  globalThis.setInterval(() => {
    if (!listing || ![...mine.map(entry => entry.table), ...(publicTables.data?.items ?? [])].some(table => table?.answerBy)) return;
    minute += 1;
    render();
  }, 60000);
  let busy = false;
  let account = null;
  let mode = 'loading';
  let revision = 0;
  let refreshAgain = false;
  let adopted = false;
  // A guest's home reads no list: the host refuses them all to a guest (ADR 0207), and its page shows the lessons.
  // Closed until the sign-in says who is there: a guest's home is never asked what it would be refused (#1296).
  let closed = true;
  // A line in place of the lobby's status, for a guest who just became this account (UX15). It stays while the status
  // has nothing more to say (its text unchanged, it is announced once); a host that saves no games says so instead.
  let greeting = null;
  const greetingOr = summary => (greeting && summary?.recording !== false ? greeting : statusText(summary));
  const signInFirst = () => mode !== 'off' && account === null;
  const problem = (text = '') => { el('lobby-problem').textContent = text; el('lobby-problem').hidden = !text; };
  function node(tag, text, className) {
    const result = doc.createElement(tag);
    if (text) result.textContent = text;
    if (className) result.className = className;
    return result;
  }
  function enter(entry) {
    activateSeats(entry.seats, storage);
    // The link also carries the seats so browsers that refuse storage can still play this visit.
    // Both seats on this device (a shared device) play at the classic table, the one view with a handover between
    // two players (ADR 0157); the battle view plays one seat.
    const view = entry.seats.length > 1 ? 'table' : presentation;
    location.assign(`${presentationPath(view)}?${new URLSearchParams(entry.seats.map(item => [item.seat, item.token]))}`);
  }
  function askSignIn() {
    problem('Sign in to play, then choose your player name.');
    el('sign-in-panel')?.scrollIntoView?.({ block: 'center' });
  }
  async function act(button, action) {
    if (signInFirst()) { askSignIn(); return; }
    if (busy) return;
    busy = true;
    button.disabled = true;
    problem();
    try { enter(await action()); }
    catch (error) { problem(reachLine(error)); await refresh(); }
    finally { busy = false; button.disabled = false; }
  }
  function tableAction(label, className, path, method = 'POST', body = {}) {
    const button = node('button', label, className);
    button.type = 'button';
    button.addEventListener('click', async () => {
      if (busy) return;
      busy = true;
      button.disabled = true;
      problem();
      try { await lobbyRequest(path, body, undefined, undefined, method); await refresh(); }
      catch (error) { problem(reachLine(error)); }
      finally { busy = false; button.disabled = false; }
    });
    return button;
  }
  // A title, with the tag that says whether the game counts on the ladder: `standing` ('ranked' or 'unranked') when
  // the host said so, which a finished game's card does; otherwise an unranked game alone says it (`casual`).
  function title(text, casual, standing) {
    const heading = node('h3', text);
    const shown = standing ?? (casual ? 'unranked' : '');
    if (shown) heading.append(node('span', shown === 'ranked' ? 'Ranked' : 'Unranked', shown === 'ranked' ? 'casual-tag ranked' : 'casual-tag'));
    return heading;
  }
  // One row of a list: what it is and its state, who plays, a detail line, and the one thing to do. Public tables
  // and finished games share it, so a long list stays one line an entry and reads the same everywhere.
  function row({ heading, casual = false, standing, tag, tone = '', sides = [], detail = '', action = null, className = '' }) {
    const root = node('article', '', `game-row ${className}`.trim());
    const top = node('div', '', 'game-row-top');
    top.append(title(heading, casual, standing), node('span', tag, `status-tag ${tone}`.trim()));
    const line = node('div', '', 'game-row-who');
    sides.forEach((side, index) => {
      if (index > 0) line.append(node('span', 'vs', 'vs'));
      const who = node('span', side.name, `who ${side.kind}${side.you ? ' you' : ''}`);
      line.append(who);
      if (side.kind === 'bot') line.append(node('span', 'bot', 'bot-tag'));
    });
    if (sides.length) line.setAttribute('aria-label', sides.map(side => side.name).join(' versus '));
    root.append(top, line, node('p', detail, 'game-row-detail'));
    if (action) root.append(action);
    return root;
  }
  // The pages of a list served a page at a time: previous, where, next. Nothing when it fits on one page.
  function pager(label, shown, go) {
    if (!shown || shown.pages <= 1) return null;
    const pages = node('nav', '', 'lobby-pages'); pages.setAttribute('aria-label', label);
    const previous = node('button', '← Previous'), next = node('button', 'Next →');
    for (const [button, step] of [[previous, -1], [next, 1]]) {
      button.type = 'button'; button.dataset.page = String(step);
      button.addEventListener('click', () => go(shown.page - 1 + step));
    }
    previous.disabled = shown.page <= 1; next.disabled = shown.page >= shown.pages;
    const at = node('span', `Page ${shown.page} of ${shown.pages}`); at.setAttribute('aria-live', 'polite');
    pages.append(previous, at, next);
    return pages;
  }
  // A game in progress in Find an opponent: its state, who sits, and a seat to take, or the way back to one's own.
  function tableRow(table) {
    const entry = mine.find(one => one.table.id === table.id);
    const held = (entry?.seats ?? []).map(seat => seat.seat);
    const turn = turnOf(table, held);
    let action = null;
    if (entry || table.openSeats > 0) {
      action = node('button', cardAction(table, entry), 'secondary');
      action.type = 'button';
      action.setAttribute('aria-label', actionName(cardAction(table, entry), table, held));
      if (entry) action.addEventListener('click', () => enter(entry));
      else action.addEventListener('click', () => act(action, () => lobbyRequest(`/api/lobby/tables/${encodeURIComponent(table.id)}/join`, {})));
    }
    return row({ heading: `${table.format} battle`, casual: table.casual === true, tag: tableState(table), tone: table.openSeats > 0 ? 'available' : '',
      sides: versus(table).map(side => ({ ...side, you: held.includes(side.seat) })), detail: turn?.text ?? '', action, className: 'public' });
  }
  function card(table, entry) {
    const root = node('article', '', `game-card${entry ? ' mine' : ''}`);
    const top = node('div', '', 'game-card-top');
    const turn = turnOf(table, (entry?.seats ?? []).map(held => held.seat));
    const invited = invitedState(entry?.invited);
    // An unranked game (ADR 0155) says so beside its title.
    // One's own card says ranked or not in its last line, beside its date; another's says it in the title.
    top.append(title(`${table.format} battle`, !entry && table.casual === true), turn?.mine
      ? node('span', 'Your turn', 'status-tag your-turn')
      : node('span', invited?.tag ?? tableState(table), `status-tag${table.openSeats > 0 ? ' available' : ''}${invited ? ' invited' : ''}`));
    const line = node('div', '', 'versus');
    const sides = versus(table);
    sides.forEach((side, index) => {
      if (index > 0) line.append(node('span', 'vs', 'vs'));
      const who = node('span', '', `side ${side.seat}${entry?.seats?.some(held => held.seat === side.seat) ? ' you' : ''}`);
      const name = node('span', side.name, `who ${side.kind}`);
      who.append(name);
      if (side.kind === 'bot') who.append(node('span', 'bot', 'bot-tag'));
      line.append(who);
    });
    line.setAttribute('aria-label', sides.map(side => side.name).join(' versus '));
    root.append(top, line);
    // Under its Your turn tag, the line says what follows it: the round, and the time left.
    if (turn) root.append(node('p', turn.mine ? [turn.text.replace(/^Your turn(?: · )?/, ''), tableState(table)].filter(Boolean).join(' · ').replace(/^./, first => first.toUpperCase()) : turn.text, `game-turn${turn.mine ? ' mine' : ''}`));
    // What happened since this player's last visit, on their own turn (async recap plan, R4).
    const since = turn?.mine ? sinceVisitLine(entry?.recap) : null;
    if (since) root.append(node('p', since[0].toUpperCase() + since.slice(1), 'game-since'));
    // When it was created and whether it counts on the ladder, on every card of one's own.
    if (entry) {
      const created = createdOn(table.createdAt);
      const meta = node('p', '', 'game-meta');
      if (created) meta.append(node('span', `Created ${created}`, 'game-created'));
      meta.append(node('span', isRanked(table) ? 'Ranked' : 'Unranked', `game-ranked${isRanked(table) ? ' ranked' : ''}`));
      root.append(meta);
    }
    root.append(node('p', table.id, 'game-id'));
    const button = node('button', cardAction(table, entry));
    button.type = 'button';
    button.setAttribute('aria-label', actionName(cardAction(table, entry), table, (entry?.seats ?? []).map(held => held.seat)));
    if (entry) { button.className = 'secondary'; button.addEventListener('click', () => enter(entry)); }
    else button.addEventListener('click', () => act(button, () => lobbyRequest(`/api/lobby/tables/${encodeURIComponent(table.id)}/join`, {})));
    if (entry || table.openSeats > 0) root.append(button);
    if (invited) {
      // The ways out of a seat kept for a friend (ADR 0129): cancel while they have not answered; after a no,
      // another friend, everyone, or nobody.
      const ways = node('div', '', 'card-ways');
      const at = `/api/lobby/tables/${encodeURIComponent(table.id)}`;
      for (const way of invited.actions) {
        if (way === 'cancel') ways.append(tableAction('Cancel invitation', 'secondary', `${at}/invitation`, 'DELETE'));
        if (way === 'reinvite') { const b = node('button', 'Invite another friend', 'secondary'); b.type = 'button'; b.addEventListener('click', () => openCreate({ reinvite: table.id })); ways.append(b); }
        if (way === 'open') ways.append(tableAction('Open the seat to everyone', 'secondary', `${at}/open`));
        if (way === 'close') ways.append(tableAction('Close the table', 'secondary danger', at, 'DELETE'));
      }
      root.append(ways);
    }
    // A game of mine that waits on someone else lays its words on three ripples breaking an arch's reflection, dimmed
    // (docs/art/scene-replacement-plan.md, 10).
    if (waitsOnAnother(entry)) {
      wearScene(doc, root, 'waiting-ripples', { page: 'table/home', form: 'ground', words: Array.from(root.children).filter(child => child.tagName !== 'BUTTON' && !child.classList.contains('card-ways')), sizes: CARD_SIZES });
    }
    return root;
  }
  // The invitations' cards drawn, by their table: one that has not changed is kept when the lists are drawn again
  // (each minute while a time to answer counts down), with its painted ground, as the Friends window keeps its rows.
  let invitationCards = new Map();
  function keptInvitationCards() {
    const next = new Map(invitations.map(invitation => {
      const key = JSON.stringify(invitation), kept = invitationCards.get(invitation.table.id);
      return [invitation.table.id, kept?.key === key ? kept : { key, card: invitationCard(invitation) }];
    }));
    invitationCards = next;
    return [...next.values()].map(one => one.card);
  }
  // A table waiting for this player (ADR 0129): who asks, and the two answers.
  function invitationCard(invitation) {
    const table = invitation.table;
    const root = node('article', '', 'game-card invitation');
    const top = node('div', '', 'game-card-top'), line = node('p', `${table.format} battle · ${table.id}`, 'game-id');
    top.append(node('h3', invitationLine(invitation)), node('span', 'Invitation', 'status-tag invited'));
    root.append(top, line);
    // A friend kept a seat: the Predator waits on the far bank, looking back, dimmed behind the card's words (the
    // game's line is not shown on the home; docs/art/scene-replacement-plan.md, 02).
    wearScene(doc, root, 'invitation-reverse', { page: 'table/home', form: 'ground', words: [top], sizes: '(min-width: 744px) 400px, calc(100vw - 32px)' });
    const ways = node('div', '', 'card-ways');
    // Quiet too: the bell counts it, and the featured space holds the home's one filled action.
    const accept = node('button', 'Accept & play →', 'secondary');
    accept.type = 'button';
    accept.addEventListener('click', () => act(accept, () => lobbyRequest(`/api/lobby/tables/${encodeURIComponent(table.id)}/accept`, {})));
    ways.append(accept, tableAction('Decline', 'secondary', `/api/lobby/tables/${encodeURIComponent(table.id)}/decline`));
    root.append(ways);
    return root;
  }
  // A player met recently: the record between them, when and what they last played, and the way to play again.
  function opponentCard(opponent) {
    const root = node('article', '', `game-card opponent ${opponent.relation ?? 'unknown'}`);
    const top = node('div', '', 'game-card-top');
    const record = opponentRecord(opponent), score = node('span', record.score, 'status-tag record');
    score.setAttribute('aria-label', record.text); score.title = record.text;
    top.append(node('h3', opponent.name), score);
    const when = opponent.lastPlayedAt ? new Date(opponent.lastPlayedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '';
    // The last game, which a challenge starts from: its format and rating, and when.
    root.append(top, node('p', [opponent.format, opponent.casual ? 'unranked' : '', when].filter(Boolean).join(' · '), 'game-turn'));
    const action = opponentAction(opponent);
    if (action) {
      // Quiet, as every action below the featured space is (UX9): the home has one filled action.
      const button = node('button', action.label, 'secondary');
      button.type = 'button';
      button.disabled = !action.act;
      if (action.act === 'challenge') button.addEventListener('click', () => openCreate(challengeRequest(opponent)));
      else if (action.act === 'ask') button.addEventListener('click', () => askFriend(button, opponent));
      root.append(button);
    }
    return root;
  }
  // Asking a recent opponent to be a friend: their card then says the request went, or, when they had asked first,
  // that they are a friend now and can be challenged.
  async function askFriend(button, opponent) {
    if (busy) return;
    busy = true;
    button.disabled = true;
    problem();
    try {
      const answer = await lobbyRequest('/api/friends/requests', { username: opponent.name });
      opponents = opponents.map(one => one.id === opponent.id ? { ...one, relation: answer?.accepted ? 'friend' : 'asked' } : one);
    } catch (error) { problem(reachLine(error)); button.disabled = false; }
    finally { busy = false; }
    if (listing) render();
  }
  // The players met most recently (signed in only), read with the finished games: a finished game is what adds one.
  async function loadOpponents() {
    const reading = revision;
    try {
      const data = account ? await lobbyRequest('/api/lobby/opponents') : { opponents: [] };
      if (reading !== revision) return;
      opponents = data.opponents ?? [];
    } catch { if (reading === revision) opponents = []; }
    if (listing) render();
  }
  function group(kind, label, count) {
    const root = node('section', '', `mine-group ${kind}`);
    root.dataset.kind = kind; root.setAttribute('aria-label', label);
    const head = node('header', '', 'mine-group-head');
    head.append(node('h3', label), node('span', count.text, `lobby-count${count.full ? ' full' : ''}`));
    root.append(head);
    return root;
  }
  // Every game waiting for the player, both kinds together, the most pressing first, each a tap away, and the first
  // one tap away from the header: the games are also in their groups below, this is the way to go through them.
  function yourTurnBand(waiting) {
    const root = node('section', '', 'your-turn-band');
    root.setAttribute('aria-labelledby', 'your-turn-heading');
    const head = node('header', '', 'your-turn-head');
    const heading = node('h3', `Your turn · ${waiting.length}`);
    heading.id = 'your-turn-heading';
    const next = node('button', 'Play next →', 'secondary');
    next.type = 'button';
    next.id = 'play-next';
    next.setAttribute('aria-label', `Play next: ${waiting[0].table.format} battle`);
    next.addEventListener('click', () => enter(waiting[0]));
    head.append(heading, next);
    const rows = node('div', '', 'game-rows');
    rows.append(...waiting.map(entry => {
      const held = (entry.seats ?? []).map(seat => seat.seat);
      const play = node('button', 'Play →', 'secondary');
      play.type = 'button';
      play.setAttribute('aria-label', actionName('Play', entry.table, held));
      play.addEventListener('click', () => enter(entry));
      return row({ heading: `${entry.table.format} battle`, tag: isRanked(entry.table) ? 'Ranked' : 'Unranked', tone: isRanked(entry.table) ? 'ranked' : '',
        sides: versus(entry.table).map(side => ({ ...side, you: held.includes(side.seat) })), detail: [`${turnOf(entry.table, held).text} · ${tableState(entry.table)}`, sinceVisitLine(entry.recap)].filter(Boolean).join(' · '), action: play, className: 'mine' });
    }));
    root.append(head, rows);
    return root;
  }
  // An empty list teaches and links (UX9): what fills it, in a sentence, and one quiet button that does it.
  function emptyState(text, label, act) {
    const root = node('div', '', 'empty-state');
    root.append(node('p', text));
    if (label && listing?.recording !== false && !signInFirst()) {
      const button = node('button', label, 'secondary');
      button.type = 'button';
      button.addEventListener('click', act);
      root.append(button);
    }
    return root;
  }
  const playABot = () => openCreate({ opponent: 'bot' });
  // A kind's games in progress: all of them, since the host keeps at most a few of each (ADR 0147).
  function ongoingGroup(kind, label, entries) {
    const count = ongoingLimit(entries.length, limit), root = group(kind, label, count);
    const cards = node('div', '', 'lobby-grid');
    cards.append(...(entries.length ? entries.map(entry => card(entry.table, entry)) : [kind === 'bots'
      ? emptyState('No games against bots in progress. A bot answers at once, any time.', 'Play a bot →', playABot)
      : emptyState('No games against players in progress. Take an open seat below, or open a table.', 'Open a table →', () => openCreate())]));
    root.append(cards);
    if (count.full) root.append(node('p', `That is the most at once: finish one to start another ${kind === 'bots' ? 'against a bot' : 'against a player'}.`, 'mine-limit'));
    return root;
  }
  // A finished game, as the kept results tell it: the result, who it was against, and the way back to it.
  function finishedCard(item) {
    const summary = finishedSummary(item);
    const created = createdOn(item.createdAt), when = createdOn(item.finishedAt);
    let action = null;
    if (summary.action && item.seats?.length) {
      action = node('button', summary.action, 'secondary'); action.type = 'button';
      action.addEventListener('click', () => enter({ seats: item.seats }));
    } else if (summary.action) {
      action = node('a', summary.action, 'button-link'); action.href = item.replay;
    }
    // Created and finished, labelled, since a card carries both: a game against a player can last days (ADR 0169).
    const standing = { true: 'ranked', false: 'unranked' }[String(summary.ranked)];
    const line = row({ heading: summary.title, casual: summary.casual, standing, tag: summary.tag, tone: `outcome ${summary.tone}`,
      sides: [{ name: `vs ${summary.against}`, kind: item.opponent?.kind ?? 'person' }],
      detail: [summary.voided, created && `Created ${created}`, when && `Finished ${when}`, summary.detail].filter(Boolean).join(' · '), action,
      className: `finished ${summary.tone}` });
    // The game that ended last stands on the stomp's marks hours later, dimmed behind its words; the others keep their
    // slate (docs/art/scene-replacement-plan.md, 11).
    if (item.table && latestFinished(KINDS.map(([kind]) => finished[kind].first)) === item.table) {
      wearScene(doc, line, 'after-the-impact', { page: 'table/home', form: 'ground', words: Array.from(line.children).filter(child => child !== action), sizes: ROW_SIZES });
    }
    return line;
  }
  // A kind's finished games, a page at a time from the host, with that kind's own pages.
  function finishedGroup(kind, label) {
    const shown = finished[kind].data;
    const root = group(kind, label, { text: shown ? String(shown.total) : '…', full: false });
    const rows = node('div', '', 'game-rows');
    if (!shown) rows.append(node('p', 'Finding your finished games…', 'empty-state'));
    else rows.append(...(shown.items.length ? shown.items.map(finishedCard) : [node('p', `No finished games ${label.toLowerCase()} yet.`, 'empty-state')]));
    root.append(rows);
    const pages = pager(`Pages of your finished games ${label.toLowerCase()}`, shown, page => {
      finished[kind].page = page; void loadFinished(kind); root.scrollIntoView?.({ block: 'start', behavior: wantsLessMotion() ? 'auto' : 'smooth' });
    });
    if (pages) root.append(pages);
    return root;
  }
  // Signed in, a kind's finished page is the host's (ADR 0147); elsewhere, the finished tables this browser reaches.
  async function loadFinished(kind) {
    const wanted = finished[kind].page, reading = revision;
    try {
      const data = account ? await lobbyRequest(`/api/lobby/finished/${kind}/${wanted + 1}`) : localFinished(mine, kind, wanted);
      if (reading !== revision || wanted !== finished[kind].page) return;
      finished[kind].data = data; finished[kind].page = data.page - 1;
      if (data.page === 1) finished[kind].first = data.items[0] ?? null;
    } catch (error) {
      // Read again on the next change: a page that failed once is not given up on.
      if (reading === revision) { finishedReads = Math.max(finishedReads, 1); problem(reachLine(error)); }
    }
    if (listing) render();
  }
  // Read on the first read, and again when a game of this player's finished or who is signed in changed: never on
  // every read. A game the host says is over may still be having its result written, so the three reads after a
  // finish read again, which is a bounded wait rather than a page that misses it until the next reload.
  function maybeLoadFinished() {
    if (signInFirst()) return;
    const seen = JSON.stringify([account?.id ?? null, mine.filter(entry => entry.table.over).map(entry => entry.table.id)]);
    if (seen !== finishedSeen) { finishedReads = finishedSeen === null ? 1 : 3; finishedSeen = seen; }
    if (finishedReads <= 0) return;
    finishedReads -= 1;
    for (const [kind] of KINDS) void loadFinished(kind);
    void loadOpponents();
  }
  function render() {
    const key = JSON.stringify([listing, mine, invitations, showAll, account, mode, mineTab, finished, limit, opponents, publicTables, minute, featured?.shown() ?? null]);
    if (key === drawn) return;
    drawn = key;
    // A host without accounts cannot tell whose seats this browser holds: its own open tables are left out here.
    const shownTables = publicTables.data, available = shownTables ? visibleTables(shownTables.items, mine, showAll) : null;
    el('invitations').hidden = invitations.length === 0;
    el('invitations-count').textContent = invitations.length || '';
    el('invitation-cards').replaceChildren(...keptInvitationCards());
    el('opponents').hidden = signInFirst() || !account || opponents.length === 0;
    el('opponents-count').textContent = opponents.length || '';
    el('opponent-cards').replaceChildren(...opponentOrder(opponents).map(opponentCard));
    onOutstanding(mine.some(entry => invitedState(entry.invited)?.waiting));
    const ongoing = ongoingGames(mine);
    const finishedTotal = KINDS.reduce((sum, [kind]) => sum + (finished[kind].data?.total ?? 0), 0);
    const loaded = KINDS.every(([kind]) => finished[kind].data);
    el('mine-count').textContent = ongoing.players.length + ongoing.bots.length + finishedTotal;
    el('ongoing-count').textContent = ongoing.players.length + ongoing.bots.length ? `· ${ongoing.players.length + ongoing.bots.length}` : '';
    el('finished-count').textContent = loaded && finishedTotal ? `· ${finishedTotal}` : '';
    el('tables-count').textContent = shownTables ? shownTables.total : '';
    const none = signInFirst() ? 'Sign in to see your games on any device.' : 'Your games appear here, on every device you sign in on. The quickest first one is against a bot.';
    const waiting = signInFirst() ? [] : yourTurn(mine);
    featured?.setGames(signInFirst() ? [] : mine);
    // One turn alone is the featured space's already: the band would repeat it, and push the lists down as it arrives.
    const band = waiting.length > 1 || (waiting.length === 1 && featured?.shown() !== waiting[0].table.id);
    el('your-turn').replaceChildren(...(band ? [yourTurnBand(waiting)] : []));
    el('your-turn').hidden = !band;
    if (signInFirst() || (!mine.length && !finishedTotal && mineTab === 'ongoing')) el('my-tables').replaceChildren(emptyState(none, 'Play a bot →', playABot));
    else el('my-tables').replaceChildren(...KINDS.map(([kind, label]) => mineTab === 'ongoing' ? ongoingGroup(kind, label, ongoing[kind]) : finishedGroup(kind, label)));
    const rows = node('div', '', 'game-rows');
    if (!available) rows.append(node('p', 'Finding open tables…', 'empty-state'));
    else rows.append(...(available.length ? available.map(tableRow) : [emptyState(showAll ? 'No battles underway. Open the first table.' : 'No open seats right now. Open a table and another player can take its seat.', 'Open a table →', () => openCreate())]));
    const tablePages = pager(showAll ? 'Pages of the battles underway' : 'Pages of the open seats', shownTables, page => { publicTables.page = page; void loadTables(); });
    el('open-tables').replaceChildren(rows, ...(tablePages ? [tablePages] : []));
    el('new-table').disabled = !listing.recording;
    featured?.setDisabled(!listing.recording);
    el('lobby-status').textContent = greetingOr(listing);
    const options = listing.formats;
    if (el('format').options.length === 0) {
      el('format').replaceChildren(...options.map(format => { const option = node('option', format); option.value = format; return option; }));
      el('format').value = listing.format;
    }
  }
  const tablesPath = (all, page) => `/api/lobby/page/${all ? 'all' : 'open'}/${page + 1}`;
  // A page asked for (a filter, previous, next) is read at once; each change the host announces reads the page on show again.
  async function loadTables() {
    const view = showAll, page = publicTables.page, reading = revision;
    try {
      const data = await lobbyRequest(tablesPath(view, page));
      if (reading !== revision || view !== showAll || page !== publicTables.page || !Array.isArray(data?.items)) return;
      publicTables.data = data; publicTables.page = data.page - 1;
    } catch (error) { if (reading === revision) problem(reachLine(error)); }
    if (listing) render();
  }
  let failures = 0, retry = null;
  // A read that failed: said, and tried again later each time, until it answers: a retry, not a clock.
  function interrupted() {
    // A lost connection ends the greeting: the read that comes back says the lobby's own status.
    greeting = null;
    el('lobby-status').textContent = 'Connection interrupted. Reconnecting automatically…';
    // A first read that failed still draws the featured space, from nothing, so the home is not a blank panel.
    if (!listing) featured?.setGames(mine);
    failures += 1;
    globalThis.clearTimeout(retry);
    retry = globalThis.setTimeout(() => void refresh(), Math.min(30000, 1000 * 2 ** (failures - 1)));
  }
  async function refresh() {
    if (closed) return;
    if (loading) { refreshAgain = true; return; }
    loading = true;
    const reading = revision;
    try {
      const tokens = savedSeats(storage).map(item => item.token);
      const view = showAll, page = publicTables.page;
      const [summary, saved, tables] = await Promise.all([lobbyRequest('/api/lobby'), yours(tokens), lobbyRequest(tablesPath(view, page)).catch(() => null)]);
      if (reading !== revision) return;
      // A page that failed keeps the one on show: it is read again on the next change.
      if (Array.isArray(tables?.items) && view === showAll && page === publicTables.page) { publicTables.data = tables; publicTables.page = tables.page - 1; }
      listing = summary;
      mine = saved.tables;
      invitations = saved.invitations ?? [];
      limit = Number.isInteger(saved.ongoingPerKind) ? saved.ongoingPerKind : null;
      onMine({ tables: mine, invitations });
      render();
      maybeLoadFinished();
      // A request waiting either way is answered elsewhere: read the opponents again until it is.
      if (account && opponents.some(one => one.relation === 'asked' || one.relation === 'asking')) void loadOpponents();
      el('lobby-status').textContent = greetingOr(listing);
      maybeRematch();
      failures = 0;
    } catch {
      if (reading === revision && !closed) interrupted();
    } finally {
      loading = false;
      if (refreshAgain) { refreshAgain = false; void refresh(); }
    }
  }
  // Signed in, a player's games are the host's list, the same on every device; the seats this browser saved before
  // signing in are handed to the account once. Signed out where players sign in, there is nothing to resume yet.
  async function yours(tokens) {
    if (account) {
      if (adopted) return lobbyRequest('/api/lobby/mine');
      const owner = account.id;
      const saved = await lobbyRequest('/api/lobby/adopt', { tokens });
      if (account?.id === owner) adopted = true;
      return saved;
    }
    return signInFirst() ? { tables: [] } : lobbyRequest('/api/lobby/resume', { tokens });
  }
  for (const [id, tab] of [['mine-ongoing', 'ongoing'], ['mine-finished', 'finished']]) el(id).addEventListener('click', () => {
    mineTab = tab;
    el('mine-ongoing').setAttribute('aria-pressed', String(tab === 'ongoing'));
    el('mine-finished').setAttribute('aria-pressed', String(tab === 'finished'));
    if (listing) render();
  });
  for (const [id, all] of [['filter-open', false], ['filter-all', true]]) el(id).addEventListener('click', () => {
    if (showAll === all) return;
    showAll = all; publicTables.page = 0; publicTables.data = null;
    el('filter-open').setAttribute('aria-pressed', String(!all));
    el('filter-all').setAttribute('aria-pressed', String(all));
    if (listing) render();
    void loadTables();
  });
  const dialog = el('create-dialog');
  // Found once: once the heading wears its head, its first child is the painting.
  const createHeading = dialog.querySelector('.dialog-heading'), createWords = createHeading.firstElementChild;
  // The friends a seat can be kept for (ADR 0129), read when the dialog opens: the list is short and changes rarely.
  async function loadFriends(chosen) {
    if (mode === 'off' || !account) { friends = []; }
    else {
      try { friends = (await lobbyRequest('/api/friends')).friends ?? []; } catch { friends = []; }
    }
    const placeholder = node('option', 'Choose a friend…');
    placeholder.value = '';
    el('friend').replaceChildren(placeholder, ...friends.map(friend => { const option = node('option', friend.username); option.value = friend.id; return option; }));
    el('friend').value = friendChoice(friends, chosen).value;
    el('opponent').querySelector('option[value="friend"]').hidden = mode === 'off';
  }
  let wanted = null;
  let chosenFriend = null;
  // Solo plays a bot; Multiplayer another player, a friend, or a second player on this device.
  let kind = 'pvp';
  const opponentOf = () => kind === 'solo' ? 'bot' : el('opponent').value;
  function choose(next) {
    kind = next;
    for (const [tab, panel, which] of [['create-solo', 'create-solo-panel', 'solo'], ['create-pvp', 'create-pvp-panel', 'pvp']]) {
      el(tab).setAttribute('aria-selected', String(kind === which));
      el(tab).tabIndex = kind === which ? 0 : -1;
      el(panel).hidden = kind !== which;
    }
    showOpponent();
  }
  for (const [tab, which] of [['create-solo', 'solo'], ['create-pvp', 'pvp']]) el(tab).addEventListener('click', () => choose(which));
  // Two tabs, as a tab list moves: an arrow key goes to the other one.
  el('create-tabs').addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key) || reinviting) return;
    event.preventDefault();
    choose(kind === 'solo' ? 'pvp' : 'solo');
    el(kind === 'solo' ? 'create-solo' : 'create-pvp').focus();
  });
  function showOpponent() {
    const value = opponentOf();
    const missing = value === 'friend' && friendChoice(friends, wanted).missing;
    el('create-help').textContent = missing
      ? 'That player is not in your friends yet. Ask them from the Friends panel, then invite them.'
      : value === 'friend' && friends.length === 0 ? 'Ask a player to be your friend first: the Friends panel asks by their player name.' : help[value];
    el('friend-row').hidden = value !== 'friend' || Boolean(chosenFriend);
    if (chosenFriend && value === 'friend') el('create-help').textContent = `${chosenFriend.username} is told on their phone, and you wait at the table. One invitation at a time.`;
    // Only a game between two players can count on the ladder: a bot or a shared device never does.
    el('ranked-row').hidden = !['person', 'friend'].includes(value) || mode === 'off';
    // A ranked game is 3v3 (ADR 0171): its format is fixed while Ranked is on, and free otherwise.
    const ranked = rankedChosen();
    if (ranked) el('format').value = '3v3';
    el('format').disabled = ranked || Boolean(reinviting);
    el('format-note').hidden = !ranked;
    // So is how long a player has to answer before losing (ADR 0169): a bot always answers.
    el('turn-limit-row').hidden = !['person', 'friend'].includes(value);
    // At the most games of that kind at once (ADR 0147), the host would refuse: say so before the player asks.
    const kind = value === 'bot' ? 'bots' : 'players', full = !reinviting && Number.isInteger(limit) && ongoingGames(mine)[kind].length >= limit;
    if (full) el('create-help').textContent = `You already have ${limit} games ${kind === 'bots' ? 'against bots' : 'against players'} in progress, the most at once. Finish one to start another.`;
    // No friend chosen, nothing to send: a seat is kept for the friend the player picked, never for a default.
    el('create-submit').disabled = full || (value === 'friend' && !el('friend').value);
  }
  el('friend').addEventListener('change', showOpponent);
  el('ranked').addEventListener('change', showOpponent);
  function rankedChosen() {
    return kind === 'pvp' && ['person', 'friend'].includes(el('opponent').value) && mode !== 'off' && el('ranked').checked;
  }
  /**
   * Opens the create dialog, on the opponent, friend, format and rank a rematch or a challenge asks for.
   * @param {{ friend?: string | null, reinvite?: string | null, opponent?: string | null, format?: string | null, ranked?: boolean, level?: string | null }} [asked]
   */
  function openCreate({ friend = null, reinvite = null, opponent = null, format = null, ranked = true, level = null } = {}) {
    if (signInFirst()) { askSignIn(); return; }
    if (!listing) return;
    reinviting = reinvite;
    wanted = friend;
    el('create-problem').hidden = true;
    el('create-title').textContent = reinvite ? 'Invite another friend' : 'Create a table';
    el('create-submit').textContent = reinvite ? 'Invite →' : 'Create & play →';
    el('opponent').disabled = Boolean(reinvite);
    for (const tab of ['create-solo', 'create-pvp']) el(tab).disabled = Boolean(reinvite);
    kind = opponent === 'bot' ? 'solo' : 'pvp';
    if (friend || reinvite) el('opponent').value = 'friend';
    else if (opponent && opponent !== 'bot') el('opponent').value = opponent;
    if (format && [...el('format').options].some(option => option.value === format)) el('format').value = format;
    // A rematch against a bot plays the same level again (ADR 0180); a new table starts on Hard, as the lobby always did.
    el('bot-level').value = [...el('bot-level').options].some(option => option.value === level) ? level : 'hard';
    // A ranked game is 3v3 (ADR 0171): played again in another format, a game from before that is played unranked.
    el('ranked').checked = ranked !== false && (!format || format === '3v3'); el('ranked').disabled = Boolean(reinvite);
    el('turn-limit').value = '72'; el('turn-limit').disabled = Boolean(reinvite);
    const opening = revision;
    void loadFriends(friend).then(() => {
      if (opening !== revision || signInFirst()) return;
      choose(kind);
      const chosen = showFriendChosen(friend && !reinvite ? friends.find(one => one.id === friend) : null);
      if (!dialog.open) dialog.showModal();
      // The friend is chosen: the first control left to set is Ranked.
      if (chosen) el('ranked').focus();
    });
  }
  // Opened on a friend (Invite, Challenge, a Rematch link), the window names them by their initial and name in place of
  // the tabs and the two selects: the choice is made, and another opponent is a new battle (docs/art/journeys/pages.md).
  function showFriendChosen(chosen) {
    chosenFriend = chosen ?? null;
    el('create-friend').hidden = !chosen;
    for (const part of [el('create-tabs'), el('opponent'), dialog.querySelector('label[for="opponent"]')]) part.hidden = Boolean(chosen);
    showOpponent();
    // Opened on a friend, the window's heading wears the empty bank: someone is asked to meet the player across the
    // pool (docs/art/scene-replacement-plan.md, 01).
    if (chosen) wearScene(doc, createHeading, 'empty-bank', {
      page: 'table/home', form: 'head', side: 'start', words: createWords, focus: '70% 50%',
      sizes: '(min-width: 512px) 480px, calc(100vw - 32px)',
    });
    else undressScene(createHeading);
    if (chosen) {
      el('create-friend-initial').textContent = initialOf(chosen.username);
      el('create-friend-name').textContent = chosen.username;
      dialog.setAttribute('aria-describedby', 'create-friend');
    } else dialog.removeAttribute('aria-describedby');
    return Boolean(chosen);
  }
  // Sent here by "Rematch" (ADR 0129): the dialog opens on the same opponent once the player is signed in and the
  // tables are listed, and the address is cleaned so a reload does not ask again.
  function maybeRematch() {
    if (!pendingRematch || !listing || signInFirst()) return;
    const again = pendingRematch;
    pendingRematch = null;
    globalThis.history?.replaceState?.(null, '', '/lobby');
    openCreate(again);
  }
  el('new-table').addEventListener('click', () => openCreate());
  for (const id of ['create-close', 'create-cancel']) el(id).addEventListener('click', () => dialog.close());
  const help = {
    person: 'You take the first seat. Another player can join from this lobby or with your invitation.',
    friend: 'The second seat is kept for your friend: nobody else can take it. They are told on their phone, and you wait at the table. One invitation at a time.',
    bot: 'The bot plays the other side. Your game is saved so you can come back later.',
    hotseat: 'Both players use this device. Pass it between turns.',
  };
  el('opponent').addEventListener('change', showOpponent);
  function giveBackCreate(submit, words) { busy = false; submit.textContent = words; submit.removeAttribute('aria-busy'); showOpponent(); }
  /** Sends what the Create window says: an invitation to another friend, or a new table, entered at once. True once the page is leaving. */
  async function sendCreate() {
    if (opponentOf() === 'friend' && !el('friend').value) throw new Error('Choose a friend to keep the seat for.');
    if (reinviting) {
      await lobbyRequest(`/api/lobby/tables/${encodeURIComponent(reinviting)}/invitation`, { friend: el('friend').value });
      dialog.close();
      await refresh();
      return false;
    }
    const opponent = opponentOf(), between = ['person', 'friend'].includes(opponent);
    enter(await lobbyRequest('/api/lobby/tables', { opponent, format: el('format').value, friend: opponent === 'friend' ? el('friend').value : undefined,
      // A bot is chosen by how strong it is, never by its name (ADR 0180).
      ...(opponent === 'bot' ? { level: el('bot-level').value } : {}),
      ...(between && !el('ranked').checked ? { ranked: false } : {}), ...(between ? { turnLimit: Number(el('turn-limit').value) } : {}) }));
    return true;
  }
  el('create-table').addEventListener('submit', async event => {
    event.preventDefault();
    if (busy) return;
    busy = true;
    // The press is answered at once, as the featured action says Opening…: the window waits for the host.
    const submit = el('create-submit'), words = submit.textContent;
    let leaving = false;
    submit.disabled = true;
    submit.textContent = reinviting ? 'Inviting…' : 'Creating…';
    submit.setAttribute('aria-busy', 'true');
    el('create-problem').hidden = true;
    try {
      leaving = await sendCreate();
    } catch (error) { el('create-problem').textContent = reachLine(error); el('create-problem').hidden = false; }
    finally {
      // Once the battle's page is asked for, the window keeps saying Creating… until the page changes; a page brought
      // back from the back-forward cache gives the action back.
      if (leaving) globalThis.addEventListener?.('pageshow', event => { if (event.persisted) giveBackCreate(submit, words); }, { once: true });
      else giveBackCreate(submit, words);
    }
  });
  // No clock reads the lists (ADR 0164): the host says when they changed, and the stream's `ready` -- the page
  // opened, back in view, back online -- reads them too. A change heard while the player is in the create dialog
  // or acting waits for them to finish rather than redrawing under them.
  let owed = false;
  const resume = () => {
    if (doc.hidden) return;
    if (dialog.open || busy) { owed = true; return; }
    owed = false;
    void refresh();
  };
  dialog.addEventListener('close', () => { if (owed) resume(); });
  // Back in view or back online reads at once, whatever the stream can say yet.
  doc.addEventListener('visibilitychange', resume);
  globalThis.addEventListener?.('online', resume);
  // Notices marked read on another page move the bell alone: the lists are not read again for them (#1152). The
  // stream is listened to once the sign-in has said who is there, and never for a guest, whom the host refuses it.
  let unlisten = null;
  function listen(on) {
    if (on && !unlisten) unlisten = changes(event => { if (listsMoved(event)) resume(); });
    else if (!on && unlisten) { unlisten(); unlisten = null; }
  }
  return {
    /** Opens a game of the player's, as its card's Resume does. */
    enter,
    /** Draws the lists again: the featured space chose another table, which the Your turn band leaves out or not. */
    redraw: () => { if (listing) render(); },
    /** Opens the create dialog, as New battle does. */
    create: asked => openCreate(asked),
    stop: () => { listen(false); globalThis.clearTimeout(retry); doc.removeEventListener('visibilitychange', resume); globalThis.removeEventListener?.('online', resume); },
    /** Opens the create dialog with that friend chosen: what the Friends panel's Invite does. */
    invite: friend => openCreate({ friend: friend?.id ?? null }),
    /** Told every friends list the Friends panel reads, so each recent opponent offers the way its friendship allows. */
    friendsChanged(list) {
      const next = reconcileRelations(opponents, list);
      if (next === opponents || next.every((one, index) => one === opponents[index])) return;
      opponents = next;
      if (listing) render();
    },
    /** Told every read of the player's games, so the bell counts them without reading them again. */
    onMine(tell) { onMine = tell; },
    /** Reads the lists again: the bell answered an invitation. */
    refresh: () => void refresh(),
    /** Told whenever whether an invitation of this player's is waiting changes, so the Friends panel can say so. */
    onOutstanding(tell) { onOutstanding = tell; },
    /**
     * Told by the sign-in whenever who is signed in changes; the lists are read again for them, the first time too: the
     * page reads nothing before. `guest` says a guest is signed in (`next` is then null): nothing is read, the stream is
     * let go, and so is a read under way.
     */
    setAccount(next, nextMode, { guest = false, said = null } = {}) {
      const changed = (next?.id ?? null) !== (account?.id ?? null) || nextMode !== mode || guest !== closed;
      account = next;
      mode = nextMode;
      closed = guest;
      if (changed) greeting = said;
      if (said) el('lobby-status').textContent = said;
      if (closed) { globalThis.clearTimeout(retry); el('lobby-status').textContent = ''; }
      listen(!closed);
      if (changed) {
        revision += 1; adopted = false; mine = []; invitations = []; opponents = []; limit = null; finishedSeen = null; finishedReads = 0;
        // Open seats leave out the player's own tables: another account's page is not this one's.
        publicTables.page = 0; publicTables.data = null;
        for (const [kind] of KINDS) finished[kind] = { page: 0, data: null };
        if (dialog.open) dialog.close();
        featured?.reset();
        problem();
        if (listing) render();
        void refresh();
      }
    },
  };
}

if (typeof document !== 'undefined') {
  let storage = null;
  try { storage = globalThis.localStorage; } catch { /* Invitations still work without browser storage. */ }
  // Read before the lobby answers the address and clears it: what the address asked for comes before a tutorial.
  const plainVisit = !globalThis.location.search && !globalThis.location.hash;
  let session = null;
  try { session = globalThis.sessionStorage; } catch { /* No tutorial opens by itself; Learn to play still lists them. */ }
  // The featured space opens a game through the lobby, which mounts after it: each press reaches it then.
  let lobby = null;
  const featured = mountFeatured(document, { enter: entry => lobby.enter(entry), openCreate: asked => lobby.create(asked), go: link => globalThis.location.assign(link),
    session, ambience: () => motion?.watch(), changed: () => lobby?.redraw() });
  lobby = mountLobby(document, globalThis.location, storage, { featured });
  const practiceList = mountPracticeList(document);
  const door = mountDoor(document);
  // A guest's home (UX15): the next lesson featured, and its keep panel under it; with none left, the panel leads.
  let guestNow = false;
  const listed = cards => {
    featured.setLessons(cards);
    const ahead = Boolean(cards?.some(card => card.next));
    door.lessonAhead(ahead);
    document.getElementById('featured').hidden = guestNow && !ahead;
  };
  const tutorials = mountTutorials(document, { session, plain: () => plainVisit, opening: door.lesson, listed });
  // Signed in as a guest a moment ago, on this page or before a provider's return page: the account it became says its
  // tutorials are kept, once (UX15, #1299).
  let lastGuest = null;
  const panel = document.getElementById('sign-in-panel');
  // The door for whoever is signed in (UX15): a guest's keep panel stands under the featured lesson, before Learn to
  // play (doors.md, the guest's home); anyone else's door stands where the doors stand, before the games.
  function placeDoor({ guest, playable }) {
    if (guest) {
      door.guest();
      document.getElementById('featured').after(panel);
    } else {
      document.getElementById('home-games').before(panel);
      if (playable) door.member();
      else door.signedOut();
      document.getElementById('featured').hidden = false;
    }
    // A guest's home shows the lessons, which live with the games: the sections it may not reach are hidden by its mark.
    document.getElementById('home-games').hidden = !playable && !guest;
  }
  const keepPanelFocused = () => {
    panel.scrollIntoView?.({ block: 'start' });
    document.getElementById('sign-in-heading').focus({ preventScroll: true });
  };
  const next = nextPath(globalThis.location.search);
  // The offer of pop-ups (N4): made when a game against a person waits on the other player, once the switch has read
  // this browser, whichever of the two comes first.
  let offer = null, offerMoment = false, accountsOff = false, lastWaiting = null;
  const navigation = mountNavigation(document, storage, {
    onDevice: () => { offer?.changed(); if (offerMoment) offer?.consider(); },
    onInvite: lobby.invite,
    onFriends: lobby.friendsChanged,
    onInbox: () => lobby.refresh(),
    async onChange(account, mode) {
      // A guest plays the tutorials and nothing else (ADR 0207): its home is the lessons and the way to sign in.
      const member = memberOf(account), guest = Boolean(account) && !member;
      // Read before a sign-in leaves for `next`, so the mark is not said later on another visit to the home.
      const said = greetingAfter(session, member, guest ? account.id : null, lastGuest, { known: mode !== 'unavailable' });
      if (member && next) { globalThis.location.assign(next); return true; }
      // Told after the games may have been read: the offer asks through the seat, or the account, from now on.
      if (accountsOff !== (mode === 'off')) {
        accountsOff = mode === 'off';
        void seatPush.setSeat(accountsOff ? lastWaiting : null);
        offer?.changed();
      }
      // A signed-in account's lessons are asked for first: the featured space waits for them and for the games, and
      // the dozen reads the lists and the header make queue behind them on a slow phone (#1207). Nobody's are told
      // at once, so after the lobby, whose change of account empties the featured space.
      const lessons = account ? tutorials.setAccount(account) : null;
      const playable = Boolean(member) || mode === 'off';
      guestNow = guest;
      placeDoor({ guest, playable });
      if (playable || guest) featured.playable();
      lastGuest = guest ? account.id : null;
      lobby.setAccount(member, mode, { guest, said });
      // A guest has no games to read: told none after the lobby, whose change of account empties the featured space.
      if (guest) featured.setGames([]);
      practiceList.setAccount(member);
      // A tutorial is a signed-in account's (ADR 0187); the first opens by itself for an account it is new to.
      const opened = Boolean(await (lessons ?? tutorials.setAccount(account)));
      // Sent from a lesson's end to keep its tutorials (`/#keep-tutorials`): the keep panel takes the focus.
      if (guest && !opened && globalThis.location.hash === '#keep-tutorials') keepPanelFocused();
      return opened;
    },
  });
  lobby.onOutstanding(navigation.setOutstanding);
  // With accounts off nobody is signed in: the offer asks through the waiting game's seat instead (#1127).
  const seatPush = seatPushSource({ onChange: () => { offer?.changed(); if (offerMoment) offer?.consider(); } });
  const devices = () => (accountsOff ? { state: seatPush.state, turnOn: seatPush.turnOn } : { state: () => navigation.devices.offerState(), turnOn: () => navigation.devices.turnOn() });
  offer = mountPushOffer(document, { storage, source: { state: () => devices().state(), turnOn: () => devices().turnOn() } });
  lobby.onMine(mine => {
    navigation.inbox.feed(mine);
    const waiting = (mine.tables ?? []).find(waitsOnAPerson);
    lastWaiting = waiting ?? null;
    void seatPush.setSeat(accountsOff ? lastWaiting : null);
    offerMoment = Boolean(waiting);
    if (offerMoment) offer.consider();
    else offer.withdraw();
  });
}
