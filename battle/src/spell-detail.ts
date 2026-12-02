import { iconElement } from '../../table/icons.js';
import { SPELLBOOK_PORTRAIT_SIZES } from '../../table/battle-spellbook.js';
import { spellCard, type CritChip } from './spell-card';

// A spell's details, opened from its face without picking it (F4 of docs/tabletop/first-playtest-plan.md; the brief
// is docs/art/journeys/windows.md, "A spell's details, opened from its face"). One window of the family
// (`#spell-detail-dialog`, windows.ts) holds the same card as everywhere else, in full. The (i) of a face opens it
// modal: a sheet at the screen's foot under 760 px, a popover beside the docked choice, level with the face, from
// 760 px, where it covers no other choice. Where a mouse
// hovers, resting on a face of the spell choice shows the same element without taking the focus; the (i) is the way
// that always works (docs/art/ux-craft.md, "Details on a tap").

/** What a detail shows: the spell's card as the host served it, the chips of the place it was opened from, and where
 * the creature learned it. */
export interface SpellDetail {
  id: string;
  card: Parameters<typeof spellCard>[0];
  effects: Parameters<typeof spellCard>[2];
  cost?: string | number | null;
  crit?: CritChip;
  sources?: string[];
}
type Describe = () => SpellDetail | null;
interface Opened { key: string; opener: HTMLButtonElement; describe: Describe; hover: boolean; drawn: string }

const WIDE = '(min-width: 760px)';
const POINTER = '(hover: hover) and (pointer: fine)';
const GAP = 4, EDGE = 8, BESIDE = 380, BESIDE_LEAST = 260;

const dialog = () => document.getElementById('spell-detail-dialog') as HTMLDialogElement | null;
let current: Opened | null = null;
// The (i) the focus goes back to once the window has closed: the one standing now, which a poll may have drawn again.
let returning: HTMLButtonElement | null = null;
let wired = false;
let resting: ReturnType<typeof setTimeout> | null = null, leaving: ReturnType<typeof setTimeout> | null = null;
// Where the pointer was last seen, and where it was when a detail was closed or the choice scrolled under it: a
// detail dismissed stays dismissed until the pointer itself moves (WCAG 1.4.13). A browser tells a face the pointer
// "entered" it when the page moves under a still mouse, and that is not a rest.
let pointer = { x: -1, y: -1 }, still: { x: number; y: number } | null = null;

/** A duration of the kit, in milliseconds, read where the page declares it (docs/art/branding.css). */
function token(name: string) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const number = Number.parseFloat(value);
  if (!Number.isFinite(number)) return 0;
  return value.endsWith('ms') ? number : number * 1000;
}
let restingOn = '';
const stop = (timer: ReturnType<typeof setTimeout> | null) => { if (timer !== null) clearTimeout(timer); };

// The row the detail stands under: the face's cell in its grid, or the card itself.
const anchorOf = (opener: HTMLElement) => opener.closest<HTMLElement>('.combat-spell-cell, .spell-card') ?? opener;
const gridOf = (anchor: HTMLElement) => anchor.closest<HTMLElement>('.combat-spell-grid, .tempo-spells, .mutation-preview') ?? anchor;

// From 760 px the detail stands beside the docked choice, over the field, its top level with its face: a detail under
// the face's row covered the choices of the next row, and a pointer could not reach them (the walk at 1280 px). Where
// the field leaves it no room, it stands under the face's row, as wide as the grid, or above it when the room under is
// shorter than the card.
function place(node: HTMLDialogElement, opener: HTMLElement) {
  const style = node.style;
  for (const property of ['left', 'top', 'width', 'max-height']) style.removeProperty(property);
  if (!matchMedia(WIDE).matches) {
    // A sheet at the screen's foot, never taller than the docked sheet it covers.
    const sheet = opener.closest('dialog')?.getBoundingClientRect().height;
    if (sheet) style.setProperty('max-height', `${Math.round(sheet)}px`);
    return;
  }
  const anchor = anchorOf(opener).getBoundingClientRect(), grid = gridOf(anchorOf(opener)).getBoundingClientRect();
  const docked = opener.closest('dialog')?.getBoundingClientRect(), room = docked ? docked.left - GAP - EDGE : 0;
  if (docked && room >= BESIDE_LEAST) {
    const beside = Math.min(BESIDE, room);
    style.setProperty('width', `${Math.round(beside)}px`);
    style.setProperty('left', `${Math.round(docked.left - GAP - beside)}px`);
    style.setProperty('max-height', `${Math.round(innerHeight - 2 * EDGE)}px`);
    const tall = Math.min(node.getBoundingClientRect().height, innerHeight - 2 * EDGE);
    style.setProperty('top', `${Math.round(Math.max(EDGE, Math.min(anchor.top, innerHeight - EDGE - tall)))}px`);
    return;
  }
  const width = Math.min(grid.width, innerWidth - 2 * EDGE);
  style.setProperty('width', `${Math.round(width)}px`);
  style.setProperty('left', `${Math.round(Math.max(EDGE, Math.min(grid.left, innerWidth - EDGE - width)))}px`);
  const below = innerHeight - EDGE - (anchor.bottom + GAP), above = anchor.top - GAP - EDGE;
  const height = node.getBoundingClientRect().height;
  const under = height <= below || below >= above;
  style.setProperty('max-height', `${Math.max(0, Math.round(under ? below : above))}px`);
  const drawn = Math.min(height, under ? below : above);
  style.setProperty('top', `${Math.round(under ? anchor.bottom + GAP : anchor.top - GAP - drawn)}px`);
}

// The card in full, the chips of where it was opened from, then where it was learned.
function draw(node: HTMLDialogElement, opened: Opened) {
  const detail = opened.describe();
  if (!detail) return false;
  const key = JSON.stringify([detail.id, detail.cost, detail.crit, detail.sources, detail.card ?? null]);
  if (key !== opened.drawn) {
    const body = node.querySelector<HTMLElement>('#spell-detail-body')!, scroll = body.scrollTop;
    const face = spellCard(detail.card, detail.id, detail.effects, { cost: detail.cost, crit: detail.crit, portraitSizes: SPELLBOOK_PORTRAIT_SIZES, sources: detail.sources });
    // The choice's own card answers [data-spell]; the detail's must not.
    delete face.dataset.spell; face.dataset.detailSpell = detail.id;
    face.querySelector('.spell-card-name')!.id = 'spell-detail-name';
    body.replaceChildren(face); body.scrollTop = scroll;
    opened.drawn = key;
  }
  return true;
}

// A body that scrolls is reached by the keyboard; one that does not takes no stop of Tab.
function reach(node: HTMLDialogElement) {
  const body = node.querySelector<HTMLElement>('#spell-detail-body')!;
  if (body.scrollHeight > body.clientHeight + 1) { body.tabIndex = 0; body.setAttribute('role', 'group'); body.setAttribute('aria-label', 'Spell details'); }
  else { body.removeAttribute('tabindex'); body.removeAttribute('role'); body.removeAttribute('aria-label'); }
}

function shut() {
  const node = dialog(), was = current;
  still = { ...pointer };
  stop(resting); stop(leaving); resting = leaving = null;
  current = null;
  was?.opener.setAttribute('aria-expanded', 'false');
  if (!node?.open) return;
  // The hover form took no focus and gives none back: it goes without the window's close.
  if (was?.hover) { node.removeAttribute('open'); return; }
  returning = was?.opener ?? null;
  node.close();
}

function show(key: string, opener: HTMLButtonElement, describe: Describe, hover: boolean) {
  const node = dialog();
  if (!node) return;
  wire(node);
  if (current?.key === key && current.hover === hover) return;
  if (node.open) { const steady = current; current = null; steady?.opener.setAttribute('aria-expanded', 'false'); if (node.matches(':modal')) node.close(); else node.removeAttribute('open'); }
  const opened: Opened = { key, opener, describe, hover, drawn: '' };
  if (!draw(node, opened)) return;
  current = opened;
  node.dataset.form = hover ? 'hover' : 'modal';
  node.dataset.place = matchMedia(WIDE).matches ? 'anchored' : 'sheet';
  // The hover form is shown by its attribute: `show()` would move the focus onto it.
  if (hover) node.setAttribute('open', ''); else node.showModal();
  opener.setAttribute('aria-expanded', 'true');
  place(node, opener); reach(node);
  node.querySelector<HTMLElement>('#spell-detail-body')!.scrollTop = 0;
}

function wire(node: HTMLDialogElement) {
  if (wired) return;
  wired = true;
  const close = node.querySelector<HTMLButtonElement>('#spell-detail-close')!;
  if (!close.firstChild) close.append(iconElement(document, 'close'));
  close.addEventListener('click', () => shut());
  // A press outside the card closes it: on the backdrop, the dialog itself is what is pressed.
  node.addEventListener('click', event => {
    if (event.target !== node) return;
    const box = node.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) shut();
  });
  node.addEventListener('cancel', event => { event.preventDefault(); shut(); });
  // Caught on the way down, so it runs before the window family's own listener (windows.ts), which is added at load:
  // the family then finds the focus already given back. No player saw it otherwise; the order is the contract (#1325).
  node.addEventListener('close', () => {
    // Closed by `shut`, or by the browser itself: the browser gives the focus back to the button that was pressed,
    // which a poll may have replaced since.
    const opener = returning ?? current?.opener ?? null; returning = null; current = null; delete node.dataset.form;
    opener?.setAttribute('aria-expanded', 'false');
    if (opener?.isConnected && opener.getClientRects().length) opener.focus({ preventScroll: true });
  }, { capture: true });
  // The hover form stays while the pointer is on the face, on the detail or on the way between them (WCAG 1.4.13):
  // the detail stands beside the panel, and a pointer going to it crosses the panel's edge, or the face beside its own.
  document.addEventListener('pointermove', event => {
    pointer = { x: event.clientX, y: event.clientY };
    if (!current?.hover) return;
    const face = anchorOf(current.opener).getBoundingClientRect(), card = node.getBoundingClientRect();
    const way = { left: Math.min(face.right, card.right), right: Math.max(face.left, card.left), top: Math.min(face.top, card.top), bottom: Math.max(face.bottom, card.bottom) };
    const on = (box: { left: number; right: number; top: number; bottom: number }) => event.clientX >= box.left - 1 && event.clientX <= box.right + 1 && event.clientY >= box.top - 1 && event.clientY <= box.bottom + 1;
    if (on(face) || on(card) || on(way)) { stop(leaving); leaving = null; } else if (leaving === null) leave();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && current?.hover) { event.preventDefault(); event.stopImmediatePropagation(); shut(); }
  }, true);
  // The choice scrolled under a hover leaves the detail without its face.
  document.addEventListener('scroll', event => {
    if (event.target === node || node.contains(event.target as Node)) return;
    still = { ...pointer }; stop(resting); resting = null;
    if (current?.hover) shut();
  }, true);
  addEventListener('resize', () => { if (current) { node.dataset.place = matchMedia(WIDE).matches ? 'anchored' : 'sheet'; place(node, current.opener); reach(node); } });
  // The question ended: the docked sheet the detail was opened from closed.
  document.addEventListener('close', event => { if (current && event.target instanceof HTMLDialogElement && event.target !== node && event.target.classList.contains('docked-sheet')) shut(); }, true);
}

function leave() {
  stop(leaving);
  leaving = setTimeout(() => { leaving = null; if (current?.hover) shut(); }, token('--motion-fast'));
}

/**
 * The (i) of a spell: a control of its own beside the face, named by the spell, which opens its details. `key` names
 * the spell in its place (the spell choice, the Tempo sheet, a mutation's preview), so a face drawn again by a poll
 * keeps its open detail, drawn again in place.
 */
export function detailButton(key: string, name: string, describe: Describe) {
  const button = document.createElement('button'); button.type = 'button'; button.className = 'spell-detail-open';
  button.dataset.spellDetail = key; button.setAttribute('aria-label', `Details of ${name}`);
  button.setAttribute('aria-haspopup', 'dialog'); button.setAttribute('aria-expanded', 'false');
  button.append(iconElement(document, 'info'));
  button.addEventListener('click', event => { event.stopPropagation(); show(key, button, describe, false); });
  if (current?.key === key) {
    current.opener = button; current.describe = describe; button.setAttribute('aria-expanded', 'true');
    const node = dialog();
    if (node && draw(node, current)) queueMicrotask(() => { if (current?.opener === button && button.isConnected) { place(node, button); reach(node); } });
  }
  return button;
}

/** Resting a mouse on a face shows its details where a pointer hovers, from 760 px; never on touch, never over a window. */
export function detailOnHover(face: HTMLElement, button: HTMLButtonElement, describe: Describe) {
  const key = button.dataset.spellDetail!;
  const rest = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse' || !matchMedia(POINTER).matches || !matchMedia(WIDE).matches) return;
    if (still?.x === event.clientX && still.y === event.clientY) return;
    still = null;
    if (current?.key === key) return;
    // Counted from the last move: a pointer still crossing the face has not come to rest on it.
    stop(resting); restingOn = key;
    resting = setTimeout(() => {
      resting = null;
      if (!face.isConnected || !face.matches(':hover') || document.querySelector('dialog:modal')) return;
      show(key, button, describe, true);
    }, token('--motion-rest'));
  };
  // On entering the face, and on the first move of a pointer that was already on it.
  face.addEventListener('pointerenter', rest); face.addEventListener('pointermove', rest);
  face.addEventListener('pointerleave', () => { stop(resting); resting = null; });
  // A click on the face picks the spell: the hover detail goes with it.
  face.addEventListener('click', event => { stop(resting); resting = null; if (current?.hover && !button.contains(event.target as Node)) shut(); });
}

/** After a place drew its cards again: a detail whose (i) is gone, or out of sight, closes. */
export function sweepDetails() {
  if (current && (!current.opener.isConnected || !current.opener.checkVisibility())) shut();
}
