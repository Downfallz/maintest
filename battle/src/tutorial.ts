import { coachCard, coachHint, finishedSeries, guestEnd, leavePath, resultLeave, leavingSkips, nextLesson, progressPath, tutorialBand, tutorialBrief, tutorialOf } from '../../table/battle-tutorial.js';
import { iconElement } from '../../table/icons.js';
import { NO_CONCEPTS, RULES_BOOK, loadConcepts } from '../../table/concepts.js';

type Coach = NonNullable<ReturnType<typeof coachCard>>;
type Concept = Coach['cards'][number];
const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const text = (id: string, value: string) => { if (el(id).textContent !== value) el(id).textContent = value; };
const paragraphs = (lines: readonly string[]) => lines.map(line => { const p = document.createElement('p'); p.textContent = line; return p; });

/**
 * The coach of a tutorial (ADR 0187): the band's words, the card of the lesson step the question asked shows, and
 * the concept cards that step opens, once, before the question's own sheet. Nothing is kept: a card opens when its
 * step first shows on this page, and again from the coach card. The cards are read from the rulebook the table
 * serves (rulebook-plan.md R4), and each links to its section in a new tab, so the battle stays on its question.
 */
export function tutorialControls(onChange: () => void, request: (path: string, options?: RequestInit) => Promise<Response>) {
  const dialog = el<HTMLDialogElement>('concept-dialog'), coach = el('coach');
  let shown: Coach | null = null, key = '', queue: Concept[] = [], pointed: HTMLElement[] = [];
  let latest: unknown = null, doneSaid = false, concepts = NO_CONCEPTS, asked = false, reading = false;
  let endFocused = false;
  // The question the person turned away from: its sheet closed with nothing sent (UX8, the hint).
  let turnedAway: number | null = null;
  let total = 0;
  const opened = new Set<string>();
  /**
   * Reads the rulebook's cards once a tutorial shows, and not in a game; until they are there a step shows without
   * them. Read, the coach card is drawn again with them, and a step whose cards have not opened yet opens them. Not
   * read (offline, the host not reached), the next practice asks again.
   */
  async function readConcepts() {
    if (asked) return;
    asked = true; reading = true;
    concepts = await loadConcepts(async () => {
      const response = await request(new URL(RULES_BOOK, document.baseURI).href);
      return response.ok ? response.json() : null;
    });
    reading = false;
    // Drawn again either way: with its cards, or, the book not read, the question's sheet no longer waits for them.
    if (concepts.all.length) key = '';
    onChange();
  }
  // Where the card stands on the field, to come back to from a sheet.
  const home = { parent: coach.parentElement!, before: coach.nextSibling };
  // In a tutorial the band stands in the header, in place of the opponent, History, Help and the notifications,
  // not over the field (battle.css); a plain practice keeps it on the field, where it comes back to.
  const band = el('practice-band'), bandHome = { parent: band.parentElement!, before: band.nextSibling };
  const header = document.querySelector<HTMLElement>('#battle .hud-top')!;
  function toHeader() {
    if (band.parentElement !== header) header.insertBefore(band, header.querySelector('.tools'));
  }
  function toField() {
    if (band.parentElement !== bandHome.parent) bandHome.parent.insertBefore(band, bandHome.before);
  }
  // A sheet docks under the field unless the screen gives it a side (battle.css, the spell choice's own query).
  const beside = window.matchMedia('(min-width: 760px), (orientation: landscape) and (max-height: 520px)');
  beside.addEventListener('change', () => onChange());

  /**
   * On a phone the field over a docked sheet is too short to carry the card (#650): the card stands in the
   * sheet, under the spell choice's heading or at the top of the command sheet, and comes back to the field
   * when the sheet closes.
   */
  function place() {
    const combat = el<HTMLDialogElement>('combat-dialog'), planning = el<HTMLDialogElement>('planning-dialog');
    // Only a card that shows: a game, a plain practice and a tutorial between two steps leave the sheets as they are.
    const docked = Boolean(shown) && document.getElementById('battle')!.dataset.docked === 'true' && !beside.matches;
    const sheet = docked ? [combat, planning].find(one => one.open) ?? null : null;
    if (sheet === combat && coach.previousElementSibling?.id !== 'combat-heading') el('combat-heading').after(coach);
    else if (sheet === planning && coach.parentElement !== planning) planning.prepend(coach);
    // The lesson done, on a phone, its end card takes the dock's place, so the field it ends on stays in view (UX8).
    const dock = !sheet && shown?.done && !beside.matches && !(latest as { over?: boolean } | null)?.over ? document.querySelector<HTMLElement>('#battle .command-dock') : null;
    if (dock && coach.parentElement !== dock) dock.prepend(coach);
    else if (!sheet && !dock && coach.parentElement !== home.parent) home.parent.insertBefore(coach, home.before);
    coach.classList.toggle('in-sheet', Boolean(sheet));
    coach.classList.toggle('in-dock', Boolean(dock));
  }

  /** Says to the host that the account skipped or finished this tutorial; the host keeps it, or not: the page goes on. */
  async function say(what: 'skip' | 'done') {
    const path = progressPath(latest, what);
    if (!path) return;
    try { await request(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}', keepalive: true }); }
    // The host was not reached: a done is said again at the next change; a skip not kept opens the tutorial once more.
    catch { if (what === 'done') doneSaid = false; }
  }
  /** Lets go of the tutorial's practice at the host: the next time it opens, it starts from its cut. */
  async function letGo() {
    const path = leavePath(latest);
    if (!path) return;
    // Not let go of, it ends by itself after an idle hour, and a done one is not resumed: the page goes on either way.
    try { await request(path, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: '{}', keepalive: true }); } catch { /* The host was not reached. */ }
  }
  // Leaving waits for the host's answer this long and no longer: a slow network must not hold the person in a
  // tutorial they asked to leave, and the requests, sent with keepalive, outlive the page.
  const SKIP_WAIT_MS = 1500;
  async function leaveTo(address: string) {
    // A tutorial not done is skipped (O4) before its practice is let go of, which the skip does not need.
    const skipping = leavingSkips(latest);
    const told = async () => {
      if (skipping) await say('skip');
      await letGo();
    };
    await Promise.race([told(), new Promise(resolve => setTimeout(resolve, SKIP_WAIT_MS))]);
    location.assign(address);
  }
  /**
   * Leaving a tutorial, done or not, lets go of its practice, and one not done is skipped (O4): the host is told
   * before the page goes where the link leads.
   */
  function leave(event: MouseEvent) {
    // A click that opens the link elsewhere leaves this page, and the tutorial, where they are.
    if (!leavePath(latest) || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    void leaveTo((event.currentTarget as HTMLAnchorElement).href);
  }
  for (const id of ['practice-leave', 'coach-leave', 'coach-next', 'match-leave']) el(id).addEventListener('click', leave);
  // Restart the round is an icon where the card stands in a sheet, named by its words (battle.css).
  el('coach-restart').prepend(iconElement(document, 'reset'));
  /**
   * The hint (UX8): started by the person, never by a clock. Closing the question's sheet with nothing sent, while the
   * host still asks the same question, says the person turned away from it; the hint names the control that asks it.
   */
  const askedNow = () => {
    const now = latest as { waitingAsked?: unknown } | null;
    return Number.isInteger(now?.waitingAsked) ? now!.waitingAsked as number : null;
  };
  const turnAway = () => { turnedAway = askedNow(); queueMicrotask(onChange); };
  for (const id of ['planning-close', 'combat-dialog-close']) el(id).addEventListener('click', turnAway);
  for (const id of ['planning-dialog', 'combat-dialog']) el(id).addEventListener('cancel', turnAway);
  function hint() {
    const sheet = ['combat-dialog', 'planning-dialog'].some(id => el<HTMLDialogElement>(id).open);
    // The control the step points at names the hint; otherwise the command that asks the question.
    const pointed = shown?.control ? document.getElementById(shown.control) : null;
    const command = pointed && !pointed.hidden && pointed.getClientRects().length ? pointed
      : ['combat-open', 'planning-open'].map(id => el(id)).find(one => !one.hidden);
    const words = shown && !shown.done && !sheet && turnedAway !== null && turnedAway === askedNow() ? coachHint(command?.textContent ?? null) : null;
    text('coach-hint', words ?? '');
    el('coach-hint').hidden = !words;
  }
  el('practice-brief-skip').addEventListener('click', () => {
    el<HTMLButtonElement>('practice-brief-skip').disabled = true;
    void leaveTo('/');
  });

  function draw() {
    const card = queue[0];
    if (!card) return;
    text('concept-title', card.title); text('concept-example', card.example); text('concept-rulebook', card.rules.label);
    el<HTMLAnchorElement>('concept-rulebook').href = card.rules.href;
    el('concept-rulebook').setAttribute('aria-label', `${card.rules.label}, opens in a new tab`);
    el('concept-lines').replaceChildren(...paragraphs(card.lines));
    text('concept-next', queue.length > 1 ? `Next card · ${queue[1].title}` : 'Back to the battle');
    // How many cards stand between the person and the board, when more than one opened (UX8).
    text('concept-eyebrow', total > 1 ? `CONCEPT CARD · ${total - queue.length + 1} OF ${total}` : 'CONCEPT CARD');
  }
  function open(cards: Concept[]) {
    if (!cards.length || dialog.open) return false;
    queue = [...cards]; total = queue.length; draw(); dialog.showModal();
    // The card's own button takes the focus, so Enter goes on; the rulebook's link comes after it.
    el('concept-next').focus();
    onChange();
    return true;
  }
  el('concept-next').addEventListener('click', () => { queue.shift(); if (queue.length) draw(); else dialog.close(); });
  dialog.addEventListener('close', () => { queue = []; onChange(); });
  // A tutorial done is not played on: its end card stays, with Play again, which starts it over from its cut, and Leave.
  const again = () => el('practice-restart').click();
  el('coach-again').addEventListener('click', again);
  /**
   * The tutorial's end as the match result offers it (tutorial-follow-ups-plan.md T1): in a tutorial that plays
   * to the match's end the result is the tutorial's end, and its Play again is the coach card's. Leave the
   * tutorial is a link this file already answers. None outside a tutorial: a game keeps Rematch and Lobby. `done`
   * is the host's word that the tutorial is complete: a match that is over on a table that could not go on keeps
   * the tutorial's doors, but is not called complete (#912).
   */
  const ending = () => {
    const lesson = tutorialOf(latest);
    // A guest's way out is the way to keep its tutorials (#1298); the header's navigation marks a guest.
    return lesson ? { again, done: lesson.done === true, eyebrow: `${tutorialBand(lesson).eyebrow} · COMPLETE`, finished: finishedSeries(lesson),
      leave: resultLeave(lesson, { guest: document.body.dataset.guest === 'true' }) } : null;
  };
  // On the smallest phone the band's place in the series takes Restart's place in the header, and the card offers it (#728).
  el('coach-restart').addEventListener('click', () => el('practice-restart').click());

  function point(card: Coach | null) {
    const next = [card?.creature ? document.querySelector<HTMLElement>(`#actor-layer [data-creature="${card.creature}"]`) : null,
      card?.control ? document.getElementById(card.control) : null].filter((one): one is HTMLElement => Boolean(one));
    for (const one of pointed) if (!next.includes(one)) delete one.dataset.coach;
    for (const one of next) one.dataset.coach = 'true';
    pointed = next;
  }

  /** The band and the briefing of a tutorial, and what the host says of its progress. */
  function drawLesson(view: unknown, lesson: NonNullable<ReturnType<typeof tutorialOf>>) {
    latest = view; void readConcepts();
    const brief = tutorialBrief(lesson, (view as { practice?: { round?: number } }).practice?.round);
    text('practice-brief-begin', brief.begin); text('practice-brief-start', brief.start); text('practice-brief-note', brief.note);
    el('practice-brief-skip').hidden = !brief.skip;
    // The host says the tutorial is done: the account keeps it, said once for this practice.
    if (lesson.done && !doneSaid) { doneSaid = true; void say('done'); }
    // Kept until the next practice is opened: a view that is not there yet leaves the band as it reads.
    document.getElementById('battle')!.dataset.tutorial = String(lesson.order);
    const band = tutorialBand(lesson);
    text('practice-eyebrow', band.eyebrow); text('practice-title', band.title); text('practice-detail', band.detail);
    text('practice-brief-eyebrow', band.eyebrow); text('practice-restart', band.restart);
    el('practice-band').setAttribute('aria-label', 'Tutorial');
    toHeader();
  }
  /** The coach card's step, its lines and its concept cards, or its end and the lesson that follows. */
  function drawCard(card: Coach, lesson: ReturnType<typeof tutorialOf>) {
    text('coach-step', card.eyebrow);
    // A guest's end adds where its progress is kept and the way to keep it (UX15); the header's navigation marks a guest.
    const keep = card.done ? guestEnd(lesson, { guest: document.body.dataset.guest === 'true' }) : null;
    el('coach-lines').replaceChildren(...paragraphs(keep ? [...card.lines, keep.line] : card.lines));
    el('coach-cards').replaceChildren(...card.cards.map((one: Concept) => {
      const button = document.createElement('button'); button.type = 'button'; button.dataset.concept = one.id;
      const mark = document.createElement('span'); mark.setAttribute('aria-hidden', 'true'); mark.textContent = ' ⓘ';
      button.append(one.title, mark);
      button.addEventListener('click', () => open([one]));
      return button;
    }));
    el('coach-cards').hidden = card.cards.length === 0;
    el('coach-end').hidden = !card.done;
    // The seat's view names the next lesson: no second request (#980).
    const next = card.done ? nextLesson(lesson) : null;
    el('coach-next').hidden = !next;
    if (next) { text('coach-next', next.label); el<HTMLAnchorElement>('coach-next').href = next.link; }
    // Play again is filled only where no lesson follows: the series is the point (UX8). A guest's sign-in takes that
    // place at the last lesson (UX15), and takes Leave's place on every end, Leave standing in the band.
    el('coach-again').classList.toggle('primary', Boolean(card.done && !next && !keep));
    const leaveLink = el<HTMLAnchorElement>('coach-leave');
    text('coach-leave', keep ? keep.label : 'Leave the tutorial');
    leaveLink.href = keep ? keep.link : '/';
    leaveLink.classList.toggle('primary', Boolean(keep?.filled));
    leaveLink.classList.toggle('keep-tutorials', Boolean(keep));
  }
  /** The end arrives: its first way on takes the focus, once it stands where it stays, when nothing else holds it. */
  function focusEnd() {
    if (!shown?.done || endFocused || document.querySelector('dialog[open]')) return;
    endFocused = true;
    (el('coach-next').hidden ? el('coach-again') : el('coach-next')).focus({ preventScroll: true });
  }
  /** Draws the band and the coach card for this view; `canAuto` says the field is clear for a card to open by itself. */
  function render(view: unknown, { held, canAuto }: { held: boolean; canAuto: boolean }) {
    const lesson = tutorialOf(view);
    if (lesson) drawLesson(view, lesson);
    shown = lesson ? coachCard(view, { held, concepts }) : null;
    // A card leaving the field fades (battle.css), still displayed: inert, it takes no tap and no focus meanwhile.
    // One in a sheet or the dock leaves at once, with them (#978).
    if (shown) delete coach.dataset.fade;
    else if (!coach.hidden) coach.dataset.fade = String(!coach.classList.contains('in-sheet') && !coach.classList.contains('in-dock'));
    coach.hidden = !shown;
    settle();
    coach.dataset.done = String(shown?.done === true);
    const nextKey = shown?.key ?? '';
    if (shown && nextKey !== key) drawCard(shown, lesson);
    if (!shown) turnedAway = null;
    hint();
    key = nextKey;
    place();
    point(shown);
    focusEnd();
    // Read only once it has opened: a step whose cards could not open yet still owes them.
    if (shown && owed() && canAuto && open(shown.cards)) opened.add(shown.key);
  }
  const owed = () => Boolean(shown?.cards.length && !opened.has(shown.key));
  /**
   * Whether a concept card is open or still to open for the step shown: the question's own sheet waits for it, and
   * for the book while it is read (the request's own timeout bounds that), so a slow book never opens the cards
   * behind the sheet.
   */
  const pending = () => dialog.open || owed() || (reading && Boolean(shown?.names) && !opened.has(shown!.key));
  /**
   * The card takes no focus while it is gone or steps aside for the targets: there it fades, still displayed for
   * the length of the fade, and a keyboard could Tab into it meanwhile (battle.css, #1139). The combat sheet sets the
   * mode on #battle, which this hears, as no new view comes with it.
   */
  const battle = document.getElementById('battle')!;
  function settle() { coach.inert = !shown || battle.dataset.combat === 'targets'; }
  new MutationObserver(settle).observe(battle, { attributes: true, attributeFilter: ['data-combat'] });
  /** A new practice teaches its steps again. */
  function reset() {
    document.getElementById('battle')!.dataset.tutorial = ''; opened.clear(); key = ''; latest = null; doneSaid = false; endFocused = false; turnedAway = null;
    if (!concepts.all.length) asked = false;
    toField(); text('practice-restart', 'Restart the round');
    text('practice-brief-begin', 'Begin'); el('practice-brief-skip').hidden = true; el<HTMLButtonElement>('practice-brief-skip').disabled = false;
    if (dialog.open) dialog.close();
  }
  return { render, pending, reset, ending };
}
