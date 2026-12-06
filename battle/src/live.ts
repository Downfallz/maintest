import { createBattleServices } from '../../table/battle-services.js';
import { serviceControls } from './services';
import { createBattleReactions } from '../../table/battle-reactions.js';
import { reactionControls } from './reactions';
import { creatureInspection, creatureCues, creatureSpoken } from '../../table/battle-inspection.js';
import { chipElement, conditionIcons, iconElement, type EffectChip } from './condition-icons';
import { inspectionControls } from './inspection';
import { battleTargetState, battleTargetTag } from '../../table/battle-targets.js';
import { battleOrder, createBattleOrderReveal, tieMarks } from '../../table/battle-order.js';
import { orderControls } from './order';
import { createBattleGrowth, crestInset, mutationSchedule } from '../../table/battle-growth.js';
import { growthControls } from './growth';
import { atlasControls } from './mutation-atlas';
import { createBattleUpkeep, roundBar } from '../../table/battle-upkeep.js';
import { upkeepControls } from './upkeep';
import { createAnnouncer, createBattlePlayback, fieldChips, wordCaster } from '../../table/battle-playback.js';
import { createBattleHistory } from '../../table/battle-history.js';
import { historyControls } from './history';
import { buildRecap, recapOpensOnItsOwn } from '../../table/battle-recap.js';
import { recapControls } from './recap';
import { battleGuidance, waitingOn } from '../../table/battle-guidance.js';
import { createSeenSender, presentAt, savePresent, saveSeen, seenSince } from '../../table/battle-seen.js';
import { friendAction, opponentCard, opponentOf, readsAboutOpponent } from '../../table/battle-opponent.js';
import { guidanceControls } from './guidance';
import { effectiveSettings, gameOverride, loadSettings, localSettings, saveGameOverride } from '../../table/game-preferences.js';
import { BattleAudio, soundControl } from './audio';
import { mutationScene } from './mutation-scene';
import { BattleScene } from './scene';
import type { SceneFrame } from './types';
import { besideHead, drawnPart, insideShift, plaqueClearance, plaquesApart, plaquesTouching } from '../../table/battle-layout.js';
import { creatureButton, placeHitTargets, renewCaption, speakCreature } from './targets';
import { bootScene, renderSize } from './boot';
import { windowFamily } from './windows';
import { combatControls } from './combat';
import { createBattleCombat } from '../../table/battle-combat.js';
import { planningControls, type Catalogue } from './planning';
import { matchControls } from './match';
import { resultCardElement, type ResultCard } from './result-card';
import { rematchPlan } from '../../table/outcome.js';
import { createBattlePlanning } from '../../table/battle-planning.js';
import { createBattleMatch } from '../../table/battle-match.js';
import { replayOf, operatorToken, replayMessage } from '../../table/session.js';
import { httpTransport, replayTransport } from '../../table/transport.js';
import { battleSeats, seatPath } from '../../table/battle-seats.js';
import { openPractice, practiceBand, practiceBrief, practiceOf } from '../../table/battle-practice.js';
import { answeredWith, reach, reachLine } from '../../table/reach.js';
import { holdsTheNextRound, lessonOverText, tutorialOf, withoutAssisted } from '../../table/battle-tutorial.js';
import { tutorialControls } from './tutorial.js';
import { battleMoment, mountPushOffer } from '../../table/push-offer.js';
import { createLiveConnection } from '../../table/battle-live.js';
import { signInPath } from '../../table/account.js';
import { arrivalFor, readArrival } from '../../table/arrival.js';
import { seatLabel } from '../../table/invitation.js';
import { PRACTICE_WORDS, firstWords, loadingWords } from '../../table/battle-loading.js';
import { phaseLabel, stepLabel, tempoLabel } from '../../table/terms.js';
import { catchPageErrors, createPageErrors, mountFeedback } from '../../table/feedback-sheet.js';

// The page's own errors, kept from the start for a bug report sent from it (ADR 0189).
const pageErrors = createPageErrors();
catchPageErrors(window, pageErrors);

interface Choice { seat: string; token: string; table: { id: string; format: string; round?: number; seats?: { seat: string; name: string; kind?: string; account?: string }[] } }
interface Creature { form: string; description: string; id: string; name: string; label: string; enemy: boolean; health: number; maxHealth: number; energy: number;
  totalDefense: number; currentInitiative: number; isAlive: boolean; isStunned: boolean; isStunImmune: boolean;
  knownSpells?: string[]; conditions: { effect: { kind?: string; $type?: string; amount?: number }; remainingRounds: number | null }[];
  evolution?: { artworkId: string | null; artworkFile: string | null; capstoneEffectIds: string[] } }
interface View { board: object; over: boolean; waiting: unknown; waitingFor: string | null;
  outcome?: { winner?: string; reason?: string }; answerBy?: string | null;
  // What the host kept of this seat's last visit, and when the last move was (ADR 0194).
  seen?: { sequence: number; at: string } | null; lastMoveAt?: string | null; feed?: unknown[] }
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const text = (id: string, value: string) => { if ($(id).textContent !== value) $(id).textContent = value; };
// The loading card's words while the board is on its way (G3): a practice says it is one; a seat names itself and,
// once the host described its table, the other players.
// Once a board has stood on this page, the battle is open: a return to the tab or from the back/forward cache asks it
// again behind no card, as it always has (G3's review).
let boardStood = false;
const heldAt = (table: string): string[] => heldSeats.filter(one => one.table.id === table).map(one => one.seat);
const opening = (words: { title: string; detail: string }) => { text('load-title', words.title); text('load-detail', words.detail); };
// The small word under the round's number (docs/art/journeys/match.md, `second-round`): plain while it names a
// phase. At a round's start or end, and beside a countdown, it holds two forms, the short one a phone shows and the
// plan's words a wide screen shows (battle.css picks); the short one is followed by what a screen reader hears.
function roundWord(bar: ReturnType<typeof roundBar>) {
  const node = $('round-phase'), key = JSON.stringify(bar);
  if (node.dataset.bar === key) return;
  node.dataset.bar = key;
  if (bar.short === bar.full && !bar.said) { node.textContent = bar.full; return; }
  const form = (className: string, word: string, said = '') => {
    const span = Object.assign(document.createElement('span'), { className });
    span.append(word);
    if (said) span.append(Object.assign(document.createElement('span'), { className: 'unseen', textContent: `, ${said}` }));
    return span;
  };
  node.replaceChildren(form('round-short', bar.short, bar.said), form('round-full', bar.full));
}
// Says what each resolved action did, once, in the one live region. A result that repeats the one before is said
// again (#1267).
const announce = createAnnouncer($('playback-announcement'), (again: () => void) => { window.setTimeout(again, 150); });
const audio = new BattleAudio();
const scene = new BattleScene(new URL('battle-art/', document.baseURI).href);
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const reduced = () => motion.matches || $<HTMLInputElement>('reduce-motion').checked;
// Short reads time out; the stream keeps its connection's abort signal instead.
const request = (path: RequestInfo | URL, options?: RequestInit) =>
  fetch(path, { ...options, signal: options?.signal ?? AbortSignal.timeout(15000) });
let storage: Storage | null = null;
try { storage = localStorage; } catch { /* A linked seat still works when storage is unavailable. */ }
let ready = false;
let receiving = false;
let selected: Choice | null = null;
let view: View | null = null;
let catalogue: Catalogue | null = null;
let inspected: string | null = null;
let creatures: Creature[] = [];
let frame: SceneFrame = { round: null, stage: 'decision', target: null, actor: null, targets: [], creatures: [] };
let discovering = 0;
let heldSeats: Choice[] = [];
// Whether the next discovery starts the scenario's practice again from its cut rather than resuming it (ADR 0179).
let restartPractice = false;
let rendererFailed = false;
// The seat being shown, as this browser remembers what it saw of it, and the last mark kept for it.
let seenGame: string | null = null, seenKept: number | null = null;
// Also tells the host the mark, so another device of this seat knows it (ADR 0194).
let seenSender: ReturnType<typeof createSeenSender> | null = null;
// The recap (docs/tabletop/async-recap-plan.md): the seat's feed gathered since the page opened on it, loaded back to
// the last visit when the live window does not reach it; the mark of that visit, read once as the seat comes back; and
// whether the sheet waits to open on its own, which holds the catch-up behind it until a button is chosen.
type FeedEntry = { sequence: number } & Record<string, unknown>;
let recapFeed = new Map<number, FeedEntry>(), recapBack: number | null = null, recapDecided = false, recapPending = false;
// The last visit the open sheet marks New from, and whether the feed was loaded back to it.
let recapSeen: number | null = null, recapSeenAt: string | null = null, recapLoad = 0;
const nodes = new Map<string, HTMLButtonElement>();
// What the scene drew for a creature whose button the page has not made yet.
const shownArt = new Map<string, string>();
const name = (id: unknown) => creatures.find(one => one.id === String(id))?.label ?? `Creature ${id}`;
const seatName = (seat: string): string => seatLabel(seat);
const connection = createLiveConnection({ onState: status, onView: (served: View | null, content: Catalogue | null) => {
  receiving = true;
  // A tutorial's assisted questions are answered by the host (ADR 0187): the page draws nothing of them.
  const next = served ? withoutAssisted(served) as View : served;
  // The match begins once everyone is seated: an opponent who took an open seat is named from then on.
  if (view?.waiting && next && !next.waiting) void loadOpponent(true);
  try {
    view = next; catalogue = content ?? catalogue;
    gather(next?.feed);
    // Coming back to the seat: its last visit, read once, opens the sheet on its own after an hour away with
    // something not seen. Decided before the playback reads the view, so the catch-up waits behind the sheet.
    if (next && seenGame && !recapDecided) comingBack(next);
    if (next) services.receive(next);
    reactions.receive(next);
    history.receive(next, catalogue); upkeep.receive(next); orderReveal.receive(next, { since: seenGame ? seenSince(storage, seenGame, next?.seen) : null }); growth.receive(next, catalogue);
    combat.receive(next); planning.receive(next); match.receive(next, catalogue);
    playback.receive(next, new Map(catalogue?.cards?.map(card => [card.id, card]) ?? []),
      { effects: catalogue?.effects ?? [], packages: new Map(catalogue?.packages?.map(pack => [pack.id, pack]) ?? []), animate: visible() && !combat.model().target && !planning.model().opened && !match.model().active,
        // A page opened again plays what happened while it was closed, from the last result this browser showed.
        since: seenGame ? seenSince(storage, seenGame, next?.seen) : null });
  } finally { receiving = false; }
  if (recapUI.isOpen()) drawRecap();
  render();
} });
const visible = () => ready && !rendererFailed && !document.hidden && !recapPending &&
  !document.querySelector('.navigation-panels dialog[open]') &&
  !['inspect-dialog', 'settings-dialog', 'result-dialog', 'match-dialog', 'concede-dialog', 'history-dialog', 'help-dialog', 'upkeep-dialog', 'order-dialog', 'growth-dialog', 'atlas-dialog', 'opponent-dialog', 'reactions-dialog', 'practice-brief', 'concept-dialog', 'feedback-dialog', 'recap-dialog'].some(id => $<HTMLDialogElement>(id).open) &&
  // A revealed turn order holds the field until Continue: what arrives meanwhile waits for it.
  !orderUI.isReading();
let tabStorage: Storage | null = null;
try { tabStorage = sessionStorage; } catch { /* The receipt still works without storage. */ }
const upkeep = createBattleUpkeep(tabStorage);
// The game the lobby's featured space opened, by its line ("Round 3 against Rook"), shown until its board arrives (UX9).
let arriving: string | null = null;
const history = createBattleHistory({ load: () => connection.history(), onChange: () => render() });
const orderReveal = createBattleOrderReveal();
const growth = createBattleGrowth();
const combat = createBattleCombat({ connection, onChange: () => render(), visible });
const planning = createBattlePlanning({ connection, onChange: () => render(), visible });
const match = createBattleMatch({ connection, onChange: () => render() });
const playback = createBattlePlayback({ onChange: () => render(), onUpkeepHandled: round => upkeep.presented(round) });
// Opening a live choice or the result is the player's skip: what was still queued, upkeep included, is passed over.
const passOver = () => playback.skip({ dismissUpkeep: true });
const controls = combatControls(combat, name, passOver);
// The full mutation tree, one view for the chooser, the public reference and a revealed mutation's path.
const atlasUI = atlasControls(() => render());
// Opening the team's tempos by hand reads the round's reveal, as Continue does: its receipt and crests leave the
// field to the tempos.
const beforePlanning = () => {
  passOver();
  const receipt = growth.receipt() as { sequence: number } | null;
  if (receipt && planning.model().latest?.waitingFor === 'Speed') { revealRead = receipt.sequence; growth.dismiss(); }
};
// The team's last pick followed back onto the field (UX12b, #1076): the focus on the reveal's receipt once it is on the
// frame; until the host reveals (a friend still picking), on the creature the pick went to, else the team's first
// living one. A reveal that comes later takes the focus from that creature only, never from where the player went.
// The wait belongs to its round: a reveal with no receipt (both teams passed) ends it when the round moves on.
let receiptAwaited: string | null = null, receiptRound: number | null = null;
const receiptOpen = () => $('growth-receipt').querySelector<HTMLElement>('[data-growth-open]');
const shownRound = () => (view as { board?: { roundNumber?: number } } | null)?.board?.roundNumber ?? null;
function followPick(creature: number | null) {
  const own = creature ?? creatures.find(one => !one.enemy && one.isAlive)?.id;
  receiptAwaited = own == null ? '' : String(own); receiptRound = shownRound();
  if (own != null) nodes.get(String(own))?.focus({ preventScroll: true });
  giveReceiptFocus();
}
function giveReceiptFocus() {
  if (receiptAwaited == null) return;
  if (shownRound() !== receiptRound) { receiptAwaited = null; return; }
  // The body counts as waiting: a creature's button disabled while the friend picks drops the focus there.
  const focused = document.activeElement as HTMLElement | null;
  const waiting = !focused || focused === document.body || (focused.dataset.creature === receiptAwaited && $('actor-layer').contains(focused));
  if (!waiting) { receiptAwaited = null; return; }
  const see = receiptOpen();
  if (!see?.getClientRects().length) return;
  receiptAwaited = null; see.focus({ preventScroll: true });
}
const planningUI = planningControls(planning, name, beforePlanning, inspectCreature, atlasUI, followPick);
// The round review is read-only: it covers a draft without dropping it, the way the inspection does.
// The end card plays the same game again (ADR 0153): against this table's opponent, with the seats this browser holds
// at it. A recording is nobody's game to play again.
const rematchOf = () => {
  if (!selected || (view as { replay?: unknown } | null)?.replay) return null;
  const held = heldSeats.filter(one => one.table.id === selected!.table.id).map(one => one.seat);
  return rematchPlan(selected.table, held.length ? held : [selected.seat], opponentCard(opponent.seat, opponent.ladder, opponent.friends).friend);
};
const matchUI = matchControls(match, () => { passOver(); combat.close(); planning.close(); }, rematchOf, () => catalogue?.effects ?? [], () => tutorialUI.ending());
// The offer of pop-ups (notifications plan, N4): made while a game against a person waits on the other player, and
// at the end of the first tutorial, once the seat's switch has read this browser, whichever comes first.
let pushOffer: ReturnType<typeof mountPushOffer> | null = null, offerMoment = false;
const services = createBattleServices({ onChange: () => { servicesUI.render(); pushOffer?.changed(); if (offerMoment) pushOffer?.consider(); } });
const servicesUI = serviceControls(services, storage);
// A game's seat is asked through its own switch; a tutorial's practice seat answers no lobby route, so its end is
// asked through the account's switch, which the site's navigation mounts on this page (navigation.js).
type Devices = { offerState: () => { ready: boolean }, turnOn: () => Promise<unknown> };
const accountDevices = () => (globalThis as { downfallNavigation?: { devices?: Devices } }).downfallNavigation?.devices ?? null;
const inPractice = () => Boolean((view as { practice?: unknown } | null)?.practice);
// The card stands over the field at the top: the creatures it covers are inert until it goes (#1206).
let laidOut = false;
pushOffer = mountPushOffer(document, { storage, covers: '#actor-layer .creature', placed: () => laidOut, source: {
  state: () => (inPractice() ? accountDevices()?.offerState() ?? { ready: false } : services.offerState()),
  turnOn: () => (inPractice() ? accountDevices()?.turnOn() ?? Promise.resolve({ ready: false }) : services.turnOn()),
} });
document.addEventListener('devices-changed', () => { pushOffer?.changed(); if (offerMoment) pushOffer?.consider(); });
// Reactions (ADR 0173): the set of short messages the two players send each other, and the bubbles that show them.
const reactions = createBattleReactions({ onChange: () => reactionsUI.render(), storage });
const reactionsUI = reactionControls(reactions, {
  opponentName: () => opponentCard(opponent.seat, opponent.ladder, opponent.friends).name || 'Opponent',
  onShown: shown => { keepForGame({ reactions: shown }); reactions.setShown(shown); },
});
// Report or suggest (ADR 0189): from the settings and the result, sent with the seat on screen, which lets the host
// attach the round and the position; a recording is no seat, and its feedback is the account's.
const feedbackUI = mountFeedback(document, { request, token: () => selected?.token ?? null, inGame: () => Boolean(selected?.token),
  errors: pageErrors, fallbackFocus: () => $('settings'), onClose: () => render() });
const inspectionUI = inspectionControls();
const historyUI = historyControls(history, () => playback.skip(), () => render(), () => recapBack);
// Go to my turn settles the board on the present, as the playback's own Skip all does; Replay step by step leaves
// what the sheet held back to the playback, which plays it once the field is in view.
const recapUI = recapControls({ onGo: () => passOver(), onReplay: () => {}, onClose: () => render() });
$('recap-open').addEventListener('click', event => openRecap(event.currentTarget as HTMLElement, seenKept ?? recapBack, view?.seen?.at ?? null));
// The mutation reveal last read: opened with See and closed, or set aside with Continue.
let revealRead: number | null = null;
const revealUnread = () => { const receipt = growth.receipt() as { sequence: number } | null; return Boolean(receipt) && receipt!.sequence !== revealRead; };
const growthUI = growthControls(growth, () => playback.skip(), () => render(), atlasUI);
const tutorialUI = tutorialControls(() => render(), request);
const helpUI = guidanceControls(storage, () => playback.skip(), () => render(), muted => keepForGame({ help: !muted }));
function gather(feed: unknown) {
  if (!Array.isArray(feed)) return;
  for (const entry of feed as FeedEntry[]) if (Number.isInteger(entry?.sequence)) recapFeed.set(entry.sequence, entry);
}
// The seat on screen until now: the time away the recap measures starts here too.
function resetRecap() {
  if (seenGame && view) savePresent(storage, seenGame, Date.now());
  recapUI.dismiss(); recapFeed = new Map(); recapBack = null; recapDecided = false; recapPending = false;
  recapSeen = null; recapSeenAt = null; recapLoad++;
}
// A device holding both seats is two people side by side (ADR 0120): neither comes back to the game.
const hotseat = () => Boolean(selected) && heldSeats.filter(one => one.table.id === selected!.table.id).length > 1;
const opponentName = () => {
  const card = opponentCard(opponent.seat, opponent.ladder, opponent.friends);
  return card.kind === 'person' || card.kind === 'bot' ? card.name : null;
};
const recapOf = (seen: number | null, seenAt: string | null) => buildRecap({ view, feed: [...recapFeed.values()], seen, seenAt,
  now: Date.now(), catalogue, opponent: opponentName() });
function comingBack(next: View) {
  recapDecided = true;
  recapBack = seenSince(storage, seenGame!, next.seen);
  const now = Date.now(), recap = buildRecap({ view: next, feed: [...recapFeed.values()], seen: recapBack, now, catalogue, opponent: opponentName() });
  recapPending = recapOpensOnItsOwn({ view: next, recap, now, presentAt: presentAt(storage, seenGame!), hotseat: hotseat() });
}
function drawRecap() {
  if (!view) return;
  const name = opponentName();
  recapUI.render(recapOf(recapSeen, recapSeenAt), { replay: playback.model().active, waitingOn: `${name ?? 'your opponent'} is playing` });
}
// The sheet marks New from the visit it is about: the one the seat came back from when it opens on its own, what
// this page has shown so far when the button opens it. The live window keeps two rounds: older is loaded back.
function openRecap(source: HTMLElement | null, seen: number | null, seenAt: string | null) {
  if (!view || recapUI.isOpen()) return;
  // Opened by hand while it waited to open on its own: it is not opened a second time after it closes.
  recapPending = false;
  recapSeen = seen; recapSeenAt = seenAt;
  drawRecap(); recapUI.open(source);
  void loadBack();
}
async function loadBack() {
  if (!Number.isInteger(recapSeen) || (recapFeed.size && Math.min(...recapFeed.keys()) <= recapSeen! + 1)) return;
  const ticket = ++recapLoad;
  const answer = await connection.history() as { ok?: boolean; body?: { feed?: unknown } } | null;
  if (ticket !== recapLoad || !answer?.ok) return;
  gather(answer.body?.feed);
  if (recapUI.isOpen()) drawRecap();
}
function inspectCreature(id: string) {
  inspected = id; renderInspection(); $<HTMLDialogElement>('inspect-dialog').showModal();
}
const upkeepUI = upkeepControls(upkeep, inspectCreature, () => render());
const orderUI = orderControls(orderReveal, () => playback.skip(), id => {
  inspected = id; renderInspection(); $<HTMLDialogElement>('inspect-dialog').showModal();
}, () => render());
let wasTargeting = false;

function status(state: string, detail?: string) {
  $('battle').dataset.connection = state;
  // Losing the connection or the seat fences a pending sound opt-in; an animation's own cancellation does not.
  // A seat that can no longer play: signed out, no longer this page's, or a match voided by an update (ADR 0163).
  const closed = state === 'signin' || state === 'revoked' || state === 'ended';
  if (state === 'stale' || closed) audio.stop();
  if (closed || (state === 'stale' && !view)) $('loading').hidden = false;
  if (closed) services.reset();
  services.setOnline(state === 'live');
  if (state === 'stale') playback.skip();
  const messages: Record<string, string> = { live: 'LIVE', connecting: 'Connecting…',
    stale: 'Connection interrupted · retrying', signin: 'Sign in to continue', revoked: 'Seat access is no longer valid',
    ended: 'This match was ended' };
  text('connection', messages[state] ?? state);
  if (state === 'ended') {
    selected = null;
    text('perspective', 'YOUR TEAM');
    text('load-title', messages.ended);
    // The operator's explanation when they voided it (ADR 0176), the update's own notice otherwise (ADR 0163).
    text('load-detail', detail || 'The game was updated and this match could no longer be played on. It ended without a result and does not count.');
    $<HTMLAnchorElement>('access-link').href = '/';
    text('access-link', 'Lobby');
    $('retry').hidden = true;
  } else if ((state === 'signin' || state === 'revoked') && replayOf(location.search)) {
    // A recording is the operator's to read with the panel's token, or a player's own game read by their account
    // (ADR 0156): signed out is asked to sign in, and anybody else is told whose it is.
    const replay = replayMessage(state, Boolean(operatorToken(storage)));
    text('load-title', replay.title); text('load-detail', replay.detail);
    $<HTMLAnchorElement>('access-link').href = replay.link === 'signin' ? signInPath(location.pathname + location.search) : replay.link;
    text('access-link', replay.label);
    $('retry').hidden = false;
  } else if (state === 'signin' || state === 'revoked') {
    selected = null;
    text('perspective', 'YOUR TEAM');
    text('load-title', messages[state]);
    text('load-detail', state === 'signin' ? 'Sign in with the account that holds this seat.' : 'Return to the lobby to find a current seat.');
    $<HTMLAnchorElement>('access-link').href = state === 'signin' ? signInPath(location.pathname + location.search) : '/';
    text('access-link', state === 'signin' ? 'Sign in' : 'Lobby');
    $('retry').hidden = false;
  } else if (!view) {
    // A recording has no seat to name: it keeps the words it had.
    let words = loadingWords({ seat: selected?.seat ?? null, held: selected ? heldAt(selected.table.id) : [], table: selected?.table ?? null });
    if (replayOf(location.search)) words = { title: 'Opening your board', detail: 'The game is verifying this seat and loading its current board.' };
    else if (practiceOf(location.search)) words = PRACTICE_WORDS;
    // The link lost before the board: the card says so over the seat line, which still holds.
    opening(state === 'stale' ? { title: 'Waiting for the connection', detail: words.detail } : words);
    $('retry').hidden = state !== 'stale';
  }
  combat.setOnline(state === 'live'); planning.setOnline(state === 'live');
}

function inspectionContext() {
  const replay = match.model(), playing = playback.model();
  const historical = replay.active || playing.active;
  const sequence = replay.active ? replay.sequence : playing.sequence;
  const before = replay.active ? replay.stage === 'before' : playing.stage === 'windup';
  return { historical, through: historical ? (sequence ?? -1) - (before ? 1 : 0) : Infinity,
    label: replay.active ? `Round ${replay.round} · ${replay.note}` : playing.active
      ? `Round ${playing.board.round} · ${before ? 'Before' : 'After'} recorded action · event ${sequence}`
      : `Round ${playback.model().board.round ?? '—'} · Current state` };
}
let inspectionSnapshot: { model: ReturnType<typeof creatureInspection>; context: ReturnType<typeof inspectionContext>; action: ReturnType<typeof history.lastAction> } | null = null;
function renderInspection() {
  const one = creatures.find(one => one.id === inspected);
  // A receipt has no exact board. Keep an already open reference explicitly pinned to its last
  // recorded frame; never substitute future stats, or dismiss a reader because playback advanced.
  if (!one && view && playback.model().receipt && inspectionSnapshot && $<HTMLDialogElement>('inspect-dialog').open) {
    const held = inspectionSnapshot;
    inspectionUI.render(held.model, `Pinned reference · ${held.context.label}`, true,
      held.action ? `Round ${held.action.round} · ${held.action.summary}` : '', catalogue);
    return;
  }
  const context = inspectionContext();
  const action = one ? history.lastAction(one.id, context.through) : null;
  const model = creatureInspection(one, creatures, catalogue);
  inspectionSnapshot = model ? { model, context, action } : null;
  inspectionUI.render(model, context.label, context.historical,
    action ? `Round ${action.round} · ${action.summary}` : '', catalogue, one && !context.historical ? growth.fresh(one.id) : []);
}
$('inspect-history').addEventListener('click', () => {
  const action = inspectionSnapshot?.action;
  if (action) historyUI.openEntry(action, $('inspect-history'));
});

// The one word over a figure: what stops it acting first, then whose slot it is.
function tagOf(one: Creature) {
  if (frame.selected?.includes(one.id)) return 'SELECTED';
  if (!one.isAlive) return 'DEFEATED';
  if (one.isStunned) return 'STUNNED';
  return frame.actor === one.id ? 'ACTING' : '';
}

// The dock's heading: the match's end, the creature whose slot it is, or where the round stands.
function headline(board: { turn: { slot: { creature: unknown } } | null; phase: string }) {
  // The game the lobby opened names itself until its board arrives (UX9); with none, the dock names nothing (#984).
  if (!view) return arriving ?? '';
  if (view.over) return 'Match complete';
  if (board.turn) return name(board.turn.slot.creature);
  return phaseLabel(board.phase) || 'Waiting room';
}


function connectionText(replaying: boolean, combatOpened: boolean) {
  if (replaying) return 'RECORDED REPLAY';
  if (view?.over) return 'MATCH COMPLETE';
  if (combatOpened) return 'LIVE · COMBAT';
  return planning.model().opened ? 'LIVE · COMMAND' : 'LIVE';
}

type GrowthRow = { creature: number; mutation: string; stage: number | null; colour: string; spells: string[]; passives: string[]; initiative: number | null };
// A new round gets a short announcement at the top of the field when the shown board reaches it live; a page
// opening on a round, a replay or a seat change is a baseline, never a new round.
let announcedRound: number | null = null, roundToastTimer = 0;
function announceRound(round: number | null, quiet = false, mutation = false) {
  if (round == null) { announcedRound = null; return; }
  // A tutorial done announces no round it will not play (UX8): the lesson ends on its own card.
  if (!quiet && announcedRound !== null && round > announcedRound) {
    const toast = $('round-toast');
    text('round-toast-number', `Round ${round}`);
    // A mutation round says so (F3): in the eyebrow where the toast is drawn, after the number for a screen reader.
    text('round-toast-eyebrow', mutation ? 'MUTATION ROUND' : 'NEW ROUND');
    text('round-toast-said', mutation ? ', mutation round' : '');
    toast.hidden = false; toast.classList.remove('showing'); void toast.offsetWidth; toast.classList.add('showing');
    window.clearTimeout(roundToastTimer);
    roundToastTimer = window.setTimeout(() => { toast.hidden = true; toast.classList.remove('showing'); }, 2600);
  }
  announcedRound = round;
}
let matchShown = '', lastMutationReveal: number | null = null, mutationOpened = '', spellOpened = '', orderShown = false;
// `dockMoved`: a docked choice or the targets' dock changed the field's room, and the field is not resized for it yet.
// The field's size observer reports it a frame later, and a host on a near network can answer a cast sooner (#1295).
let dockShape = '', dockMoved = false;
function fieldOwesResize() {
  const mount = $('phaser-mount');
  if (!ready || !mount.clientWidth || !mount.clientHeight) return false;
  const { width, height } = renderSize(mount);
  return scene.scale.width !== width || scene.scale.height !== height;
}
// What the field marks in blue and numbers, by creature id (the strip's lit creature, or the ties being ordered).
type FieldMark = { badge: string; state: string };
let fieldMarks = new Map<string, FieldMark>();

function render() {
  if (receiving) return;
  const playbackState = playback.model();
  const replay = match.model();
  const board = replay.active ? replay.board! : playbackState.board;
  creatures = board.creatures;
  const action = combat.model();
  const targeting = action.opened && Boolean(action.target);
  const guide = battleGuidance(rendererFailed ? null : view, catalogue, {
    accepted: action.accepted || planning.model().accepted, targeting,
    historical: playbackState.active || replay.active, online: $('battle').dataset.connection === 'live' });
  frame = (replay.active ? board.frame : playbackState.frame) as SceneFrame;
  $('battle').dataset.playback = playbackState.stage;
  $('battle').dataset.reading = String(playbackState.active);
  $('battle').dataset.sequence = String(playbackState.sequence ?? '');
  // An opponent's action is read, never skipped: it offers OK alone (ADR 0139).
  // One result left is read with its own OK, or plays out by itself: Skip all is for two or more.
  $('playback-skip').hidden = !playbackState.active || playbackState.incoming || playbackState.remaining < 2;
  text('playback-skip', `Skip all (${playbackState.remaining})`);
  // Choosing targets settles playback and the host waits for this seat, so the row has nothing to pace there;
  // its height belongs to the estimate and the fixed confirmation. Settings keeps the preference.
  $<HTMLSelectElement>('playback-preference').value = playbackState.mode;
  // Every action asks for its OK; Step asks it of the round receipts too (ADR 0139).
  const nextWasUsable = $('playback-next').getAttribute('aria-disabled') === 'false' && !$('playback-next').hidden;
  $('playback-next').hidden = !playbackState.asks;
  // Not disabled: a focused button that becomes disabled drops focus between two results.
  $('playback-next').setAttribute('aria-disabled', String(!playbackState.canNext));
  // When the OK becomes available and focus has nowhere to be (a command it sat on was just withdrawn), it lands
  // on the OK, so a keyboard reads the result and moves on from the same place.
  const focused = document.activeElement as HTMLElement | null;
  if (playbackState.asks && playbackState.canNext && !nextWasUsable && !document.querySelector('dialog:modal')
    && (!focused || focused === document.body || !focused.getClientRects().length)) $('playback-next').focus({ preventScroll: true });
  text('playback-next', playbackState.remaining > 1 ? 'Next' : 'OK');
  // While results are read the dock is one card: whose action, what it did, and the OK beside it.
  $('playback-pacing').hidden = !view || replay.active || targeting || !playbackState.active;
  const reading = playbackState.reading;
  $('playback-pacing').dataset.kind = reading?.kind ?? '';
  // The count wraps whole: the dot stays with the words before it, the number with its noun (#1392, as #1374).
  const more = playbackState.remaining > 1 ? `\u00a0· ${playbackState.remaining - 1}\u00a0more` : '';
  text('reading-kind', reading ? `${({ incoming: "Opponent's action", own: 'Your cast', summary: 'Round summary' } as Record<string, string>)[reading.kind]}${more}` : '');
  text('reading-title', reading?.title ?? ''); readingDetail(reading);
  $('reading-detail').hidden = !reading?.detail;
  text('reading-what', ', result details');
  $('playback-result').hidden = !playbackState.summary;
  text('result-text', playbackState.summary);
  resultCard(playbackState.result as ResultCard | null);
  announce(playbackState.told, playbackState.stage === 'windup' ? '' : playbackState.summary);
  $('playback-result').setAttribute('aria-label', `Action result: ${playbackState.summary}`);
  text('result-label', playbackState.active ? 'Confirmed result' : 'Last result');
  if (!playbackState.summary) $<HTMLDialogElement>('result-dialog').close();
  if (targeting) frame = { ...frame, stage: 'targeting', actor: String(action.actor),
    targets: action.emptyCast ? [] : action.target.legalTargets.candidates.map(String), selected: action.picked.map(String) };
  // The docked spell and tempo choices leave the field in view, so a reveal stays on it while they are made; targets
  // are chosen on the field itself, and the mutation sheet lights its own crests there, which the reveal leaves to them.
  const sheet = planning.model();
  const showGrowth = visible() && !playbackState.active && !replay.active && !action.target && !(sheet.opened && sheet.latest?.waitingFor !== 'Speed');
  growthUI.render(view, catalogue, showGrowth);
  // The docked spell choice steps aside, its draft kept, for whatever the field has to show first: results being read,
  // a recorded replay, an upkeep receipt still to open, and a turn order being revealed.
  const spellsHeld = playbackState.active || replay.active || upkeep.model().pending || orderUI.isReading() || orderUI.isOpening();
  controls.render(action, catalogue, growth.highlights(action, visible() && !playbackState.active && !replay.active), spellsHeld);
  const shape = `${$('battle').dataset.combat}|${$<HTMLDialogElement>('planning-dialog').open && ['Evolution', 'Speed', 'TieOrder'].includes($('planning-dialog').dataset.kind ?? '')}`;
  // Read where the dock changes, at rest too: a cast's results can start before the field hears that its dock left.
  // A room given back before any resize came owes nothing: the next resize would be forgiven as the dock's otherwise.
  if (shape !== dockShape) { dockShape = shape; dockMoved = fieldOwesResize(); }
  else if (dockMoved && !playbackState.active && !fieldOwesResize()) dockMoved = false;
  planningUI.render(planning.model(), catalogue); atlasUI.refresh(catalogue); matchUI.render(); servicesUI.render(); reactionsUI.render(); historyUI.render(history.model());
  // No command is offered while results are still to be read: the next choice appears once the player has
  // seen what led to it (ADR 0139). Skip all remains the deliberate way out, except past an opponent's action.
  if (playbackState.active) for (const id of ['combat-open', 'planning-open', 'match-open']) $(id).hidden = true;
  const plan = planning.model();
  const mutation = mutationScene(plan, catalogue, planningUI.recipient(), visible() && !replay.active && !playbackState.active && !action.opened, frame, playback.purchases());
  frame = mutation.frame;
  // The tempo sheet says on the field which creature it is about: the one in hand ringed in gold, the others dimmed,
  // and each creature still to draft tagged with the tempo drafted for it.
  const tempoSheet = plan.opened && plan.latest?.waitingFor === 'Speed' && plan.tempo ? plan.tempo : null;
  const tempoFocus = tempoSheet?.focus != null ? String(tempoSheet.focus) : null;
  if (tempoFocus) frame = { ...frame, mutationFocus: tempoFocus };
  const tempoDrafts = new Map<string, string>((tempoSheet?.drafts ?? []).map(([id, speed]: [number, string]) => [String(id), speed]));
  const tempoTag = (id: string) => {
    if (!tempoSheet?.creatures.map(String).includes(id)) return null;
    const drafted = tempoDrafts.get(id);
    if (drafted) return `${drafted === 'Quick' ? '⚡' : '✦'} ${tempoLabel(drafted).toUpperCase()}`;
    return id === tempoFocus ? 'CHOOSING TEMPO' : 'TEMPO ?';
  };
  // The field says in blue what the strip or the tie sheet is about: the creature the strip lit, or the seat's tied
  // creatures with the place each takes while it orders them, the opponent's places in those ties muted beside them.
  const tieSheet = plan.opened && plan.latest?.waitingFor === 'TieOrder' && !playbackState.active && !replay.active
    ? tieMarks(plan.latest, plan.tapped) as Map<string, FieldMark> : null;
  const stripFocus = orderUI.focused();
  fieldMarks = tieSheet ?? new Map(stripFocus ? [[stripFocus, { badge: '', state: 'focus' }]] : []);
  const focusIds = [...fieldMarks].filter(([, mark]) => mark.state !== 'opponent').map(([id]) => id);
  if (focusIds.length && !targeting) frame = { ...frame, focus: focusIds };
  const tieTag = (id: string) => {
    const mark = tieSheet?.get(id);
    if (!mark) return null;
    return mark.state === 'pending' ? 'TAP TO PLACE' : `PLACE ${mark.badge}`;
  };
  // A sheet docked under a phone's field shortens it: the captions go compact so the art stays in view.
  $('battle').dataset.docked = String($<HTMLDialogElement>('combat-dialog').open || ($<HTMLDialogElement>('planning-dialog').open && ['Evolution', 'Speed', 'TieOrder'].includes($('planning-dialog').dataset.kind ?? '')));
  $('battle').classList.toggle('mutation-entry', mutation.available && !plan.opened);
  $('actor-layer').setAttribute('aria-label', targeting ? 'Select targets' : mutation.available ? 'Choose a creature to mutate' : 'Inspect creatures');
  if ($('battle').dataset.connection === 'live') text('connection', playbackState.active ? 'READING RESULTS' : connectionText(replay.active, action.opened));
  const ids = new Set(creatures.map(one => one.id));
  for (const [id, node] of nodes) if (!ids.has(id)) { node.remove(); nodes.delete(id); }
  for (const one of creatures) {
    let node = nodes.get(one.id);
    if (!node) {
      node = creatureButton(one.id);
      if (shownArt.has(one.id)) { node.dataset.artworkShown = shownArt.get(one.id)!; shownArt.delete(one.id); }
      node.addEventListener('click', event => {
        if (controls.target(one.id)) return;
        // While the seat orders its ties, a tied creature of its own is placed by tapping it on the field too.
        if (['pending', 'placed'].includes(fieldMarks.get(one.id)?.state ?? '')) { planning.order(Number(one.id)); return; }
        if ((event.currentTarget as HTMLElement).dataset.mutationRecipient === 'true') planningUI.openCreature(Number(one.id));
        else inspectCreature(one.id);
      });
      $('actor-layer').append(node); nodes.set(one.id, node);
    }
    const offered = mutation.eligible.has(one.id);
    node.dataset.mutationRecipient = String(offered);
    node.dataset.mutationFocus = String(mutation.recipient === one.id);
    node.dataset.sheetFocus = String(tempoFocus === one.id);
    if (tempoDrafts.has(one.id)) node.dataset.tempo = tempoDrafts.get(one.id)!; else delete node.dataset.tempo;
    const mark = fieldMarks.get(one.id);
    if (mark) node.dataset.focus = mark.state; else delete node.dataset.focus;
    let badge = node.querySelector<HTMLElement>('.focus-badge');
    if (mark?.badge && !badge) { badge = document.createElement('span'); badge.className = 'focus-badge'; badge.setAttribute('aria-hidden', 'true'); node.append(badge); }
    if (badge) { badge.hidden = !mark?.badge; badge.textContent = mark?.badge ?? ''; }
    if (mutation.recipient === one.id && mutation.previewForm) node.dataset.previewForm = mutation.previewForm;
    else delete node.dataset.previewForm;
    if (mutation.picked.has(one.id)) node.dataset.picked = mutation.picked.get(one.id)!.tier; else delete node.dataset.picked;
    node.dataset.form = one.form;
    // The illustration and capstone effects the creature's purchases resolve to (ADR 0151); the scene says which
    // image it actually draws in data-artwork-shown, the audited sprite until the illustration has loaded.
    node.dataset.artwork = one.evolution?.artworkId ?? '';
    node.dataset.capstones = (one.evolution?.capstoneEffectIds ?? []).join(' ');
    node.className = `creature ${one.enemy ? 'enemy' : 'ally'}${one.isAlive ? '' : ' is-defeated'}`;
    const targetState = battleTargetState(action, one.id);
    const targetable = Boolean(targetState?.selectable);
    if (targetState) node.dataset.targetState = targetState.state; else delete node.dataset.targetState;
    if (targetable) node.classList.add('is-targetable');
    node.disabled = !ready || (targeting && (!targetable || !action.canEdit));
    if (targeting) node.setAttribute('aria-pressed', String(frame.selected?.includes(one.id) === true));
    else node.removeAttribute('aria-pressed');
    const targetTag = battleTargetTag(targetState, one);
    const condition = mutation.tag(one.id) ?? tempoTag(one.id) ?? tieTag(one.id) ?? targetTag?.tag ?? tagOf(one);
    // A caption that changes form is drawn afresh in this render: its bar and numbers arrive in their new places
    // instead of moving there, as the field takes its room at once (#1112).
    const form = $('battle').dataset.docked ?? 'false';
    if (node.dataset.captionForm && node.dataset.captionForm !== form) renewCaption(node);
    node.dataset.captionForm = form;
    node.querySelector('.creature-name')!.textContent = one.label;
    node.querySelector('.creature-tag')!.textContent = condition;
    statChips(node.querySelector<HTMLElement>('.creature-stats')!, one.health, one.maxHealth, one.energy);
    // Initiative, defense when it is above zero, and one icon per kind of condition, on every screen: the numbers
    // and the engine's words stay in each badge's title, in the spoken label and in the inspection.
    // Initiative is the cue set's mark and the number: the word INIT did not fit beside health at 11 px (UX11).
    const init = node.querySelector<HTMLElement>('.creature-init')!, initiative = String(one.currentInitiative ?? '—');
    init.title = one.currentInitiative == null ? 'No initiative yet' : `${initiative} initiative`;
    if (init.dataset.value !== initiative) { init.dataset.value = initiative; init.replaceChildren(iconElement('initiative-gain'), document.createTextNode(initiative)); }
    const defense = node.querySelector<HTMLElement>('.creature-defense')!;
    const defended = Number.isFinite(one.totalDefense) && one.totalDefense > 0;
    defense.hidden = !defended; defense.title = defended ? `${one.totalDefense} defense` : '';
    if (defended && defense.dataset.value !== String(one.totalDefense)) {
      defense.dataset.value = String(one.totalDefense); defense.replaceChildren(iconElement('defense-gain'), document.createTextNode(String(one.totalDefense)));
    }
    const cues = node.querySelector<HTMLElement>('.creature-conditions')!;
    const icons = conditionIcons(one, catalogue?.effects ?? []);
    const iconKey = JSON.stringify(icons);
    if (cues.dataset.icons !== iconKey) {
      cues.dataset.icons = iconKey;
      cues.replaceChildren(...icons.map(icon => { const cue = document.createElement('span'); cue.className = 'cue'; cue.title = icon.title; cue.dataset.cue = icon.key; cue.append(iconElement(icon.key)); return cue; }));
    }
    cues.hidden = icons.length === 0;
    // The status tag stands above the whole caption, however many badge rows a narrow figure wraps it into.
    node.style.setProperty('--caption-height', `${node.querySelector<HTMLElement>('.caption')!.offsetHeight}px`);
    (node.querySelector('.health-fill') as HTMLElement).style.width = `${one.maxHealth > 0 ? Math.max(0, Math.min(100, 100 * one.health / one.maxHealth)) : 0}%`;
    speakCreature(node, creatureSpoken(one, { cues: creatureCues(one), tag: mutation.spoken(one.id) ?? targetTag?.spoken ?? condition, offered, targeting }));
  }
  text('round-number', board.round == null ? '—' : String(board.round).padStart(2, '0'));
  // When the mutation rounds come is the live board's to say (table/battle-growth.js): a recorded replay names none.
  const schedule = mutationSchedule(replay.active ? null : view, catalogue);
  announceRound(view && !replay.active ? board.round : null, holdsTheNextRound(view), schedule.now && schedule.round === board.round);
  // Before both players are seated there is no phase yet: the header says the table is waiting.
  // A phase while a player decides or watches a cast; at a round's start or end, the moment's word alone: what it
  // gave or ended is the receipt's and the reading card's to say.
  roundWord(roundBar({ waiting: Boolean(view?.waiting && !view.over), phase: board.phase, soon: schedule.soon && schedule.round === board.round }));
  text('ally-label', view ? 'YOUR TEAM' : ''); text('enemy-label', view ? opponentLabel() : '');
  const order = battleOrder(view?.waiting && !view.over ? null : board, catalogue);
  orderUI.render(order, Boolean(view) && !view?.waiting && !rendererFailed, false, view?.waiting && !view.over ? null : board);
  const orderReading = orderUI.isReading() && !replay.active;
  $('battle').dataset.orderReading = String(orderReading);
  $('order-continue').hidden = !orderReading;
  if (orderReading) {
    $('playback-pacing').hidden = false; $('playback-pacing').dataset.kind = 'order';
    $('playback-next').hidden = true; $('playback-skip').hidden = true;
    text('reading-kind', 'Turn order'); text('reading-title', `Round ${order.round ?? '—'}`);
    // The tie first (#1305): the counts after it are on the field and in the order row too, so they may clamp at 320 px.
    readingDetail({ detail: [order.randomTie ? 'Tie settled at random' : '', ...order.summary].filter(Boolean).join(' · ') });
    $('reading-detail').hidden = false; text('reading-what', ', turn order details');
    if (!orderShown && !document.querySelector('dialog:modal')) $('order-continue').focus({ preventScroll: true });
  }
  orderShown = orderReading;
  // Nothing asked of this seat while the other side plays or chooses: the dock says so, whom for and on what,
  // in the reading card's place, rather than a line of status text.
  const other = selected?.table.seats?.find(one => one.seat !== selected?.seat);
  // A tutorial that is done waits on nobody: its end card says what is left, Play again or Leave.
  const awaiting = view && visible() && !playbackState.active && !orderReading && !replay.active && !targeting && !action.opened && !planning.model().opened && !rendererFailed
    && !tutorialOf(view)?.done
    ? waitingOn(view, { accepted: action.accepted || planning.model().accepted, opponent: other && other.kind !== 'open' && other.name !== 'Player' ? other.name : null, bot: other?.kind === 'bot' })
    : null;
  $('battle').dataset.awaiting = awaiting?.kind ?? '';
  offerMoment = battleMoment({ awaiting, lesson: tutorialOf(view), other });
  if (offerMoment) pushOffer?.consider();
  else pushOffer?.withdraw();
  $('reading-dots').hidden = !awaiting;
  $('waiting-last').hidden = !awaiting || !playbackState.summary;
  if (awaiting) {
    $('playback-pacing').hidden = false; $('playback-pacing').dataset.kind = 'waiting';
    $('playback-next').hidden = true; $('playback-skip').hidden = true;
    text('reading-kind', awaiting.eyebrow); text('reading-title', awaiting.title);
    readingDetail({ detail: awaiting.detail }); $('reading-detail').hidden = false;
    text('reading-what', '');
  }
  // With nothing to name yet, the heading keeps its unseen word (#984): a heading is never empty for a screen reader.
  let heading: string;
  if (playbackState.receipt) heading = playbackState.receipt.category;
  else if (playbackState.active) heading = name(frame.actor);
  else heading = headline(board);
  if (heading) text('actor-name', heading);
  else if ($('actor-name').textContent !== 'Match') $('actor-name').replaceChildren(Object.assign(document.createElement('span'), { className: 'unseen', textContent: 'Match' }));
  const phase = view ? stepLabel(board.subPhase) || 'Waiting for players' : '';
  text('actor-meta', playbackState.active ? playbackState.label : phase);
  let instruction = '';
  if (view && playbackState.active) instruction = playbackState.asks ? 'Read the result, then choose OK. Your next choice follows.' : 'Results are playing. Your next choice follows; Skip all shows the current board.';
  else if (view) instruction = lessonOverText(view) ?? mutation.prompt ?? guide.objective;
  else if (arriving) instruction = 'Opening the game…';
  text('instruction', instruction);
  $('instruction').hidden = Boolean(action.error || planning.model().error || replay.error);
  if (view && ready && !rendererFailed) { $('loading').hidden = true; boardStood = true; }
  // What this seat has been shown so far, kept for the next time the page opens on it.
  // A turn order not yet read holds the mark below it, so a seat that leaves before Continue is shown it on return.
  const unreadOrder = orderReveal.model().unread;
  const watermark = playbackState.watermark === null ? null : Number.isInteger(unreadOrder) ? Math.min(playbackState.watermark, unreadOrder - 1) : playbackState.watermark;
  if (seenGame && view && !replay.active && watermark !== null && watermark !== seenKept) {
    seenKept = watermark; saveSeen(storage, seenGame, seenKept); seenSender?.shown(seenKept);
  }
  if (!view) inspected = null;
  renderInspection();
  $('battle').dataset.rate = String(playbackState.rate);

  if (targeting && !wasTargeting) (document.querySelector<HTMLButtonElement>('.is-targetable:not(:disabled)') ?? $<HTMLButtonElement>('combat-confirm')).focus({ preventScroll: true });
  wasTargeting = targeting;
  const canAuto = () => ready && !rendererFailed && !document.hidden && !recapPending && $('battle').dataset.connection === 'live' &&
    !playbackState.active && !replay.active && !action.target && !action.sending &&
    !planning.model().opened && !planning.model().sending && !document.querySelector('dialog[open]') && !orderUI.isOpening() && !orderUI.isReading();
  // A tutorial done keeps its end card in front (#771): the next round's upkeep counts as read, and put away if it
  // opened before the host said the lesson was done; its turn order does not open by itself.
  const roundHeld = holdsTheNextRound(view);
  if (roundHeld && upkeep.model().pending) upkeep.presented();
  // Closed at once, so this render shows no upkeep marker either; its close event comes as a task, after this render.
  if (roundHeld && $<HTMLDialogElement>('upkeep-dialog').open) $<HTMLDialogElement>('upkeep-dialog').close();
  upkeepUI.render(canAuto() && !roundHeld, schedule);
  const liveMarkers = upkeepUI.markers(board.round);
  // The start's receipt is read over the board that already asks for the round's first choice: the bar says the start.
  if (liveMarkers) roundWord(roundBar({ phase: 'StartOfRound' }));
  const markers = replay.active ? undefined : playbackState.paced?.markers ?? liveMarkers;
  // Every effect on a creature is a chip above it: a spell's outcomes at impact, an upkeep tick, a condition
  // ending. Only a turnover with no recorded board to stand on keeps its plaques in the scene, by name.
  const impact = Boolean(playbackState.cue) && (playbackState.stage === 'impact' || playbackState.stage === 'resolved');
  // A caster's critical as its action lands (ADR 0208): the word `Crit!` beside it, never a die. A cast that could
  // crit and did not shows nothing, and a tie's draw is said in the order's words alone.
  const critCaster = wordCaster(playbackState.cue, frame, impact);
  type OrderRow = { id: string; position: number; tempo: string; speed: string; tie: string };
  const orderRows = new Map<string, OrderRow>(orderUI.isReading() && !replay.active ? (order.rows as OrderRow[]).map(row => [row.id, row]) : []);
  for (const one of creatures) {
    const node = nodes.get(one.id); if (!node) continue;
    const place = orderRows.get(one.id);
    const chips: EffectChip[] = place ? [{ kind: 'order', value: String(place.position), label: place.tempo, tempo: place.speed, text: `Turn ${place.position} · ${place.tempo}${place.tie ? ` · ${place.tie}` : ''}` }] : impact
      // While that word says the critical, the chip over the target says the number alone (#1309).
      ? fieldChips(playbackState.cue, one.id, critCaster !== null) as EffectChip[]
      : (markers ?? []).filter((marker: { id: string }) => marker.id === one.id).flatMap((marker: { lines: { chip?: EffectChip; text: string }[] }) => marker.lines.map(line => line.chip ?? { kind: 'other', value: line.text, text: line.text }));
    effectChips(node, chips);
  }
  keepPlaquesInside();
  if (markers && board.round != null && !board.creatures.length) frame = { ...frame, upkeep: { markers, recorded: true, round: board.round } };
  // The reveal's crests stand on the battlefield while its receipt is up, on the live board only.
  const unlocks = showGrowth ? growth.receipt() : null;
  $('battle').dataset.reveal = unlocks ? unlocks.rows.map((row: GrowthRow) => row.creature).join(' ') : '';
  // The receipt floats over the top of the field: crests start below it rather than behind it.
  // The receipt as it settles, with its arrival rise taken out (crestInset, #1091).
  const receiptNode = $('growth-receipt'), receiptBox = receiptNode.getBoundingClientRect(), stageBox = document.querySelector('#phaser-mount canvas')?.getBoundingClientRect();
  const inset = unlocks ? crestInset(receiptBox, stageBox, getComputedStyle(receiptNode).translate) : 0;
  if (unlocks) frame = { ...frame, reveal: { round: unlocks.round, inset, markers: unlocks.rows.map((row: GrowthRow) => ({
    id: String(row.creature), mutation: row.mutation, stage: row.stage, colour: row.colour })) } };
  const crit = critCaster === null ? null : { id: critCaster, key: `crit:${playbackState.sequence}` };
  // Each creature's lasting conditions as its badges name them, which the scene draws on its figure (battle-auras.js).
  frame = { ...frame, crit, creatures: frame.creatures.map(one => ({ ...one,
    statuses: conditionIcons(one as Parameters<typeof conditionIcons>[0], catalogue?.effects ?? []).map(icon => icon.key) })) };
  scene.present(frame, reduced(), playbackState.rate, replay.active);
  const reveal = growth.receipt();
  if (!reveal) lastMutationReveal = null;
  else if (lastMutationReveal !== reveal.sequence && reveal.round === board.round && visible() && !replay.active && !playbackState.active && !plan.opened) {
    lastMutationReveal = reveal.sequence;
    if (!reduced()) scene.revealMutations(reveal.rows.map((row: {creature: number}) => String(row.creature)));
  }
  giveReceiptFocus();
  orderUI.render(order, Boolean(view) && !view?.waiting && !rendererFailed, canAuto() && !roundHeld && !upkeep.model().pending, view?.waiting && !view.over ? null : board);
  // A tutorial's coach (ADR 0187): the step of the question asked, and its concept cards before the question's sheet.
  tutorialUI.render(rendererFailed ? null : view, { held: playbackState.active || replay.active, canAuto: canAuto() && !upkeep.model().pending && !orderReveal.model().pending });
  helpUI.render(guide, canAuto() && !upkeep.model().pending && !orderReveal.model().pending);
  // The recap waits for the field to be free, then opens on its own once, before any question's sheet.
  $<HTMLButtonElement>('recap-open').disabled = !view || view.over || Boolean(view.waiting) || Boolean((view as { replay?: unknown }).replay) || rendererFailed || Boolean(tutorialOf(view));
  if (recapPending && view && ready && !rendererFailed && !document.hidden && !document.querySelector('dialog[open]')) {
    recapPending = false; openRecap(null, recapBack, view.seen?.at ?? null);
  }
  // The mutation phase opens its tree by itself once the board is unobstructed: after the upkeep receipt, the
  // turn order and a first-use tip, never in the waiting room or over another dialog or playback. Once per asking: a player who
  // closes it reopens it from the battlefield or the dock (ADR 0138).
  const asked = planning.model();
  if (asked.opened) mutationOpened = asked.question;
  // The team's tempos open the same way, docked as well (ADR 0150).
  // The tempos wait for a fresh mutation reveal to be read first (See, then closed, or Continue): the field shows who
  // mutated into what, which the docked sheet would crowd. The dock's Team tempos opens them at any time.
  else if (asked.available && ['Evolution', 'Speed'].includes(asked.latest?.waitingFor) && !asked.latest.waiting && mutationOpened !== asked.question
    && (asked.latest.waitingFor !== 'Speed' || !revealUnread()) && canAuto() && !upkeep.model().pending && !orderReveal.model().pending && !helpUI.pending() && !tutorialUI.pending()) { mutationOpened = asked.question; planning.open(); }
  // The player's spell choice opens by itself in the same way, docked beside the field (ADR 0149): once per asking,
  // after whatever the board still had to show. Closing it leaves Choose spell in the dock.
  const fight = combat.model();
  if (fight.opened) spellOpened = fight.question;
  // A refusal the host gave is read first, in the dock: opening the choice would clear it.
  else if (fight.available && !fight.error && ['Action', 'Intent', 'Target'].includes(fight.waitingFor) && spellOpened !== fight.question
    && canAuto() && !upkeep.model().pending && !orderReveal.model().pending && !helpUI.pending() && !tutorialUI.pending()) { spellOpened = fight.question; combat.open(); }
  // The match's end is one moment: once its last result is read, the result opens by itself, once per seat.
  const seatKey = selected ? `${selected.table.id}:${selected.seat}` : '';
  if (view?.over && seatKey && matchShown !== seatKey && !replay.active && !match.model().active && canAuto()) { matchShown = seatKey; matchUI.open(); }
  // An opponent's action that arrived under a dialog waited, unplayed; once the field is in view it plays.
  if (playbackState.active && playbackState.sequence === null && visible() && !combat.model().target && !planning.model().opened && !match.model().active)
    queueMicrotask(() => playback.resume());
}

// Health and energy as chips beside the badges, a heart and a bolt before each number. The units and the
// separator stay in the text, unseen, so the caption still reads "20/20 HP · 5 EN" to a screen reader.
function statChips(stats: HTMLElement, health: number, maxHealth: number, energy: number) {
  const key = `${health}/${maxHealth}/${energy}`;
  if (stats.dataset.value === key) return;
  // Health that changes is the kit's number that changes: a blow on the frame that carries it (the playback's
  // impact), and a heal or a board read again alike.
  const struck = stats.dataset.health !== undefined && stats.dataset.health !== String(health);
  stats.dataset.value = key; stats.dataset.health = String(health);
  const unseen = (value: string) => { const span = document.createElement('span'); span.className = 'unseen'; span.textContent = value; return span; };
  const chip = (kind: string, icon: string, value: string, unit: string) => {
    const span = document.createElement('span'); span.className = `stat stat-${kind}`;
    span.append(iconElement(icon), document.createTextNode(value), unseen(unit)); return span;
  };
  const healthChip = chip('health', 'health-gain', `${health}/${maxHealth}`, ' HP');
  if (struck) {
    healthChip.classList.add('motion-number', 'motion-changed');
    // Once: a caption shown again (a sheet closed) would otherwise play the change a second time.
    healthChip.addEventListener('animationend', () => healthChip.classList.remove('motion-changed'), { once: true });
  }
  stats.replaceChildren(healthChip, unseen(' · '), chip('energy', 'energy-gain', String(energy), ' EN'));
}

// An action's outcomes read as chips beside the creature each landed on; its words stay for screen readers.
// The last result sheet draws the result as the journal draws a cast (result-card.ts), redrawn only when it changes.
function resultCard(card: ResultCard | null) {
  const holder = $('result-card'), key = JSON.stringify(card);
  if (holder.dataset.key === key) return;
  holder.dataset.key = key;
  holder.replaceChildren(...(card ? [resultCardElement(card, catalogue?.effects ?? [])] : []));
}

function readingDetail(reading: { detail: string; groups?: { target: string; chips: EffectChip[] }[] } | null) {
  const detail = $('reading-detail'), key = JSON.stringify(reading ? [reading.detail, reading.groups] : null);
  if (detail.dataset.key === key) return;
  detail.dataset.key = key;
  // A sentence is a line clamped inside the detail, whose display stays that of a team-wide result (battle.css, #1364).
  if (!reading?.groups?.length) {
    const line = document.createElement('span'); line.className = 'reading-line'; line.textContent = reading?.detail ?? '';
    detail.replaceChildren(...(reading?.detail ? [line] : []));
    return;
  }
  const unseen = document.createElement('span'); unseen.className = 'unseen'; unseen.textContent = reading.detail;
  detail.replaceChildren(unseen, ...reading.groups.map(group => {
    const row = document.createElement('span'); row.className = 'reading-group'; row.setAttribute('aria-hidden', 'true');
    const target = document.createElement('span'); target.className = 'reading-target'; target.textContent = group.target;
    row.append(...group.chips.map(chip => chipElement(chip, catalogue?.effects ?? [])), target);
    return row;
  }));
}

function effectChips(node: HTMLElement, chips: EffectChip[]) {
  // Just over the creature's head as the scene reads it from the picture (`--head`): never over its body, which the caption shares.
  let holder = node.querySelector<HTMLElement>('.creature-effect');
  if (!holder) { holder = document.createElement('span'); holder.className = 'creature-effect'; holder.setAttribute('aria-hidden', 'true'); node.prepend(holder); }
  const key = JSON.stringify(chips);
  holder.hidden = chips.length === 0;
  if (holder.dataset.chips === key) return;
  holder.dataset.chips = key;
  holder.replaceChildren(...chips.map(chip => chipElement(chip, catalogue?.effects ?? [])));
}

// What a creature's caption draws, part by part: its name, its badges, its health, its stats, each the box of its words
// or marks. A name or a row of badges is a block as wide as the creature's column, its words centred in it, and one box
// around the whole caption would claim its empty corners; what only a reader hears (`.unseen`) draws nothing. A name cut
// to its room (any part that hides its overflow) draws only inside its own box: its words' range spans the whole text (#1435).
function captionParts(node: HTMLElement) {
  // A health track draws its bar, not words: its own box.
  return [...node.querySelectorAll<HTMLElement>('.caption > :not(.unseen)')].map(part => part.matches('.health-track') ? part.getBoundingClientRect() : drawnWords(part))
    .filter(box => box.right > box.left && box.bottom > box.top).map(box => ({ left: box.left, top: box.top, right: box.right, bottom: box.bottom }));
}
function drawnWords(part: HTMLElement) {
  const range = document.createRange(); range.selectNodeContents(part);
  return drawnPart(range.getBoundingClientRect(), part.getBoundingClientRect(), getComputedStyle(part).overflowX !== 'visible');
}

// A plaque over a creature at the field's edge (a round's end at 320 px, #1313) is shifted sideways, the least that keeps
// its words whole inside the field (docs/art/storyboards/movement.md, "A turnover's plaques"). On a short stage a plaque
// over the front row would lie on the row above's captions: it comes down onto its own creature's head, clear of them
// (#1366). Read from the chips' own places, which no shift or entering animation moves, after the chips change and after
// the scene places creatures.
function keepPlaquesInside() {
  const field = document.querySelector('#phaser-mount canvas')?.getBoundingClientRect();
  const creatures = [...document.querySelectorAll<HTMLElement>('#actor-layer .creature')];
  // An order's places are measured with their words first; a row that still does not fit, moved apart, shows each
  // place's disc alone and is measured again (#1416, the owner's choice): in a wide font six places do not fit in 568 px.
  const layer = $('actor-layer');
  const ordered = creatures.some(node => node.querySelector(':scope > .creature-effect:not([hidden]) > .effect-chip[data-kind="order"]'));
  // On a short field the places are discs from the first: the back row's stands beside its head, its figure seen (#1430).
  const short = creatures.some(node => node.dataset.field === 'short');
  if (ordered && short) layer.dataset.places = 'disc'; else delete layer.dataset.places;
  let laid = layPlaques(field, creatures);
  if (ordered && !short && laid.touching) { layer.dataset.places = 'disc'; laid = layPlaques(field, creatures); }
  for (const one of laid.shifts) writePlaque(one);
  keepTagsInside(field, creatures);
}

// Writes where a plaque goes, in whole pixels. Moved apart, it rounds away from its neighbour, so two halves rounded
// towards each other keep the margin; the rest of its shift was rounded before the move apart (layPlaques), so a plaque
// that does not move keeps its margin too. Down up to the next pixel, up (off its own name, #1410) to the one before:
// either way the whole margin is kept.
function writePlaque({ holder, shift, apart, clear }: { holder: HTMLElement | null; shift: number; apart: number; clear: number }) {
  if (!holder) return;
  let across = shift;
  if (apart > 0) across = Math.ceil(shift); else if (apart < 0) across = Math.floor(shift);
  if (across) holder.style.setProperty('--inside', `${across}px`); else holder.style.removeProperty('--inside');
  const down = clear > 0 ? Math.ceil(clear) : Math.floor(clear);
  if (down) holder.style.setProperty('--clear', `${down}px`); else holder.style.removeProperty('--clear');
}

// Where each plaque goes, read before any is written, so the page lays out once, not once a creature: inside the field,
// off the other captions, then apart from the other plaques; and whether two still lie on each other.
function layPlaques(field: DOMRect | undefined, creatures: HTMLElement[]) {
  const captions = new Map(creatures.map(node => [node, captionParts(node)]));
  const shifts = creatures.map(node => {
    const holder = node.querySelector<HTMLElement>(':scope > .creature-effect');
    const chips = holder ? [...holder.children] as HTMLElement[] : [];
    if (!holder || holder.hidden || !chips.length || !field?.width) return { holder, shift: 0, apart: 0, clear: 0, plaque: null };
    const box = holder.getBoundingClientRect();
    const shifted = Number.parseFloat(holder.style.getPropertyValue('--inside')) || 0;
    const lowered = Number.parseFloat(holder.style.getPropertyValue('--clear')) || 0;
    const left = box.left - shifted + Math.min(...chips.map(chip => chip.offsetLeft));
    const right = box.left - shifted + Math.max(...chips.map(chip => chip.offsetLeft + chip.offsetWidth));
    const top = box.top - lowered + Math.min(...chips.map(chip => chip.offsetTop));
    const bottom = box.top - lowered + Math.max(...chips.map(chip => chip.offsetTop + chip.offsetHeight));
    // Offsets are whole pixels: a pixel each side covers their rounding, across and down (#1366: a plaque 1.2 px off a
    // name where 2 were asked, one run in four).
    const others = creatures.filter(other => other !== node).flatMap(other => captions.get(other) ?? []);
    const mine = captions.get(node) ?? [];
    const own = mine.length ? Math.min(...mine.map(part => part.top)) : Number.POSITIVE_INFINITY;
    // A back row's order place on a short field stands beside its head, clear of the other figures and their places
    // (#1430); then, as every plaque, off every caption, a stats row that spills past its button included.
    if (node.dataset.beside === 'head' && $('actor-layer').dataset.places === 'disc' && chips.length === 1 && chips[0].dataset.kind === 'order') {
      const figure = node.getBoundingClientRect(), head = figure.top + (Number.parseFloat(node.style.getPropertyValue('--head')) || 0);
      const facing = (figure.left + figure.right) / 2 < (field.left + field.right) / 2 ? 1 : -1;
      const near = creatures.filter(other => other !== node).flatMap(other => [other.getBoundingClientRect(), ...plaqueBoxes(other)]);
      const { dx, dy } = besideHead({ left, top, right, bottom }, { left: figure.left, right: figure.right, head }, facing, near, field, { captions: others, own });
      // Laid out with the others from where it stands: its anchor is its own place, so the move apart keeps it beside the head.
      const across = Math.round(dx);
      const plaque = { left: left + across - 1, right: right + across + 1, top: top + dy - 1, bottom: bottom + dy + 1, anchor: (left + right) / 2 + across };
      return { holder, shift: across, apart: 0, clear: dy, plaque };
    }
    const shift = insideShift(left - 1, right + 1, field.left, field.right);
    const { dx, dy } = plaqueClearance({ left: left + shift - 1, right: right + shift + 1, top: top - 1, bottom: bottom + 1 }, others, own, field);
    // Whole pixels before the move apart: the plaques part from the places they will be drawn at.
    const across = Math.round(shift + dx);
    const plaque = { left: left + across - 1, right: right + across + 1, top: top + dy - 1, bottom: bottom + dy + 1, anchor: (left + right) / 2 };
    return { holder, shift: across, apart: 0, clear: dy, plaque };
  });
  // Then the plaques of the field are laid out together: wider than a column (an order's place on a short field, #1416),
  // two would lie on each other, and they part sideways. Each box already carries a pixel of rounding on each side: no
  // margin more, and the chips stand 2 px apart.
  const placed = shifts.filter(one => one.plaque);
  const plaques = placed.map(one => one.plaque!);
  const apart = field?.width ? plaquesApart(plaques, field, 0) : [];
  placed.forEach((one, at) => { one.apart = apart[at] ?? 0; one.shift += one.apart; });
  // Only a pair with an order's place in it narrows the places: no other plaque has a shorter form.
  const order = placed.map(one => Boolean(one.holder?.querySelector(':scope > .effect-chip[data-kind="order"]')));
  return { shifts, touching: plaquesTouching(plaques, apart, 0).some(([i, j]) => order[i] || order[j]) };
}

// The chips over another creature where they stand before their own moves: what a back row's disc beside its head clears.
function plaqueBoxes(node: HTMLElement) {
  const holder = node.querySelector<HTMLElement>(':scope > .creature-effect');
  if (!holder || holder.hidden) return [];
  // Layout offsets, as `keepPlaquesInside` reads its own: an entering chip is scaled and would measure smaller.
  const box = holder.getBoundingClientRect();
  const left = box.left - (Number.parseFloat(holder.style.getPropertyValue('--inside')) || 0), top = box.top - (Number.parseFloat(holder.style.getPropertyValue('--clear')) || 0);
  return ([...holder.children] as HTMLElement[]).map(chip => ({ left: left + chip.offsetLeft, top: top + chip.offsetTop,
    right: left + chip.offsetLeft + chip.offsetWidth, bottom: top + chip.offsetTop + chip.offsetHeight }));
}

// A docked tag is centred on its figure on one line (#1390); a figure near the field's edge would carry it across, so
// the tag moves inside by what it would cross (`--tag-inside`, read by battle.css). Where battle.css does not centre
// it (undocked, choosing targets, a window too wide or tall for the rule), it is placed another way and the offset
// is dropped: a value no rule draws would be subtracted from a box it never moved.
function keepTagsInside(field: DOMRect | undefined, creatures: HTMLElement[]) {
  const docked = $('battle').dataset.docked === 'true' && $('battle').dataset.combat !== 'targets';
  const tags = creatures.map(node => node.querySelector<HTMLElement>(':scope > .creature-tag')).filter((tag): tag is HTMLElement => tag !== null);
  const shifts = tags.map(tag => {
    if (!docked || !field?.width || !tag.textContent || !tag.offsetWidth || getComputedStyle(tag).translate === 'none') return 0;
    const box = tag.getBoundingClientRect(), shifted = Number.parseFloat(tag.style.getPropertyValue('--tag-inside')) || 0;
    return insideShift(box.left - shifted, box.right - shifted, field.left, field.right);
  });
  tags.forEach((tag, at) => {
    if (shifts[at]) tag.style.setProperty('--tag-inside', `${Math.round(shifts[at])}px`); else tag.style.removeProperty('--tag-inside');
  });
}

// Who the player is up against: the other seat as the table names it, its place on the ladder and whether it is a
// friend. Read when a seat is chosen, again when the opponent takes an open seat, and whenever its card opens.
type Ladder = Parameters<typeof opponentCard>[1];
type FriendLists = Parameters<typeof opponentCard>[2];
let opponent: { seat: ReturnType<typeof opponentOf>; ladder: Ladder; friends: FriendLists } = { seat: null, ladder: null, friends: null };
async function readJson(path: string) {
  try { const response = await request(path); return response.ok ? await response.json() : null; } catch { return null; }
}
// Loads overlap (the card opening while the match begins), so the seats a refresh reads are kept on the choice as
// soon as they arrive, each load draws from the choice as it stands when it ends, and only the latest load draws.
let opponentLoad = 0;
async function loadOpponent(refreshSeats = false) {
  const choice = selected, load = ++opponentLoad;
  if (!choice) return;
  if (refreshSeats) {
    try {
      const response = await request('/api/lobby/resume', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tokens: [choice.token] }) });
      const answer = response.ok ? await response.json() : null;
      const table = answer?.tables?.find((one: { table: Choice['table'] }) => one.table.id === choice.table.id)?.table;
      if (table) { choice.table = table; if (selected === choice) { opponent = { ...opponent, seat: opponentOf(table, choice.seat) }; drawOpponent(); } }
    } catch { /* The seats the page opened with still name the opponent. */ }
  }
  // Only a seated person is looked up: a practice's bot is on neither list, and a guest is refused both (#1297).
  const seat = opponentOf(choice.table, choice.seat);
  const [ladder, friends] = readsAboutOpponent(seat) ? await Promise.all([readJson('/api/leaderboard'), readJson('/api/friends')]) : [null, null];
  if (selected !== choice || load !== opponentLoad) return;
  opponent = { seat: opponentOf(choice.table, choice.seat), ladder, friends };
  drawOpponent();
}
const avatarOf = (card: ReturnType<typeof opponentCard>) => card.kind === 'bot' ? '⚙' : card.kind === 'waiting' ? '…' : (card.name.trim()[0] ?? '?').toUpperCase();
function opponentLabel() {
  const card = opponentCard(opponent.seat, opponent.ladder, opponent.friends);
  return card.kind === 'person' || card.kind === 'bot' ? `OPPONENT · ${card.name.toUpperCase()}` : 'OPPONENT';
}
function drawOpponent() {
  const card = opponentCard(opponent.seat, opponent.ladder, opponent.friends);
  const chip = $<HTMLButtonElement>('opponent-open');
  chip.hidden = !selected || card.kind === 'unknown';
  chip.dataset.kind = card.kind;
  // The medallion's letter is drawn by the style sheet from this: it is the name's own first letter, and not a word of the card (#1321).
  $('opponent-avatar').dataset.initial = avatarOf(card); text('opponent-name', card.name);
  $('opponent-badge').hidden = !card.badge; text('opponent-badge', card.badge);
  $('opponent-friend-tag').hidden = card.friend !== 'friend';
  // The name holds the words the card shows in full, in their order (#1321): a player who speaks to their browser says what they read.
  const shown = [`VS ${card.name}`, card.badge, card.friend === 'friend' ? 'Friend' : ''].filter(Boolean).join(', ');
  chip.setAttribute('aria-label', `${shown}. Opponent: open details.`);
  text('enemy-label', view ? opponentLabel() : '');
  // The card, open or not, says the same.
  $('opponent-dialog').dataset.kind = card.kind;
  text('opponent-dialog-avatar', avatarOf(card)); text('opponent-title', card.name);
  text('opponent-kind', card.kind === 'bot' ? 'OPPONENT · BOT' : card.kind === 'waiting' ? 'OPPONENT · NOT SEATED' : 'OPPONENT · PLAYER');
  text('opponent-rank', card.rankText); $('opponent-rank').hidden = !card.rankText;
  const action = friendAction(card.friend);
  $('opponent-note').hidden = !action?.note; text('opponent-note', action?.note ?? '');
  $('opponent-friend').hidden = !action?.label; text('opponent-friend', action?.label ?? '');
}
$('opponent-open').addEventListener('click', () => {
  $('opponent-problem').hidden = true;
  $<HTMLDialogElement>('opponent-dialog').showModal(); render(); void loadOpponent();
});
$('opponent-close').addEventListener('click', () => $<HTMLDialogElement>('opponent-dialog').close());
$('opponent-dialog').addEventListener('close', () => { render(); $('opponent-open').focus({ preventScroll: true }); });
// Asking, or accepting by asking back (ADR 0129): the same request, by the opponent's player name.
$('opponent-friend').addEventListener('click', async () => {
  const button = $<HTMLButtonElement>('opponent-friend'), name = opponent.seat?.name;
  if (!name) return;
  button.disabled = true; $('opponent-problem').hidden = true;
  try {
    const response = await reach(request, '/api/friends/requests', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: name }) });
    if (!response.ok) throw new Error((await response.json().catch(() => null))?.message ?? answeredWith(response.status));
    await loadOpponent();
  } catch (error) {
    text('opponent-problem', reachLine(error)); $('opponent-problem').hidden = false;
  } finally { button.disabled = false; }
});

function choose(choice: Choice) {
  audio.stop();
  if (rendererFailed) return;
  discovering++;
  selected = choice;
  // A muted player is not offered Report or suggest (#717): the host is asked again for the seat now on screen.
  void feedbackUI.ask();
  // Opening, the card stays over the field until the board stands (render), naming the seat and who it plays with (G3).
  $('loading').hidden = boardStood;
  if (!practiceOf(location.search)) opening(loadingWords({ seat: choice.seat, held: heldAt(choice.table.id), table: choice.table }));
  $('seat-choices').replaceChildren(); $('retry').hidden = true;
  text('perspective', seatName(choice.seat).toUpperCase());
  arriving = readArrival(tabStorage, choice.table.id);
  if (arriving) render();
  resetRecap(); seenGame = `${choice.table.id}:${choice.seat}`; seenKept = null;
  opponent = { seat: opponentOf(choice.table, choice.seat), ladder: null, friends: null }; drawOpponent(); void loadOpponent();
  upkeep.reset(`${choice.table.id}:${choice.seat}`); history.reset(); orderReveal.reset(); growth.reset(); playback.reset(); combat.reset(choice.seat); planning.reset(choice.seat); match.reset(choice.seat);
  helpUI.setGame(choice.table.id); applySettings();
  const transport = httpTransport(choice.seat, choice.token, request);
  seenSender?.flush(); seenSender = createSeenSender({ send: sequence => transport.seen(sequence) });
  connection.start(transport, catalogue);
  services.reset(transport, heldSeats.filter(one => one.table.id === choice.table.id).map(one => httpTransport(one.seat, one.token, request)), `${choice.table.id}:${choice.seat}`);
  // A device holding both seats is two people side by side: they have no use for reactions.
  reactions.reset(transport, `${choice.table.id}:${choice.seat}`, choice.seat, { hotseat: heldSeats.filter(one => one.table.id === choice.table.id).length > 1 });
  reactions.setShown(effectiveSettings(settings, gameOverride(storage, choice.table.id)).reactions);
}

async function discover(autoResume = true) {
  audio.stop();
  if (rendererFailed) return;
  const ticket = ++discovering;
  // The card the first paint showed, from the address (battle.html says the same words before this module runs).
  const first = firstWords(location.search);
  $('loading').hidden = first.hidden;
  seenSender?.flush(); seenSender = null; resetRecap();
  connection.stop(); services.reset(); reactions.reset(); upkeep.clear(); history.reset(); orderReveal.reset(); growth.reset(); playback.reset(); combat.reset(); planning.reset(); match.reset(); selected = null; void feedbackUI.ask(); seenGame = null; opponent = { seat: null, ladder: null, friends: null }; drawOpponent(); helpUI.setGame(null); view = null; catalogue = null; render();
  $('retry').hidden = true; $('seat-choices').replaceChildren();
  text('perspective', 'YOUR TEAM'); text('connection', 'Connecting…');
  opening(first);
  // The game the lobby opened is named from the first frame, while its seats are verified (UX9).
  arriving = arrivalFor(tabStorage, location.search); render();
  text('access-link', 'Lobby'); $<HTMLAnchorElement>('access-link').href = '/';
  // A match scenario's practice (ADR 0179): the account's practice of it, resumed, or one started from its cut.
  const scenario = practiceOf(location.search);
  $('practice-band').hidden = true; tutorialUI.reset();
  text('practice-eyebrow', 'PRACTICE'); text('practice-brief-eyebrow', 'PRACTICE'); $('practice-band').setAttribute('aria-label', 'Practice');
  if (scenario) {
    const fresh = restartPractice; restartPractice = false;
    opening(PRACTICE_WORDS); $('loading').hidden = false;
    try {
      const opened = await openPractice(scenario, request, { fresh });
      if (ticket !== discovering) return;
      const band = practiceBand(opened.practice);
      text('practice-title', band.title); text('practice-detail', band.detail); text('practice-goal', band.goal);
      $('practice-goal').hidden = !band.goal; $('practice-band').hidden = false;
      const brief = practiceBrief(opened.practice, opened.seat);
      text('practice-brief-title', brief.title); text('practice-brief-goal', brief.goal); text('practice-brief-start', brief.start); text('practice-brief-note', brief.note);
      // A tutorial reads as one from the first second (ADR 0187): the band and the briefing say its place in the series.
      tutorialUI.render({ practice: opened.practice }, { held: true, canAuto: false });
      heldSeats = [opened]; choose(opened);
      // A practice started from its cut opens on its briefing, before its first question; a resumed one goes on where it was.
      if (opened.fresh) $<HTMLDialogElement>('practice-brief').showModal();
    } catch (error) {
      if (ticket !== discovering) return;
      if ((error as { status?: number }).status === 401) status('signin');
      else { text('load-title', 'Practice unavailable'); text('load-detail', reachLine(error)); $('retry').hidden = false; }
    }
    return;
  }
  const recorded = replayOf(location.search);
  if (recorded) {
    text('perspective', `${seatName(recorded.seat).toUpperCase()} · RECORDED MATCH`);
    match.reset(recorded.seat);
    connection.start(replayTransport(recorded.id, recorded.seat, operatorToken(storage), request));
    return;
  }
  try {
    const result = await battleSeats(location.search, storage, request);
    if (ticket !== discovering) return;
    heldSeats = result.held;
    if (autoResume && result.choices.length === 1 && !result.invitations.length && result.held.filter((one: Choice) => one.table.id === result.choices[0].table.id).length === 1) { choose(result.choices[0]); return; }
    // The seat this link or browser held belongs to a match voided by an update (ADR 0163): say why it ended.
    if (!result.choices.length && !result.invitations.length && result.ended.length) { status('ended', result.why ?? undefined); return; }
    $('loading').hidden = false;
    text('load-title', result.choices.length ? 'Choose your seat' : 'No seat available');
    text('connection', result.choices.length ? 'Choose a seat' : 'No active seat');
    text('load-detail', result.choices.length ? 'Only the selected seat will be loaded. Choose who is holding this device.' : 'No accepted seat was found for this link or browser.');
    for (const choice of result.choices as Choice[]) {
      const button = document.createElement('button'); button.type = 'button';
      const players = choice.table.seats?.map(one => one.name).join(' vs ') ?? choice.table.format;
      button.textContent = `${seatName(choice.seat)} · ${players} · ${choice.table.id}`;
      button.addEventListener('click', () => choose(choice)); $('seat-choices').append(button);
    }
    if (result.invitations.length) {
      text('load-title', 'Review your invitation');
      text('load-detail', 'This link is an invitation. Accept it at the table before opening its live view.');
      text('access-link', 'Review invitation'); $<HTMLAnchorElement>('access-link').href = `/play${location.search}`;
    }
    $('retry').hidden = result.choices.length > 0;
  } catch (error) {
    if (ticket !== discovering) return;
    $('loading').hidden = false;
    if ((error as { status?: number }).status === 401) status('signin');
    else { text('load-title', 'Connection interrupted'); text('load-detail', reachLine(error)); $('retry').hidden = false; }
  }
}

// The creatures are placed here, so what the pop-ups offer covers is read here too (#1206).
// A crest standing on its own creature's name hides that name while it stands; a reader still hears it (#1375).
// What the crests stand off (#1375), in the field's pixels, read once the scene has placed the captions (onLayout).
scene.readCaptions = () => {
  const field = document.querySelector('#phaser-mount canvas')?.getBoundingClientRect();
  if (!field) return {};
  const inField = (box: { left: number; top: number; right: number; bottom: number }) => ({ left: box.left - field.left,
    top: box.top - field.top, right: box.right - field.left, bottom: box.bottom - field.top });
  const captions = Object.fromEntries([...nodes].map(([id, node]) => [id, captionParts(node).map(inField)]));
  // A name is read even while a crest hides it (opacity keeps its box): its words' box, the same whether it shows.
  const names = Object.fromEntries([...nodes].flatMap(([id, node]) => {
    const name = node.querySelector<HTMLElement>('.caption > .creature-name');
    if (!name) return [];
    const box = drawnWords(name);
    return box.right > box.left && box.bottom > box.top ? [[id, inField(box)]] : [];
  }));
  return { captions, names };
};
// A name its crest stands on is hidden while the crest stands; where each crest stands is written for tests and tools.
scene.onCrestCovers = ({ covering, boxes }) => {
  for (const [id, node] of nodes) {
    node.toggleAttribute('data-under-crest', covering.includes(id));
    const box = boxes[id];
    if (box) node.dataset.crest = [box.left, box.top, box.right, box.bottom].map(n => Math.round(n)).join(' '); else delete node.dataset.crest;
  }
};
scene.onLayout = positions => { placeHitTargets(creatures.map(one => nodes.get(one.id)!), positions); keepPlaquesInside(); orderUI.place(); laidOut = true; pushOffer?.cover(); };
scene.onCrit = id => { if (id) $('battle').dataset.crit = id; else delete $('battle').dataset.crit; };
scene.onHalo = id => { if (id) $('battle').dataset.halo = id; else delete $('battle').dataset.halo; };
scene.onAuras = shown => { if (shown) $('battle').dataset.auras = shown; else delete $('battle').dataset.auras; };
scene.onFocus = ids => { if (ids) $('battle').dataset.focusLit = ids; else delete $('battle').dataset.focusLit; };
scene.onArtwork = (id, shown) => { const node = nodes.get(id); if (node) node.dataset.artworkShown = shown; else shownArt.set(id, shown); };
scene.onReady = () => { ready = true; $('battle').dataset.ready = 'true'; $('battle').dataset.assetFallback = String(scene.assetFailed); render(); };
function failRenderer() {
  audio.stop();
  discovering++; rendererFailed = true; ready = false; view = null; resetRecap(); connection.stop(); services.reset(); upkeep.clear(); history.reset(); orderReveal.reset(); growth.reset(); playback.reset(); combat.reset(); planning.reset(); match.reset();
  render(); $('loading').hidden = false; text('load-title', 'The renderer was interrupted'); text('load-detail', 'Reload to restore the scene: your seat and the match wait for you.');
  // The classic table is archived (ADR 0157): reloading the scene is the way back, and the lobby lists the game.
  text('access-link', 'Lobby'); $<HTMLAnchorElement>('access-link').href = '/';
  text('retry', 'Reload scene'); $('retry').hidden = false;
}
// Restart the round: a new practice from the scenario's cut, in place of this one.
$('practice-restart').addEventListener('click', () => { restartPractice = true; void discover(); });
$('practice-brief-open').addEventListener('click', () => $<HTMLDialogElement>('practice-brief').showModal());
$('practice-brief-begin').addEventListener('click', () => $<HTMLDialogElement>('practice-brief').close());
// However the briefing closes (Begin, Escape), what the field held back behind it comes forward.
$('practice-brief').addEventListener('close', () => render());
$('retry').addEventListener('click', () => { if (rendererFailed) location.reload(); else if (selected) void connection.refresh(); else void discover(); });
scene.onCancel = () => audio.silence();
scene.onImpact = () => {
  if (playback.model().active && !document.hidden && !match.model().active) audio.play(frame.cue?.visual);
};
soundControl(audio, $<HTMLInputElement>('sound'));
// The player's settings start every game (ADR 0140): the account's, or this browser's when signed out. The
// first time a game is opened they are copied into it, so changing them later starts new games differently
// and leaves this one as it was; what this page's settings change, they change for this game alone.
let settings = localSettings(storage);
let settingsKnown = false;
const gameOf = () => selected?.table.id ?? null;
function applySettings() {
  const game = gameOf(), kept = gameOverride(storage, game);
  const chosen = effectiveSettings(settings, kept);
  if (game && settingsKnown && Object.keys(kept).length < Object.keys(chosen).length) saveGameOverride(storage, game, chosen);
  $<HTMLSelectElement>('playback-preference').value = chosen.pace; playback.setMode(chosen.pace);
  $<HTMLSelectElement>('playback-speed').value = String(chosen.speed); playback.setRate(chosen.speed);
  $<HTMLInputElement>('reduce-motion').checked = chosen.reducedMotion; playback.setReduced(reduced()); $('battle').dataset.reducedMotion = String(reduced());
  helpUI.setHelp(chosen.help);
  reactions.setShown(chosen.reactions);
}
function keepForGame(change: object) { const game = gameOf(); if (game) saveGameOverride(storage, game, change); }
void loadSettings(storage).then(answer => { settings = answer.settings; settingsKnown = true; applySettings(); render(); });
// A time left to answer counts down on its own (ADR 0169): drawn again each minute while the game has one, with
// nothing read from the host.
globalThis.setInterval(() => { if (view?.answerBy && !view.over) render(); }, 60000);
$('playback-speed').addEventListener('change', () => {
  const speed = Number($<HTMLSelectElement>('playback-speed').value);
  playback.setRate(speed); keepForGame({ speed });
});
$('settings').addEventListener('click', () => $<HTMLDialogElement>('settings-dialog').showModal());
function motionChanged() { playback.setReduced(reduced()); $('battle').dataset.reducedMotion = String(reduced()); render(); }
$('reduce-motion').addEventListener('change', () => { keepForGame({ reducedMotion: $<HTMLInputElement>('reduce-motion').checked }); motionChanged(); });
motion.addEventListener('change', motionChanged);
applySettings();
$('playback-preference').addEventListener('change', () => {
  const pace = $<HTMLSelectElement>('playback-preference').value;
  playback.setMode(pace); keepForGame({ pace });
});
$('playback-next').addEventListener('click', () => {
  playback.advance();
  if (!playback.model().active && !document.querySelector('dialog[open]'))
    (['planning-open', 'combat-open', 'match-open'].map(id => $(id)).find(node => !node.hidden) ?? $('settings')).focus({ preventScroll: true });
});
$('playback-skip').addEventListener('click', () => playback.skip({ dismissUpkeep: true }));
$('playback-result').addEventListener('click', () => $<HTMLDialogElement>('result-dialog').showModal());
$('waiting-last').addEventListener('click', () => $<HTMLDialogElement>('result-dialog').showModal());
$('reading-open').addEventListener('click', () => {
  if (orderUI.isReading()) orderUI.details();
  else if (playback.model().summary) $<HTMLDialogElement>('result-dialog').showModal();
});
$('order-continue').addEventListener('click', () => orderUI.finish());
// A mutation reveal is read once its sheet closes; Continue sets it aside, which reads it too.
$('growth-dialog').addEventListener('close', () => { revealRead = (growth.receipt() as { sequence: number } | null)?.sequence ?? revealRead; render(); });
// A docked choice or the targets' dock opening or closing beside the field resizes it; that re-lays out the cast being
// shown rather than passing over it, which a rotation or a resized window still does. The resize the dock owed is the
// next one, whether results play by then or not.
scene.onResizeDuringPlayback = () => { if (dockMoved) { dockMoved = false; return; } playback.skip(); };
scene.onResizeAtRest = () => { dockMoved = false; };
// A sheet docked at the field's side on a wide screen starts at the round's bar's foot, under the bar and the site's
// header that keep the whole width (#1363). A member's header stands over the bar's right end, 60 or 74 px tall, and
// a window 501 to 520 px tall gives the bar 46: the sheet starts under whichever ends lower.
const barFoot = () => {
  const feet = [...document.querySelectorAll<HTMLElement>('#battle .hud-top, .battle-page .home-header')].filter(node => node.checkVisibility()).map(node => node.getBoundingClientRect().bottom);
  document.body.style.setProperty('--bar-foot', `${Math.round(Math.max(0, ...feet))}px`);
};
const bars = new ResizeObserver(barFoot);
// A window crossing 520 px tall moves the bar without resizing it, which the observer does not see.
addEventListener('resize', barFoot);
for (const node of document.querySelectorAll<HTMLElement>('#battle .hud-top, .battle-page .home-header')) bars.observe(node);
// A held Step or a text receipt has no running Phaser tween, but rotation still cancels it. A resize that
// keeps the orientation (a browser bar, a dragged window) re-lays out the held frame and keeps it.
matchMedia('(orientation: portrait)').addEventListener('change', () => { if (playback.model().active) playback.skip(); });
// The board goes with the page's eyes; the catalogue stays, it cannot change while the host runs.
function suspend() { seenSender?.flush(); resetRecap(); audio.stop(); discovering++; connection.stop(); view = null; upkeep.clear(); history.reset(); orderReveal.reset(); growth.reset(); playback.reset(); combat.reset(); planning.reset(); match.reset(); render(); text('connection', 'Paused'); }
document.addEventListener('visibilitychange', () => {
  if (document.hidden) suspend(); else if (selected) choose(selected); else void discover();
});
window.addEventListener('pagehide', suspend);
window.addEventListener('pageshow', event => { if (event.persisted) { if (selected) choose(selected); else void discover(); } });
// Back online, the stream waiting to open again opens now (ADR 0164); its `ready` reads the seat.
window.addEventListener('online', () => connection.reconnect());
// A notice the service worker received for this browser is a second word that something changed, beside the stream.
navigator.serviceWorker?.addEventListener?.('message', event => { if ((event as MessageEvent).data?.kind === 'notice' && selected && !document.hidden) void connection.refresh(); });
try {
  bootScene(scene, $('phaser-mount'), { isReady: () => ready || rendererFailed, onContextLost: failRenderer, onNeverReady: failRenderer,
    onRest: resting => { if (resting) $('battle').dataset.resting = 'true'; else delete $('battle').dataset.resting; } });
} catch { failRenderer(); }
void discover();

for (const id of ['inspect-dialog', 'settings-dialog', 'result-dialog', 'match-dialog', 'concede-dialog']) {
  $(id).addEventListener('close', () => render());
}
// A receipt that became current under the inspection removed the creature it opened from: focus goes to the
// receipt being read, or to that creature again once it is back, never to the page itself. A tap focuses no
// opener, so focus can still sit inside the closed dialog.
$('inspect-dialog').addEventListener('close', () => {
  const focused = document.activeElement;
  if (focused && focused !== document.body && !$('inspect-dialog').contains(focused)) return;
  const node = inspected === null ? undefined : nodes.get(inspected);
  (node ?? (!$('playback-pacing').hidden ? $('reading-open') : undefined))?.focus({ preventScroll: true });
});
// The windows' one contract (UX12): Tab stays in a modal window, and a window whose opener went gives the focus to
// the frame's control that reaches it again. Registered last, so each window's own close handler runs first.
windowFamily({
  'settings-dialog': ['#settings'], 'concede-dialog': ['#settings'], 'help-dialog': ['#help-open'],
  'history-dialog': ['#history-open', '#help-open'], 'order-dialog': ['#order-open', '#recap-open'],
  'atlas-dialog': ['#mutation-atlas-open', '#planning-open', '#help-open'], 'growth-dialog': ['#growth-receipt [data-growth-open]', '#help-open'],
  'opponent-dialog': ['#opponent-open'], 'reactions-dialog': ['#reactions-open', '#opponent-open'],
  'recap-dialog': ['#recap-open'], 'result-dialog': ['#playback-result', '#waiting-last', '#match-open'],
  'match-dialog': ['#match-open'], 'practice-brief': ['#practice-brief-open'],
  'inspect-dialog': ['#reading-open', '#recap-open'], 'concept-dialog': ['#recap-open'], 'upkeep-dialog': ['#recap-open'],
  'spell-detail-dialog': ['#combat-open', '#planning-open'],
});
