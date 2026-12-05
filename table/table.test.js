import test from 'node:test';
import { wantsLessMotion } from './motion.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import * as transport from './transport.js';
import * as seats from './seats.js';
import * as session from './session.js';
import * as invitation from './invitation.js';
import * as players from './players.js';
import * as push from './push.js';
import * as reachKit from './reach.js';
import * as card from './card.js';
import * as board from './board.js';
import * as hand from './hand.js';
import * as feed from './feed.js';
import * as timeline from './timeline.js';
import * as mat from './mat.js';
import * as notes from './notes.js';
import * as ties from './ties.js';
import * as replay from './replay.js';
import * as guidance from './guidance.js';
import * as waiting from './waiting.js';
import * as practice from './practice.js';
import * as slot from './slot.js';
import * as presentation from './presentation.js';
import * as terms from './terms.js';
import * as combatFx from './combat-fx.js';
import * as feedback from './feedback.js';
import * as outcome from './outcome.js';

// A small DOM double exercises the shipped page without adding a browser dependency to the Node gate.
class Element {
  constructor(tag = 'div') {
    this.tagName = tag;
    this.children = [];
    this.dataset = {};
    this.attributes = {};
    this.events = {};
    this.style = { setProperty(name, value) { this[name] = value; } };
    this.className = '';
    this.scrollLeft = 0;
    this.hidden = false;
    this.classList = { toggle: (name, enabled) => {
      const classes = new Set(this.className.split(' ').filter(Boolean));
      if (enabled) classes.add(name); else classes.delete(name);
      this.className = [...classes].join(' ');
    } };
  }
  set textContent(text) { this.text = String(text); this.children = []; }
  get textContent() { return (this.text ?? '') + this.children.map(child => child.textContent).join(''); }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.text = ''; this.children = children; }
  setAttribute(key, value) { this.attributes[key] = value; }
  getAttribute(key) { return this.attributes[key]; }
  click() { return this.events.click?.(); }
  addEventListener(key, action) { this.events[key] = action; }
  focus() { this.owner.activeElement = this; }
  scrollIntoView() { this.scrolledIntoView = true; }
  contains(node) { return node === this || this.children.some(child => child.contains(node)); }
  getBoundingClientRect() { return { top: 1200, bottom: 1460, left: 0, right: 600, height: 260 }; }
  querySelectorAll(selector) {
    return this.children.flatMap(child => [
      ...(selector === 'button' ? child.tagName === 'button' : selector === '[data-focus]' ? child.dataset.focus : child.dataset.scroll) ? [child] : [],
      ...child.querySelectorAll(selector),
    ]);
  }
}

function page() {
  const timers = new Map(); const delays = new Map(); let timerId = 0;
  const ids = [...readFileSync(new URL('./index.html', import.meta.url), 'utf8').matchAll(/id="([^"]+)"/g)].map(match => match[1]);
  const nodes = Object.fromEntries(ids.map(id => [id, new Element()]));
  const document = {
    activeElement: null, body: new Element('body'), documentElement: new Element('html'),
    getElementById: id => nodes[id],
    createElement: tag => Object.assign(new Element(tag), { owner: document }),
    createTextNode: text => Object.assign(new Element('#text'), { owner: document, textContent: text }),
    querySelectorAll: selector => Object.values(nodes).flatMap(node => node.querySelectorAll(selector)),
  };
  for (const node of Object.values(nodes)) node.owner = document;
  const context = vm.createContext({ ...transport, ...seats, ...session, ...invitation, ...players, ...push, ...reachKit, ...card, ...board, ...hand, ...feed, ...timeline, ...mat, ...notes, ...ties, ...replay, ...guidance, ...practice, ...waiting, ...slot, ...presentation, ...terms, ...combatFx, ...feedback, ...outcome,
    // These tests read the archived classic table (ADR 0157): its browser asked for it, so /play does not hand on to /battle.
    preferredPresentation: () => 'table',
    document, storage: null, practice: null, URLSearchParams, console, innerHeight: 800, location: { search: '' }, setInterval: () => {},
    setTimeout: (action, delay) => { timers.set(++timerId, action); delays.set(timerId, delay); return timerId; }, clearTimeout: id => timers.delete(id),
  });
  // The motion kit's question, asked of this page: its matchMedia and its root.
  context.wantsLessMotion = () => wantsLessMotion(context);
  const script = readFileSync(new URL('./table.js', import.meta.url), 'utf8').replace(/^import .*;\n/gm, '');
  vm.runInContext(script, context);
  const cards = new Map([['one', { id: 'one', name: 'First card', cost: 2 }], ['two', { id: 'two', name: 'Second card', cost: 3 }]]);
  const packages = new Map([
    ['tier:one:v1', { id: 'tier:one:v1', name: 'First package', level: 1, prerequisites: [], spells: ['one'], initiativeBonus: 1 }],
    ['tier:two:v1', { id: 'tier:two:v1', name: 'Second package', level: 2, prerequisites: ['tier:one:v1'], spells: ['two'], initiativeBonus: 0 }],
  ]);
  const state = { views: [], rendered: null, revision: 0, polling: false, error: '', evolving: null, seats: [], holder: 'player1', shown: null,
    acknowledged: null, announced: null, asked: null, sending: false, picked: [], chosen: null, cards, packages,
    catalogue: { cards: [...cards.values()], packages: [...packages.values()], rules: { roundCap: 16 },
      effects: [{ kind: 'DefenseDebuff', glyph: '◇', harmful: true }, { kind: 'Bleed', glyph: '♥', harmful: true }, { kind: 'Regeneration', glyph: '♥', harmful: false }, { kind: 'Stun', glyph: '⊘', harmful: true }] },
    tab: 'board', feeds: new Map(), feedback: feedback.createFeedback({}, null),
  };
  const view = { waitingFor: 'Intent', waitingCreature: 1, waitingAsked: 1, options: { intent: { creatures: [{ creature: 1, castableSpells: ['one', 'two'] }] } },
    board: { roundNumber: 1, subPhase: 'IntentSelection', allies: [{ id: 1, name: 'First', health: 20, maxHealth: 20, energy: 4, knownSpells: ['one', 'two'] }], enemies: [{ id: 2, health: 10, maxHealth: 20 }], intents: [], timeline: [] }, feed: [],
  };
  const current = { seat: 'player1', view, transport: { seat: async () => ({ ok: true, body: view }), decide: async () => ({ ok: true }) } };
  // What the host answered and what is drawn of it: the same until a question is an action at the slot (slot.js).
  state.views = [current]; state.rawViews = state.views; state.seats = [current];
  return { context, document, nodes, state, view, current, timers, delays, draw: () => context.render(state, state.views) };
}

function classed(node, name) { return node.children.flatMap(child => [...(child.className === name ? [child] : []), ...classed(child, name)]); }

function held(p) { return p.nodes['own-hand'].children[0].children[0].children[1]; }

for (const seat of ['player1', 'player2']) {
  test(`entering with only ${seat} opens the game without a handover confirmation`, () => {
    const p = page();
    p.current.seat = seat;
    p.state.holder = null;
    p.context.fetch = async () => ({ ok: true });
    p.context.start = (_seats, holder) => { p.state.holder = holder; p.draw(); };
    p.context.enter([{ seat, token: 'own-seat' }], null);
    assert.equal(p.nodes.pass.hidden, true);
    assert.equal(p.nodes.table.hidden, false);
    assert.equal(p.state.holder, seat);
    p.view.waitingAsked++; p.draw();
    assert.equal(p.nodes.pass.hidden, true);
  });
}

test('entering with both seats still requires the shared-device confirmation', () => {
  const p = page();
  p.context.fetch = async () => ({ ok: true });
  p.context.start = (_seats, holder) => { p.state.holder = holder; p.draw(); };
  p.context.enter([{ seat: 'player1', token: 'one' }, { seat: 'player2', token: 'two' }], null);
  assert.equal(p.nodes.pass.hidden, false);
  assert.equal(p.nodes.table.hidden, true);
  assert.equal(p.state.holder, null);
});

// The inspector's purchase controls, without the phone's way back to the package list.
function unlocks(p) { return p.nodes.mat.children[2].querySelectorAll('button').filter(node => node.className === 'atlas-unlock'); }

test('an unchanged poll leaves the focused card and scrolled hand in the DOM', () => {
  const p = page(); p.draw();
  const row = held(p); const first = row.children[0];
  row.scrollLeft = 120; first.focus(); p.draw();
  assert.equal(held(p), row);
  assert.equal(p.document.activeElement, first);
  assert.equal(row.scrollLeft, 120);
});

test('a card can be selected with the keyboard without a network poll or losing focus', () => {
  const p = page(); p.draw();
  const first = held(p).children[0]; first.focus(); held(p).scrollLeft = 95;
  let prevented = false;
  first.events.keydown({ key: ' ', preventDefault: () => { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(p.state.chosen, 'one');
  assert.equal(held(p).scrollLeft, 95);
  assert.equal(p.document.activeElement.dataset.focus, first.dataset.focus);
  assert.equal(p.document.activeElement.attributes['aria-pressed'], 'true');
});

test('the active hand groups the catalogue types without changing spell selection', () => {
  const p = page();
  p.state.cards.get('one').type = 'First type';
  p.state.cards.get('two').type = 'Second type';
  p.draw();
  const groups = held(p).children;
  assert.equal(groups.length, 2);
  assert.equal(groups[0].children[0].textContent, 'First type · 1');
  assert.equal(groups[1].children[0].textContent, 'Second type · 1');
  groups[1].children[1].children[0].click();
  assert.equal(p.state.chosen, 'two');
});

test('a new asking of the same kind clears the old selection', () => {
  const p = page(); p.draw(); p.state.chosen = 'one'; p.draw();
  p.view.waitingAsked += 1; p.draw();
  assert.equal(p.state.chosen, null);
  assert.equal(p.nodes.choices.children.at(-1).disabled, true);
});

test('legal targets are keyboard operable and still obey the host maximum', () => {
  const p = page(); p.view.waitingFor = 'Target';
  p.view.options = { target: { legalTargets: { candidates: [1, 2], minTargets: 1, maxTargets: 1 } } }; p.draw();
  p.nodes.enemies.children[0].events.keydown({ key: 'Enter', preventDefault() {} });
  assert.deepEqual([...p.state.picked], [2]);
  p.nodes.allies.children[0].events.click();
  assert.equal(p.state.picked.length, 1);
});

test('the round bar carries every creature at a glance: number, health, energy and a stun', () => {
  const p = page(); p.view.board.enemies[0].isStunned = true; p.draw();
  const [ally] = p.nodes['mini-allies'].children;
  const [enemy] = p.nodes['mini-enemies'].children;
  assert.match(ally.className, /mini-creature ally/);
  assert.equal(ally.textContent, '120ϟ4');
  assert.equal(enemy.textContent, '210ϟ0⊘');
  assert.equal(enemy.attributes['aria-label'], 'Creature 2, opponent, 10/20 health, 0 energy, 0 defense, stunned');
  assert.doesNotMatch(p.nodes['mini-board'].className, /targeting/);
});

test("a chip shows a creature's defense when it has some", () => {
  const p = page(); p.view.board.allies[0].totalDefense = 3; p.draw();
  const [ally] = p.nodes['mini-allies'].children;
  assert.equal(ally.textContent, '120ϟ4◇3');
  assert.match(ally.attributes['aria-label'], /, 4 energy, 3 defense(,|$)/);
  assert.equal(p.nodes['mini-enemies'].children[0].children.some(child => child.className === 'mini-defense'), false);
});

test('a spell aimed at an ally is aimed from the round bar, and any other chip opens the battlefield', () => {
  const p = page(); p.view.waitingFor = 'Target';
  p.view.options = { target: { legalTargets: { candidates: [1], minTargets: 1, maxTargets: 1 } } }; p.draw();
  assert.match(p.nodes['mini-board'].className, /targeting/);
  const [ally] = p.nodes['mini-allies'].children;
  assert.match(ally.className, /legal/);
  assert.equal(ally.dataset.focus, 'mini-target-1');
  assert.match(ally.attributes['aria-label'], /, legal target$/);
  ally.click();
  assert.deepEqual([...p.state.picked], [1]);
  const picked = p.nodes['mini-allies'].children[0];
  assert.match(picked.className, /picked confirm/);
  assert.match(picked.attributes['aria-label'], /, selected target, tap again to cast$/);
  assert.equal(picked.title, 'Tap again to cast');
  assert.equal(p.nodes.choices.children[0].textContent, 'Tap a selected target again, or Cast, to confirm.');
  assert.ok(!p.state.boardOpen);
  p.nodes['mini-enemies'].children[0].click();
  assert.equal(p.state.boardOpen, true);
  assert.deepEqual([...p.state.picked], [1]);
});

test('the creature the round is on is marked on its chip whoever is being asked', () => {
  const p = page(); p.view.waitingFor = null; p.view.waitingCreature = null;
  p.view.board.subPhase = 'Activation'; p.view.board.activationCursor = 1;
  p.view.board.timeline = [{ creature: 1, speed: 'Standard' }, { creature: 2, speed: 'Standard' }];
  p.draw();
  assert.match(p.nodes['mini-enemies'].children[0].className, /\bturn\b/);
  assert.match(p.nodes['mini-enemies'].children[0].attributes['aria-label'], /, acting now$/);
  assert.doesNotMatch(p.nodes['mini-allies'].children[0].className, /\bturn\b/);
});

test('with the battlefield shut, arrows and numbers pick targets from the chips, and focus stays on them', () => {
  const p = page(); p.view.waitingFor = 'Target';
  p.view.options = { target: { legalTargets: { candidates: [1, 2], minTargets: 1, maxTargets: 1 } } }; p.draw();
  for (const row of [...p.nodes.enemies.children, ...p.nodes.allies.children]) row.checkVisibility = () => false;
  const chip = p.nodes['mini-allies'].children[0];
  chip.closest = selector => (['#phase-dock', '#mini-board'].includes(selector) ? chip : null);
  let prevented = false;
  p.context.keyboardDecision(p.state, { key: 'ArrowRight', target: chip, preventDefault: () => { prevented = true; } });
  assert.equal(prevented, true);
  assert.match(p.document.activeElement.dataset.focus, /^mini-target-/);
  p.context.keyboardDecision(p.state, { key: '2', target: chip, preventDefault() {} });
  assert.deepEqual([...p.state.picked], [2]);
  const again = p.nodes['mini-enemies'].children[0];
  again.focus(); p.state.rendered = null; p.draw();
  assert.equal(p.document.activeElement.dataset.focus, 'mini-target-2');
});

test('closing the battlefield hands focus back to its button, and a chip opening it gives the battlefield focus', () => {
  const p = page(); p.draw();
  p.nodes['mini-enemies'].children[0].click();
  assert.equal(p.document.activeElement, p.nodes.board);
  p.nodes.board.children = [p.nodes.enemies];
  p.nodes.enemies.children[0].focus();
  p.context.showBoard(p.state, false);
  assert.equal(p.document.activeElement, p.nodes['board-toggle']);
});

test('opened while a target is asked for, the battlefield starts at the first creature the spell may take', () => {
  const p = page(); p.view.waitingFor = 'Target';
  p.view.options = { target: { legalTargets: { candidates: [1], minTargets: 1, maxTargets: 1 } } }; p.draw();
  p.nodes.allies.children[0].getBoundingClientRect = () => ({ top: 1700, bottom: 1900, left: 0, right: 600, height: 200 });
  p.nodes.board.scrollTop = 300;
  p.context.showBoard(p.state, true);
  assert.equal(p.nodes.board.scrollTop, 488);
});

test('a chip opens the battlefield at its own creature', () => {
  const p = page(); p.draw();
  p.nodes.enemies.children[0].getBoundingClientRect = () => ({ top: 1500, bottom: 1700, left: 0, right: 600, height: 200 });
  p.nodes['mini-enemies'].children[0].click();
  assert.equal(p.state.boardOpen, true);
  assert.equal(p.nodes.board.scrollTop, 288);
});

test('a replayed action shows what it did to health on the chip once applied', () => {
  const p = page(); p.draw();
  const creature = { id: 1, health: 17, maxHealth: 20, energy: 4 };
  const marks = { picked: [], candidates: [], playbackStage: 'after', playback: { actor: { id: 2 }, targets: [{ id: 1 }], frame: { before: [{ id: 1, health: 20 }] } } };
  const chip = p.context.miniCreature(p.state, creature, 'ally', marks);
  assert.match(chip.className, /replay-target/);
  // Beside the health bar it changed, not among the stats on the line below.
  assert.equal(chip.children.find(child => child.className === 'mini-delta harm').textContent, '−3');
  assert.equal(chip.children[2].className, 'mini-delta harm');
  const before = p.context.miniCreature(p.state, creature, 'ally', { ...marks, playbackStage: 'before' });
  assert.equal(before.children.some(child => /mini-delta/.test(child.className)), false);
});

test('the compact battlefield reads current initiative with energy and defense', () => {
  const p = page(); p.view.board.allies[0].currentInitiative = 7; p.view.board.allies[0].totalDefense = 2; p.draw();
  const chip = p.nodes['mini-allies'].children[0];
  assert.match(chip.textContent, /ϟ4◇2↟7/);
  assert.match(chip.attributes['aria-label'], /, 2 defense, 7 initiative/);
});

test('candidates a spell treats alike share one preview line', () => {
  const p = page(); p.view.waitingFor = 'Target';
  p.view.options = { target: { actor: 1, spell: 'one', legalTargets: { candidates: [1, 3], minTargets: 1, maxTargets: 1 } } };
  const heal = { kind: 'HealOutcome', amount: 4 };
  p.view.guidance = [{ spell: 'one', cost: 1, energyAfterCost: 3, targets: [{ target: 1, plain: [heal], critical: [heal] }, { target: 3, plain: [heal], critical: [heal] }] }];
  p.draw();
  assert.match(p.nodes['decision-guide'].textContent, /Creatures 1, 3 · Heal 4/);
  assert.doesNotMatch(p.nodes['decision-guide'].textContent, /Creature 1 · /);
});

test('evolution keeps every creature accessible without mixing their package buttons', () => {
  const p = page(); p.view.waitingFor = 'Evolution';
  p.view.options = { evolution: { remainingPicks: 2, creatures: [{ creature: 1, availableTiers: ['tier:one:v1'] }, { creature: 3, availableTiers: ['tier:two:v1'] }] } }; p.draw();
  assert.match(p.nodes.choices.textContent, /First package/);
  assert.doesNotMatch(p.nodes.choices.textContent, /Second package/);
  p.nodes.choices.children[0].children[1].events.click();
  assert.match(p.nodes.choices.textContent, /Second package/);
  assert.equal(p.nodes.choices.querySelectorAll('[data-focus]').filter(node => node.dataset.focus.startsWith('evolve-package-')).length, 1);
});

// A package is bought whole and the card has to say so: its level, the initiative it is worth for the rest of
// the match, and every spell it teaches. A card that showed only the name would hide two thirds of the choice.
test('a package card names its level, its initiative and every spell it teaches', () => {
  const p = page(); p.view.waitingFor = 'Evolution';
  p.view.options = { evolution: { remainingPicks: 2, creatures: [{ creature: 1, availableTiers: ['tier:one:v1', 'tier:two:v1'] }] } }; p.draw();
  const text = p.nodes.choices.textContent;
  assert.match(text, /First package/);
  assert.match(text, /Stage I\b/);
  assert.match(text, /\+1 initiative/);
  assert.match(text, /First card/);
  assert.match(text, /no initiative/);
});

// The tags are what a player scans first when picking (docs/domain/package-identity-tags.md): the evolution card
// wears them as chips, and a package without them wears none rather than an empty line.
test('a package card shows the words its package is known by', () => {
  const p = page(); p.view.waitingFor = 'Evolution';
  p.state.packages.get('tier:one:v1').tags = ['Pressure', 'Defense'];
  p.view.options = { evolution: { remainingPicks: 2, creatures: [{ creature: 1, availableTiers: ['tier:one:v1', 'tier:two:v1'] }] } }; p.draw();
  const lines = classed(p.nodes.choices, 'package-tags');
  assert.equal(lines.length, 1);
  assert.deepEqual(lines[0].children.map(chip => chip.textContent), ['Pressure', 'Defense']);
});

test('a seat change hides the table until the next player acknowledges it', () => {
  const p = page(); p.draw(); p.current.seat = 'player2'; p.draw();
  assert.equal(p.nodes.table.hidden, true);
  assert.equal(p.nodes.pass.hidden, false);
  p.state.holder = 'player2'; p.draw();
  assert.equal(p.nodes.table.hidden, false);
  assert.equal(p.nodes.pass.hidden, true);
});

test('a decision refusal remains visible across ordinary polls', async () => {
  const p = page(); p.draw();
  p.current.transport.decide = async () => ({ ok: false, status: 409, body: { message: 'Try again' } });
  await p.context.submit(p.state, p.current, { kind: 'Intent', spell: 'one' }); p.draw();
  assert.equal(p.nodes.problem.hidden, false);
  assert.equal(p.nodes.problem.textContent, 'Try again');
  assert.equal(p.state.sending, false);
});

test('a failed request releases the busy state and shows a recoverable error', async () => {
  const p = page(); p.draw();
  // The transport marks a fetch that never arrived (reach.js, #1341): the browser's own words are not shown.
  p.current.transport.decide = async () => { throw Object.assign(new TypeError('Failed to fetch'), { unreached: true }); };
  await p.context.submit(p.state, p.current, { kind: 'Intent', spell: 'one' });
  assert.equal(p.nodes.problem.hidden, false);
  assert.equal(p.nodes.problem.textContent, 'Could not reach the game. Try again.');
  assert.equal(p.nodes.decision.attributes['aria-busy'], 'false');
});

// #772, #741: between the host's 204 and the next read, the sheet was drawn again from the question just answered,
// with its buttons enabled. A second tap on a slow phone, or a test's next look, then answered a question that was gone.
for (const [kind, ask, tap, decision] of [
  ['Evolution', { evolution: { creatures: [{ creature: 1, availableTiers: ['tier:one:v1'] }] } }, 'evolution-pass', { kind: 'Evolution', pass: true }],
  ['TieOrder', { tieOrder: { ties: [[1, 3]] } }, 'tie-keep', { kind: 'TieOrder', order: [1, 3] }],
]) {
  test(`after an accepted ${kind} answer, its buttons stay disabled while the next question is read`, async () => {
    const p = page(); const sent = []; let reading = 0;
    p.view.waitingFor = kind; p.view.waitingCreature = kind === 'Evolution' ? 1 : null; p.view.options = ask;
    p.current.transport.decide = async posted => { sent.push(posted); return { ok: true }; };
    p.draw(); await p.state.announced;
    // The read after the answer has been sent and has not returned, so the screen still shows the question just answered.
    p.current.transport.seat = () => { reading += 1; return new Promise(() => {}); };
    void p.context.submit(p.state, p.current, decision);
    await new Promise(resolve => setTimeout(resolve, 0));
    assert.equal(sent.length, 1);
    assert.equal(reading, 1, 'the next question is being read');
    const again = p.nodes.choices.querySelectorAll('[data-focus]').find(node => node.dataset.focus === tap);
    assert.ok(again, `${tap} is still drawn while the next question is read`);
    assert.equal(again.disabled, true, `${tap} is not offered a second time`);
    assert.equal(p.nodes.decision.attributes['aria-busy'], 'true');
    await p.context.submit(p.state, p.current, decision);
    assert.equal(sent.length, 1, 'a second tap posts nothing');
  });
}

test('an accepted answer holds back only its own asking: another drawn since is answerable', async () => {
  const p = page(); const sent = [];
  p.view.waitingFor = 'Evolution'; p.view.options = { evolution: { creatures: [{ creature: 1, availableTiers: ['tier:one:v1'] }] } };
  p.current.transport.decide = async posted => { sent.push(posted); return { ok: true }; };
  p.draw(); await p.state.announced;
  await p.context.submit(p.state, p.current, { kind: 'Evolution', pass: true });
  // Another question, then one under the same key again (a host whose count started over): each is answerable.
  for (const asked of [2, 1]) {
    p.state.views = p.state.rawViews = [{ ...p.current, view: { ...p.view, waitingAsked: asked } }]; p.draw();
    const pass = p.nodes.choices.querySelectorAll('[data-focus]').find(node => node.dataset.focus === 'evolution-pass');
    assert.notEqual(pass.disabled, true, `asking ${asked} is offered`);
  }
  await p.context.submit(p.state, p.state.views[0], { kind: 'Evolution', pass: true });
  assert.equal(sent.length, 2);
});

test('overlapping refreshes make one seat request at a time, the second once the first is answered', async () => {
  const p = page(); let finish; let calls = 0;
  p.current.transport.seat = () => { calls += 1; return new Promise(resolve => { finish = resolve; }); };
  const first = p.context.refresh(p.state); await p.context.refresh(p.state);
  assert.equal(calls, 1);
  // A handover prevents an acknowledgement from adding a request of its own.
  p.state.holder = null; finish({ ok: true, body: p.view }); await first;
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(calls, 2, 'the refresh asked for mid-flight is owed, not dropped (ADR 0119)');
  finish({ ok: true, body: p.view });
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(p.state.polling, false);
});

test('a response started before a submitted decision cannot redraw the old board', async () => {
  const p = page(); let finish;
  p.current.transport.seat = () => new Promise(resolve => { finish = resolve; });
  const request = p.context.refresh(p.state); p.state.revision += 1;
  finish({ ok: true, body: p.view }); await request;
  assert.equal(p.state.rendered, null);
});

test('a rejected acknowledgement is retried even when the board has not changed', async () => {
  const p = page(); let calls = 0;
  p.current.transport.seat = async () => { calls += 1; return { ok: calls > 1 }; };
  p.draw(); await p.state.announced; p.draw(); await p.state.announced;
  assert.equal(calls, 2);
  assert.equal(p.state.acknowledged, 'player1/1');
});

test('a revoked seat hides the stale board instead of leaving its controls available', async () => {
  const p = page(); p.draw(); await p.state.announced;
  p.current.transport.seat = async () => ({ ok: false, status: 403 });
  await p.context.refresh(p.state);
  assert.equal(p.nodes.table.hidden, true);
  assert.equal(p.state.views.length, 0);
});

test('a new question starts the decision sheet at the top', () => {
  const p = page(); p.draw(); p.nodes.decision.scrollTop = 400;
  p.view.waitingAsked += 1; p.draw();
  assert.equal(p.nodes.decision.scrollTop, 0);
});

test('target selection prominently names the host spell and retains the acting creature', () => {
  const p = page(); p.view.waitingFor = 'Target';
  p.view.options = { target: { actor: 1, spell: 'two', legalTargets: { candidates: [2], minTargets: 1, maxTargets: 1 } } };
  p.draw();
  assert.equal(p.nodes.asking.textContent, 'Creature 1 · Second card');
  assert.equal(p.nodes['decision-phase'].textContent, 'Targeting');
  assert.match(p.nodes.choices.children[0].textContent, /Choose 1 target on the battlefield/);
});

test('a target spell missing from the catalogue still identifies the cast with no legal target', () => {
  const p = page(); p.view.waitingFor = 'Target';
  p.view.options = { target: { actor: 1, spell: 'unknown-card', legalTargets: { candidates: [], minTargets: 1, maxTargets: 1 } } };
  p.draw();
  assert.equal(p.nodes.asking.textContent, 'Creature 1 · unknown-card');
  assert.match(p.nodes.choices.children.at(-1).textContent, /No legal target/);
});


test('a completed round keeps its recap compact without scrolling and preserves a manual opening', () => {
  const p = page();
  p.view.roundEvents = [{ sequence: 1, round: 2, event: { kind: 'RoundEnded', roundId: 1 } }];
  p.view.board.roundNumber = 2; p.draw();
  assert.equal(p.nodes.recap.hidden, false);
  assert.equal(p.nodes.recap.open, false);
  assert.equal(p.nodes.recap.scrolledIntoView, undefined);
  assert.equal(p.nodes['recap-title'].textContent, 'Round 1 recap');
  p.nodes.recap.open = true;
  p.state.chosen = 'one'; p.draw();
  assert.equal(p.nodes.recap.open, true);
  p.view.roundEvents.push({ sequence: 2, round: 3, event: { kind: 'RoundEnded', roundId: 2 } });
  p.view.board.roundNumber = 3; p.draw();
  assert.equal(p.nodes.recap.open, false);
  assert.equal(p.nodes['recap-title'].textContent, 'Round 2 recap');
});

test('a full previous round survives trimming the short activity log on a late first poll', async () => {
  const p = page(); p.state.holder = null;
  p.view.board.roundNumber = 3;
  p.view.feed = Array.from({ length: 70 }, (_, sequence) => ({ sequence, round: 2, event: {
    kind: 'CombatActionResolved', roundId: 2, resolution: { action: { actor: 1, spell: 'one', targets: [2] } }, appliedOutcomes: [],
  } }));
  p.view.feed.push({ sequence: 70, round: 3, event: { kind: 'RoundEnded', roundId: 2 } });
  await p.context.refresh(p.state);
  assert.equal(p.state.feeds.get('player1').entries.length, 60);
  assert.equal(p.state.feeds.get('player1').roundEvents.length, 71);
  p.state.holder = 'player1'; p.context.redraw(p.state);
  assert.equal(p.nodes['recap-actions'].children.length, 71);
  assert.match(p.nodes['recap-actions'].textContent, /First card/);
});

test('speed selection opens the acting spellbook as readable reference without offering a cast', () => {
  const p = page(); p.view.waitingFor = 'Speed'; p.view.options = { speed: { missing: [1] } }; p.draw();
  const row = p.nodes['own-hand'].children[0].children[0];
  assert.match(row.className, /active/);
  assert.match(row.textContent, /choose tempo/);
  assert.match(held(p).children[0].className, /speed-spell/);
  assert.equal(held(p).children[0].events.click, undefined);
  assert.equal(p.nodes.planning.scrolledIntoView, true);
});

test('speed reference highlights positive host chances without repeating the spellbook in the guide', () => {
  const p = page();
  p.view.waitingFor = 'Speed'; p.view.options = { speed: { missing: [1] } };
  p.state.cards.get('one').critical = '35%';
  p.state.cards.get('one').effects = ['Damage 7'];
  p.state.cards.get('two').critical = '0%';
  p.view.guidance = [{ spell: 'one', standardCriticalChance: .77 }, { spell: 'two', standardCriticalChance: 0 }];
  p.draw();
  const [first, second] = held(p).children;
  assert.equal(first.tagName, 'details');
  assert.match(first.children[0].textContent, /First card.*2 energy.*77% crit/);
  assert.match(first.children[1].textContent, /Damage 7/);
  assert.doesNotMatch(second.textContent, /crit|0%/);
  assert.doesNotMatch(p.nodes['decision-guide'].textContent, /First card|Second card|77%|0%/);
  assert.equal(first.events.click, undefined);
});

test('speed references respect a zero host override and tolerate missing catalogue cards', () => {
  const p = page(); p.view.waitingFor = 'Speed'; p.view.options = { speed: {} };
  p.state.cards.get('one').critical = '35%';
  p.state.cards.delete('two');
  p.view.guidance = [{ spell: 'one', standardCriticalChance: 0 }]; p.draw();
  assert.doesNotMatch(held(p).children[0].textContent, /crit|35%/);
  assert.equal(held(p).children[1].children[0].textContent, 'two');
});

test('a new intent brings its controls and hand into view together, once', () => {
  const p = page(); p.draw();
  assert.equal(p.nodes.planning.scrolledIntoView, true);
  p.nodes.planning.scrolledIntoView = false;
  held(p).children[0].events.click();
  assert.equal(p.nodes.planning.scrolledIntoView, false);
  p.view.waitingAsked += 1; p.draw();
  assert.equal(p.nodes.planning.scrolledIntoView, true);
});

test('an already visible hand does not move when the question changes', () => {
  const p = page(); p.context.innerHeight = 2000;
  p.nodes.decision.getBoundingClientRect = () => ({ top: 20, bottom: 300, left: 700, right: 1000 }); p.draw();
  assert.equal(p.nodes.planning.scrolledIntoView, undefined);
});

test('a spell the creature cannot pay for yet stays dim, says what it is short, and can still be declared', async () => {
  const p = page(); const sent = [];
  p.view.board.allies[0].energy = 1;
  p.view.options = { intent: { creatures: [{ creature: 1, castableSpells: ['one'], unaffordableSpells: ['two'] }] } };
  p.current.transport.decide = async decision => { sent.push(decision); return { ok: true }; }; p.draw();
  const short = held(p).children[1];
  assert.match(short.className, /\bshort\b/);
  assert.doesNotMatch(short.className, /\bcastable\b/, 'drawn like a card that cannot be cast');
  assert.match(short.className, /\boffered\b/);
  assert.match(short.textContent, /2 energy short now/);
  short.events.click();
  assert.equal(p.state.chosen, 'two');
  assert.equal(p.nodes.choices.children[0].textContent, 'Declare Second card · may fizzle');
  assert.match(held(p).children[1].textContent, /fizzles unless it gains 2 energy first/);
  await p.nodes.choices.children[0].click();
  assert.deepEqual(JSON.parse(JSON.stringify(sent[0])), { kind: 'Intent', creature: 1, spell: 'two', asked: 1 });
});

test('a short spell whose cost the page cannot read warns without claiming a number', () => {
  const p = page();
  p.state.cards.delete('two');
  p.view.options = { intent: { creatures: [{ creature: 1, castableSpells: ['one'], unaffordableSpells: ['two'] }] } };
  p.draw();
  const short = held(p).children[1];
  assert.match(short.textContent, /Not enough energy now/);
  assert.doesNotMatch(short.textContent, /0 energy short/);
});

test('a card tap selects; the fixed button declares once with the asking identity', async () => {
  const p = page(); const sent = [];
  p.current.transport.decide = async decision => { sent.push(decision); return { ok: true }; }; p.draw();
  const first = held(p).children[0];
  first.events.click();
  assert.equal(sent.length, 0);
  assert.equal(p.nodes.choices.children[0].textContent, 'Declare First card');
  assert.equal(p.nodes['decision-guide'].children.length, 0);
  assert.match(held(p).children[0].textContent, /Selected/);
  await p.nodes.choices.children[0].click();
  assert.equal(sent.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(sent[0])), { kind: 'Intent', creature: 1, spell: 'one', asked: 1 });
});

test('tapping a different card changes the selection instead of declaring', () => {
  const p = page(); let sent = 0;
  p.current.transport.decide = async () => { sent += 1; return { ok: true }; }; p.draw();
  held(p).children[0].events.click(); held(p).children[1].events.click();
  assert.equal(p.state.chosen, 'two'); assert.equal(sent, 0);
});

test('holding a keyboard key does not confirm a selected card', () => {
  const p = page(); p.draw(); held(p).children[0].events.click();
  held(p).children[0].events.keydown({ key: 'Enter', repeat: true, preventDefault() {} });
  assert.equal(p.state.sending, false);
});

test('tapping a selected target confirms it instead of removing it', async () => {
  const p = page(); const sent = []; p.view.waitingFor = 'Target';
  p.view.options = { target: { legalTargets: { candidates: [1, 2], minTargets: 1, maxTargets: 1 } } };
  p.current.transport.decide = async decision => { sent.push(decision); return { ok: true }; }; p.draw();
  p.nodes.enemies.children[0].events.click(); assert.equal(sent.length, 0);
  await p.nodes.enemies.children[0].events.click();
  assert.equal(sent.length, 1); assert.deepEqual([...sent[0].targets], [2]);
  assert.equal(sent[0].asked, 1);
});

test('multi-target confirmation requires the minimum and an explicit removal remains available', async () => {
  const p = page(); const sent = []; p.view.waitingFor = 'Target';
  p.view.options = { target: { legalTargets: { candidates: [1, 2], minTargets: 2, maxTargets: 2 } } };
  p.current.transport.decide = async decision => { sent.push(decision); return { ok: true }; }; p.draw();
  p.nodes.enemies.children[0].events.click(); await p.nodes.enemies.children[0].events.click();
  assert.equal(sent.length, 0); assert.deepEqual([...p.state.picked], [2]);
  p.nodes.allies.children[0].events.click();
  const remove = p.nodes.choices.querySelectorAll('button').find(button => button.textContent.startsWith('Remove'));
  assert.ok(remove); remove.events.click(); assert.equal(p.state.picked.length, 1);
  p.nodes.enemies.children[0].events.click();
  await p.nodes.allies.children[0].events.click();
  assert.equal(sent.length, 1); assert.deepEqual([...sent[0].targets].sort(), [1, 2]);
});

test('a single-target spell allows switching targets before the second tap', () => {
  const p = page(); p.view.waitingFor = 'Target';
  p.view.options = { target: { legalTargets: { candidates: [1, 2], minTargets: 1, maxTargets: 1 } } }; p.draw();
  p.nodes.enemies.children[0].events.click(); p.nodes.allies.children[0].events.click();
  assert.deepEqual([...p.state.picked], [1]);
});

test('a second tap or Enter on the chosen card declares it', async () => {
  const p = page(); const sent = [];
  p.current.transport.decide = async decision => { sent.push(decision); return { ok: true }; }; p.draw();
  const key = { key: 'Enter', preventDefault() {} };
  held(p).children[0].events.keydown(key);
  assert.equal(p.state.chosen, 'one'); assert.equal(sent.length, 0);
  held(p).children[1].events.click();
  assert.equal(p.state.chosen, 'two', 'another card is a change of choice'); assert.equal(sent.length, 0);
  await held(p).children[1].events.click();
  assert.equal(sent.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(sent[0])), { kind: 'Intent', creature: 1, spell: 'two', asked: 1 });
  // The host's next question is read after the answer, so the question already answered is not answered twice (#772).
  p.view.waitingAsked = 2; await p.context.refresh(p.state);
  held(p).children[0].events.click();
  await held(p).children[0].events.keydown(key);
  assert.equal(sent.length, 2);
  assert.equal(sent[1].spell, 'one');
});

test('choosing a card closes an announcement that would cover the Declare button', () => {
  const p = page(); p.context.setupPhaseControls(p.state); p.draw();
  p.context.showPhaseNotice(p.state, { title: 'Round 1 · Spells', detail: 'Declare one spell.', changes: [] });
  assert.equal(p.nodes['phase-notice'].hidden, false);
  held(p).children[0].events.click();
  assert.equal(p.nodes['phase-notice'].hidden, true);
  assert.equal(p.state.chosen, 'one');
});

test('in-flight confirmation ignores additional card taps', async () => {
  const p = page(); let release; let entered; let sent = 0;
  const started = new Promise(resolve => { entered = resolve; });
  p.current.transport.decide = () => { sent += 1; entered(); return new Promise(resolve => { release = resolve; }); }; p.draw();
  await p.state.announced; held(p).children[0].events.click();
  const pending = p.nodes.choices.children[0].click(); await started;
  held(p).children[1].events.click(); held(p).children[0].events.click();
  assert.equal(sent, 1); assert.equal(p.state.chosen, 'one');
  release({ ok: true }); await pending;
});

test('a detached card from an earlier asking cannot select or declare on the next one', async () => {
  const p = page(); p.draw(); const stale = held(p).children[0];
  p.state.views = p.state.rawViews = [{ ...p.current, view: { ...p.view, waitingAsked: 2 } }]; p.draw();
  await stale.events.click();
  assert.equal(p.state.chosen, null); assert.equal(p.state.sending, false);
});

function talentFixture(p) {
  p.state.cards.get('one').creatureClass = 'North';
  p.state.cards.get('two').creatureClass = 'South';
  p.state.catalogue.trees = [{ name: 'Branch', spells: ['one', 'two'] }];
  p.view.board.allies[0].knownSpells = ['one'];
  p.view.board.allies.push({ id: 3, knownSpells: ['two'], acquiredTiers: ['tier:two:v1'] });
}

test('the talent reference follows the inspected creature and the class filter immediately', () => {
  const p = page(); talentFixture(p); p.state.inspectClass = 'tier:two:v1'; p.draw();
  const toolbar = p.nodes.mat.children[0];
  const south = p.nodes.mat.children[2];
  assert.match(south.textContent, /Second package · Stage II\b/);
  assert.match(south.textContent, /Requires: First package/);
  toolbar.children[2].children[1].events.click();
  assert.match(p.nodes.mat.children[2].textContent, /✓ Mutation acquired/);
  const filter = p.nodes.mat.children[0].children[3];
  filter.value = 'tier:one:v1'; filter.events.change();
  assert.match(p.nodes.mat.children[2].textContent, /First package/);
  const again = p.nodes.mat.children[0].children[3]; again.value = 'tier:two:v1'; again.events.change();
  assert.equal(p.nodes.mat.children.length, 3);
  assert.match(p.nodes.mat.children[2].textContent, /Second package/);
  assert.doesNotMatch(p.nodes.mat.children[2].textContent, /First card/);
});

test('the talent inspector uses the selected evolution creature and offers only its legal unlocks', () => {
  const p = page(); talentFixture(p); p.view.waitingFor = 'Evolution';
  p.view.options = { evolution: { creatures: [{ creature: 1, availableTiers: ['tier:two:v1'] }, { creature: 3, availableTiers: [] }] } };
  p.state.inspectClass = 'tier:two:v1'; p.draw(); assert.match(p.nodes.mat.children[2].textContent, /Available now/);
  assert.equal(unlocks(p).length, 1);
  p.nodes.choices.children[0].children[1].events.click();
  assert.match(p.nodes.mat.children[2].textContent, /✓ Mutation acquired/);
  assert.doesNotMatch(p.nodes.mat.textContent, /Available now/);
  assert.equal(unlocks(p).length, 0);
});

test('an opponent card is marked as a reference rather than as a spell nobody may cast', () => {
  const p = page(); p.view.board.enemies[0].knownSpells = ['one']; p.draw();
  const face = p.nodes['enemy-hand'].children[0].children[1].children[0];
  assert.match(face.className, /reference/);
  assert.match(face.textContent, /Spell reference/);
  assert.doesNotMatch(face.textContent, /Not available now/);
});

test('the battlefield opens over the page from the round bar and closes on a second tap or Escape', () => {
  const p = page(); p.draw();
  p.context.showBoard(p.state, true);
  assert.match(p.document.body.className, /board-open/);
  assert.equal(p.nodes['board-toggle'].attributes['aria-pressed'], 'true');
  assert.match(p.nodes['board-toggle'].textContent, /Battlefield ✕/);
  assert.equal(p.document.documentElement.style['--board-top'], '1460px');
  let prevented = false;
  p.context.keyboardDecision(p.state, { key: 'Escape', preventDefault: () => { prevented = true; } });
  assert.equal(prevented, true);
  assert.doesNotMatch(p.document.body.className, /board-open/);
  assert.equal(p.nodes['board-toggle'].attributes['aria-pressed'], 'false');
  assert.equal(p.nodes['board-toggle'].textContent, 'Battlefield');
});

test('a new question waits under an open battlefield and is guided to when it closes', () => {
  const p = page(); p.draw(); p.nodes.planning.scrolledIntoView = false;
  p.context.showBoard(p.state, true);
  p.view.waitingAsked++; p.draw();
  assert.equal(p.nodes.planning.scrolledIntoView, false);
  p.context.showBoard(p.state, false);
  assert.equal(p.nodes.planning.scrolledIntoView, true);
});

// ADR 0087: the seat on screen can give the match up, in two taps because there is no undo.
test('Concede asks for a confirmation, posts once confirmed, and the end screen says who won', async () => {
  const p = page(); let conceded = 0;
  p.current.transport.concede = async () => {
    conceded += 1;
    p.view.over = true; p.view.outcome = { winner: 'player2', reason: 'Concession' };
    return { ok: true, body: p.view.outcome };
  };
  p.context.setupConcede(p.state); p.draw();
  assert.equal(p.nodes['match-tools'].hidden, false);
  p.nodes.concede.click();
  assert.equal(p.nodes['concede-confirm'].hidden, false);
  assert.equal(p.nodes.concede.hidden, true);
  assert.equal(conceded, 0, 'one tap asks, it does not concede');
  p.nodes['concede-no'].click();
  assert.equal(p.nodes['concede-confirm'].hidden, true);
  assert.equal(p.nodes.concede.hidden, false);
  p.nodes.concede.click();
  await p.nodes['concede-yes'].click();
  assert.equal(conceded, 1);
  p.draw();
  assert.equal(p.nodes.asking.textContent, 'You conceded · your opponent wins.');
  assert.equal(p.nodes['decision-state'].textContent, 'Finished');
  assert.equal(p.nodes['match-tools'].hidden, true, 'a finished match has nothing to give up');
});

test('a refused concession says why and leaves the match as it is', async () => {
  const p = page();
  p.current.transport.concede = async () => ({ ok: false, status: 409, body: { message: 'The match has not started or has already ended.' } });
  p.context.setupConcede(p.state); p.draw();
  p.nodes.concede.click();
  await p.nodes['concede-yes'].click();
  assert.equal(p.nodes['concede-problem'].hidden, false);
  assert.match(p.nodes['concede-problem'].textContent, /already ended/);
  assert.equal(p.view.over, undefined);
});

test('the end screen names the winner and the reason for every way a match ends', () => {
  const p = page(); p.view.over = true;
  const said = outcome => { p.view.outcome = outcome; p.state.rendered = null; p.draw(); return p.nodes.asking.textContent; };
  assert.equal(said(undefined), 'The match is over.');
  assert.equal(said({ winner: 'player1', reason: 'Elimination' }), 'You win · the last team standing.');
  assert.equal(said({ winner: 'player2', reason: 'RoundCap' }), 'Your opponent wins · more health at the round cap.');
  assert.equal(said({ winner: 'player1', reason: 'Concession' }), 'Your opponent conceded · you win.');
  assert.equal(said({ winner: null, reason: 'Elimination' }), 'The match is a draw · neither team survived.');
  assert.equal(p.nodes.phase.textContent, 'The match is a draw · neither team survived.');
});

test("a bot's seat, a finished match and practice offer no concession", () => {
  const p = page(); p.draw();
  assert.equal(p.nodes['match-tools'].hidden, false);
  p.view.playedByBot = true; p.draw();
  assert.equal(p.nodes['match-tools'].hidden, true);
  p.view.playedByBot = false; p.state.practice = true; p.state.rendered = null; p.draw();
  assert.equal(p.nodes['match-tools'].hidden, true);
});

test('a handover closes the battlefield so the next seat starts at its own move', () => {
  const p = page(); p.draw(); p.context.showBoard(p.state, true);
  p.state.holder = 'player2'; p.state.rendered = null; p.draw();
  assert.equal(p.nodes.pass.hidden, false);
  assert.equal(p.state.boardOpen, false);
  assert.doesNotMatch(p.document.body.className, /board-open/);
});

test('on a phone, choosing a package in the atlas brings its spells up with a way back to the list', () => {
  const p = page(); talentFixture(p); p.context.innerWidth = 390; p.draw();
  const tree = p.nodes.mat.children[1].children[0].children[0];
  tree.children[0].click();
  const inspector = p.nodes.mat.children[2];
  assert.equal(inspector.scrolledIntoView, true);
  assert.equal(inspector.children[0].className, 'atlas-back reference-link');
  assert.match(inspector.textContent, /First package · Stage I\b/);
  p.state.rendered = null; p.draw();
  assert.equal(p.nodes.mat.children[2].scrolledIntoView, undefined);
});

test('opponent spellbooks grow only from public known spells and preserve their expansion', () => {
  const p = page(); p.view.board.enemies[0].knownSpells = ['one']; p.draw();
  let row = p.nodes['enemy-hand'].children[0];
  assert.match(row.textContent, /1 revealed spells/);
  assert.match(row.textContent, /First card/); assert.doesNotMatch(row.textContent, /Second card/);
  assert.equal(row.children[1].children[0].events.click, undefined);
  row.open = true; row.events.toggle();
  p.view.board.enemies[0].knownSpells.push('two'); p.draw();
  row = p.nodes['enemy-hand'].children[0];
  assert.equal(row.open, true); assert.match(row.textContent, /2 revealed spells/);
  assert.match(row.textContent, /Second card/);
  p.view.board.enemies[0].knownSpells = []; p.draw();
  assert.match(p.nodes['enemy-hand'].textContent, /No spells revealed yet/);
  assert.doesNotMatch(p.nodes['enemy-hand'].textContent, /First card/);
});

// UX 18: the result card says the word -- victory, defeat or draw -- and the final count, from the host's
// outcome only; a host from before outcomes calls nothing a draw.
test('the result card names the outcome the host gave, and calls a missing one no draw', () => {
  const titleOf = p => p.nodes['decision-guide'].children[0].children[1].textContent;
  const toneOf = p => p.nodes['decision-guide'].children[0].className;
  const finished = outcome => { const p = page(); Object.assign(p.view, { over: true, waitingFor: null, outcome }); p.draw(); return p; };

  const won = finished({ winner: 'player1', reason: 'Elimination' });
  assert.equal(titleOf(won), 'VICTORY');
  assert.match(toneOf(won), /victory/);
  assert.equal(won.nodes.asking.textContent, 'You win · the last team standing.');
  assert.match(won.nodes['decision-guide'].textContent, /Your creatures1\/1 standing · 20 HP/);
  assert.equal(titleOf(finished({ winner: 'player2', reason: 'RoundCap' })), 'DEFEAT');
  assert.equal(titleOf(finished({ winner: null, reason: 'RoundCap' })), 'DRAW');
  const unknown = finished(undefined);
  assert.equal(titleOf(unknown), 'MATCH OVER');
  assert.match(toneOf(unknown), /unknown/);
});

test('battlefield turn badges appear only after the timeline exists and follow its current cursor', () => {
  const p = page(); p.draw(); assert.doesNotMatch(p.nodes.allies.textContent, /Turn/);
  p.view.board.timeline = [{ creature: 2 }, { creature: 1 }];
  p.view.board.subPhase = 'Activation'; p.view.board.activationCursor = 1; p.draw();
  assert.match(p.nodes.enemies.textContent, /Turn 1/); assert.match(p.nodes.allies.textContent, /Turn 2/);
  const number = p.nodes.allies.children[0].children[3].children[0].children[0];
  assert.match(number.className, /now/); assert.equal(number.attributes['aria-label'], 'Acts 2 of 2');
  p.view.board.timeline = []; p.draw(); assert.doesNotMatch(p.nodes.allies.textContent, /Turn/);
});

// UX 12: the strip dims the slots that already acted, and the slot the cursor reaches pulses once -- on the
// draw that moved it, not on the first draw, a redraw, or outside Activation.
test('the initiative strip dims acted slots and marks the slot the cursor just reached, once', () => {
  const slotsOf = node => node.children.flatMap(child => [...(child.className.split(' ').includes('slot') ? [child] : []), ...slotsOf(child)]);
  const p = page();
  p.view.board.timeline = [{ creature: 1, speed: 'Standard' }, { creature: 2, speed: 'Standard' }, { creature: 3, speed: 'Standard' }];
  p.view.board.subPhase = 'Activation'; p.view.board.activationCursor = 0; p.draw();
  assert.deepEqual(slotsOf(p.nodes.timeline).map(slot => /arrived|completed/.test(slot.className)), [false, false, false]);

  p.view.board.activationCursor = 1; p.draw();
  const [first, second, third] = slotsOf(p.nodes.timeline);
  assert.match(first.className, /completed/);
  assert.match(first.attributes['aria-label'], /already acted/);
  assert.match(second.className, /now/);
  assert.match(second.className, /arrived/);
  assert.doesNotMatch(third.className, /completed|arrived/);

  p.state.rendered = null; p.draw();
  assert.doesNotMatch(slotsOf(p.nodes.timeline)[1].className, /arrived/);

  p.view.board.subPhase = 'Cleanup'; p.draw();
  assert.deepEqual(slotsOf(p.nodes.timeline).map(slot => /completed/.test(slot.className)), [false, false, false]);
});

test('the initial talent preview follows the first offered evolution creature even if an earlier ally is absent from options', () => {
  const p = page(); talentFixture(p); p.view.waitingFor = 'Evolution'; p.view.waitingCreature = null;
  p.view.options = { evolution: { creatures: [{ creature: 3, availableTiers: ['tier:one:v1'] }] } }; p.draw();
  const filter = p.nodes.mat.children[0].children[3]; filter.value = 'tier:one:v1'; filter.events.change();
  assert.match(p.nodes.mat.children[2].textContent, /Available now/);
  p.state.inspectClass = 'tier:two:v1'; p.draw();
  assert.match(p.nodes.mat.children[2].textContent, /✓ Mutation acquired/);
});

const keyEvent = (key, extra = {}) => ({ key, preventDefault() {}, ...extra });

test('number shortcuts select without committing and Enter submits the selected card once', async () => {
  const p = page(); const sent = [];
  p.current.transport.decide = async decision => { sent.push(decision); return { ok: true }; }; p.draw();
  await p.context.keyboardDecision(p.state, keyEvent('2'));
  await p.context.keyboardDecision(p.state, keyEvent('2'));
  assert.equal(p.state.chosen, 'two'); assert.equal(sent.length, 0);
  await p.context.keyboardDecision(p.state, keyEvent('Enter'));
  assert.equal(sent.length, 1); assert.equal(sent[0].spell, 'two');
});

test('typing, modifiers, held keys and the handover fence cannot invoke gameplay shortcuts', async () => {
  const p = page(); p.draw();
  for (const extra of [{ repeat: true }, { ctrlKey: true }, { metaKey: true }, { altKey: true }, { isComposing: true },
    { target: { tagName: 'TEXTAREA' } }, { target: { tagName: 'SELECT' } }, { target: { isContentEditable: true } }]) {
    await p.context.keyboardDecision(p.state, keyEvent('1', extra));
    assert.equal(p.state.chosen, null);
  }
  p.state.holder = 'player2'; await p.context.keyboardDecision(p.state, keyEvent('1'));
  assert.equal(p.state.chosen, null);
});

test('target shortcuts respect the minimum and Escape clears the unsubmitted selection', async () => {
  const p = page(); const sent = []; p.view.waitingFor = 'Target';
  p.view.options = { target: { legalTargets: { candidates: [2, 1], minTargets: 2, maxTargets: 2 } } };
  p.current.transport.decide = async decision => { sent.push(decision); return { ok: true }; }; p.draw();
  await p.context.keyboardDecision(p.state, keyEvent('1'));
  await p.context.keyboardDecision(p.state, keyEvent('Enter')); assert.equal(sent.length, 0);
  await p.context.keyboardDecision(p.state, keyEvent('2'));
  await p.context.keyboardDecision(p.state, keyEvent('Enter')); assert.deepEqual([...sent[0].targets], [2, 1]);
  await p.context.keyboardDecision(p.state, keyEvent('Escape')); assert.equal(p.state.picked.length, 0);
});

test('the atlas leaves the battlefield visible and Escape closes it without losing the card selection', async () => {
  const p = page(); p.draw(); p.state.chosen = 'one';
  await p.context.keyboardDecision(p.state, keyEvent('t'));
  assert.equal(p.nodes['talent-window'].hidden, false); assert.equal(p.nodes.board.hidden, false);
  await p.context.keyboardDecision(p.state, keyEvent('Escape'));
  assert.equal(p.nodes['talent-window'].hidden, true); assert.equal(p.state.chosen, 'one');
});

test('Enter on a focused control is left to that control instead of activating twice', async () => {
  const p = page(); p.draw(); p.state.chosen = 'one';
  await p.context.keyboardDecision(p.state, keyEvent('Enter', { target: { closest: () => ({}) } }));
  assert.equal(p.state.sending, false);
});

test('speed shortcuts choose the named speed, Confirm sends it, and atlas numbers only change the inspected creature', async () => {
  const p = page(); const sent = []; p.view.waitingFor = 'Speed'; p.view.options = { speed: {} };
  p.current.transport.decide = async decision => { sent.push(decision); return { ok: true }; }; p.draw();
  await p.context.keyboardDecision(p.state, keyEvent('2'));
  assert.equal(sent.length, 0, 'a tempo is chosen, not sent');
  await p.context.keyboardDecision(p.state, keyEvent('t'));
  await p.context.keyboardDecision(p.state, keyEvent('1'));
  assert.equal(p.state.inspectCreature, 1); assert.equal(sent.length, 0);
  tempoConfirm(p).click(); await settle();
  assert.deepEqual(sent.map(one => [one.creature, one.speed]), [[1, 'Standard']]);
});

test('enemy cards show public speed and the revealed spell while keeping the new round distinct', () => {
  const p = page(); p.view.board.timeline = [{ creature: 2, speed: 'Quick' }]; p.draw();
  assert.match(p.nodes.enemies.textContent, /Tempo · Instinct/);
  assert.match(p.nodes.enemies.textContent, /Hidden until reveal/);
  assert.doesNotMatch(p.nodes.enemies.textContent, /First card/);
  p.view.board.revealedActions = [{ actor: 2, spell: 'one', targets: [1] }]; p.draw();
  assert.match(p.nodes.enemies.textContent, /Round 1 · RevealedFirst card→ Creature 1/);
  p.view.board.roundNumber = 2; p.view.board.revealedActions = []; p.view.board.timeline = [];
  p.view.roundEvents = [{ round: 2, event: { kind: 'CombatActionResolved', roundId: 1, resolution: { action: { actor: 2, spell: 'one', targets: [1] } } } }]; p.draw();
  assert.match(p.nodes.enemies.textContent, /Round 2 · Hidden until revealLast round \(1\): First card/);
  assert.doesNotMatch(p.nodes.enemies.textContent, /Tempo · Instinct/);
});

test('an atlas unlock uses the guarded current asking and rejects a stale inspector control', async () => {
  const p = page(); talentFixture(p); const sent = []; p.view.waitingFor = 'Evolution';
  p.view.options = { evolution: { creatures: [{ creature: 1, availableTiers: ['tier:two:v1'] }] } };
  p.current.transport.decide = async decision => { sent.push(decision); return { ok: true }; };
  p.state.inspectClass = 'tier:two:v1'; p.draw();
  const unlock = unlocks(p)[0];
  await unlock.events.click(); assert.equal(sent.length, 1); assert.equal(sent[0].creature, 1); assert.equal(sent[0].tier, 'tier:two:v1'); assert.equal(sent[0].spell, undefined);
  p.state.views = p.state.rawViews = [{ ...p.current, view: { ...p.view, waitingAsked: 2 } }]; p.draw();
  await unlock.events.click(); assert.equal(sent.length, 1);
});

test('targeting exposes only confirmed spells and targets while later choices stay hidden', () => {
  const p = page(); p.view.waitingFor = 'Target'; p.view.board.subPhase = 'Activation';
  p.view.options = { target: { actor: 1, spell: 'one', legalTargets: { candidates: [2], minTargets: 1, maxTargets: 1 } } };
  p.view.board.timeline = [{ creature: 1 }, { creature: 2 }];
  p.view.board.revealedIntents = [{ actor: 1, spell: 'one' }, { actor: 2, spell: 'two' }];
  p.view.board.revealedActions = []; p.draw();
  assert.doesNotMatch(p.nodes.enemies.textContent, /Second card/);
  p.state.picked = [2]; p.draw();
  assert.doesNotMatch(p.nodes.enemies.textContent, /Second card/);
  p.view.board.revealedActions = [{ actor: 1, spell: 'one', targets: [2] }]; p.draw();
  assert.match(p.nodes.allies.textContent, /First card→ Creature 2/);
  assert.doesNotMatch(p.nodes.enemies.textContent, /Second card/);
  p.view.board.revealedActions.push({ actor: 2, spell: 'two', targets: [1] }); p.draw();
  assert.match(p.nodes.enemies.textContent, /Second card→ Creature 1/);
  p.view.board.roundNumber = 2; p.view.board.revealedIntents = []; p.view.board.revealedActions = []; p.draw();
  assert.doesNotMatch(p.nodes.enemies.textContent, /Second card/);
});

test('down reaches the evolution explorer after spell choices and up returns to a spell', () => {
  const p = page(); p.view.waitingFor = 'Evolution';
  p.view.options = { evolution: { remainingPicks: 2, creatures: [{ creature: 1, availableTiers: ['tier:one:v1'] }] } }; p.draw();
  const spell = p.nodes.choices.querySelectorAll('[data-focus]').find(node => node.dataset.focus.startsWith('evolve-package-'));
  spell.focus(); p.context.keyboardDecision(p.state, keyEvent('ArrowDown'));
  assert.equal(p.document.activeElement.dataset.focus, 'evolution-explorer');
  const explorer = p.document.activeElement;
  p.context.keyboardDecision(p.state, keyEvent('ArrowUp'));
  assert.equal(p.document.activeElement, spell);
  explorer.click(); assert.equal(p.state.tab, 'mat');
});

test('down from the last intent row reaches its explorer without declaring a card', () => {
  const p = page(); p.draw(); held(p).children.at(-1).focus();
  p.context.keyboardDecision(p.state, keyEvent('ArrowDown'));
  assert.equal(p.document.activeElement, p.nodes['hand-talents']);
  assert.equal(p.state.chosen, null);
  p.context.keyboardDecision(p.state, keyEvent('ArrowUp'));
  assert.equal(p.document.activeElement, held(p).children.at(-1));
});

test('the atlas identifies the inspected creature and the second evolution pick from the new board', () => {
  const p = page(); p.view.waitingFor = 'Evolution';
  p.view.options = { evolution: { remainingPicks: 2, creatures: [{ creature: 1, availableTiers: ['tier:two:v1'] }] } }; p.draw();
  assert.match(p.nodes.mat.children[0].textContent, /Creature 1 · Mutation TreeRound 1 · Evolution/);
  p.view.board.evolutionChoices = [{ creature: 1, tier: 'tier:one:v1' }];
  p.view.options.evolution.remainingPicks = 1; p.view.waitingAsked++; p.draw();
  assert.match(p.nodes.mat.children[0].textContent, /1 \/ 2 team picks remaining/);
  assert.match(p.nodes['evolution-budget'].textContent, /1 \/ 2 team picks remaining/);
  assert.match(p.nodes['evolution-budget'].textContent, /✓ Pick 1 · Creature 1/);
  assert.match(p.nodes.mat.children[0].textContent, /Shared team picks/);
});

test('the evolution budget follows the configured team allowance and does not reset when switching creatures', () => {
  const p = page(); p.view.waitingFor = 'Evolution'; p.state.catalogue.rules.evolutionPicksPerOpportunity = 4;
  p.view.board.evolutionChoices = [{ creature: 1, tier: 'tier:one:v1' }];
  p.view.options = { evolution: { remainingPicks: 3, creatures: [{ creature: 1, availableTiers: ['tier:two:v1'] }, { creature: 2, availableTiers: ['tier:one:v1'] }] } }; p.draw();
  assert.match(p.nodes['evolution-budget'].textContent, /3 \/ 4 team picks remaining/);
  p.nodes.choices.children[0].children[1].click();
  assert.match(p.nodes.asking.textContent, /Creature 2/);
  assert.match(p.nodes['evolution-budget'].textContent, /3 \/ 4 team picks remaining/);
});

test('newly acquired packages are summarized together after evolution and shown on the opponent board', () => {
  const p = page(); p.draw();
  p.view.board.subPhase = 'Evolution'; p.view.waitingFor = 'Evolution';
  p.view.options = { evolution: { remainingPicks: 2, creatures: [{ creature: 1, availableTiers: ['tier:one:v1'] }] } };
  p.draw();
  p.view.board.allies[0].acquiredTiers = ['tier:one:v1']; p.draw();
  p.view.board.enemies[0].acquiredTiers = ['tier:two:v1']; p.draw();
  assert.match(p.nodes.enemies.textContent, /Second package/);
  assert.equal(p.nodes.enemies.children[0].querySelectorAll('[data-focus]').length, 0);
  p.view.board.subPhase = 'Speed'; p.view.waitingFor = 'Speed'; p.draw();
  assert.match(p.nodes['phase-notice-title'].textContent, /Mutations acquired/);
  assert.match(p.nodes['phase-notice-changes'].textContent, /Creature 1 · yoursFirst package/);
  assert.match(p.nodes['phase-notice-changes'].textContent, /Creature 2 · opponentSecond package/);
  assert.equal(p.nodes['phase-notice-changes'].children.length, 2);
  p.draw();
  assert.equal(p.nodes['phase-notice-changes'].children.length, 2);
});

test('package recap waits through an automatic phase and appears with the next decision', () => {
  const p = page(); p.draw();
  p.view.board.subPhase = 'Evolution'; p.view.waitingFor = 'Evolution'; p.draw();
  p.view.board.allies[0].acquiredTiers = ['tier:one:v1']; p.draw();
  p.view.board.subPhase = 'EnergyGain'; p.view.waitingFor = null; p.draw();
  assert.doesNotMatch(p.nodes['phase-notice-title'].textContent, /Mutations acquired/);
  p.view.board.subPhase = 'Speed'; p.view.waitingFor = 'Speed'; p.draw();
  assert.match(p.nodes['phase-notice-title'].textContent, /Mutations acquired/);
  assert.match(p.nodes['phase-notice-changes'].textContent, /First package/);
});

test("in hotseat, each seat's package recap names purchases made before the device was handed over", () => {
  const p = page(); p.draw();
  p.view.board.subPhase = 'Evolution'; p.view.waitingFor = 'Evolution';
  p.view.options = { evolution: { remainingPicks: 2, creatures: [{ creature: 1, availableTiers: ['tier:one:v1'] }] } };
  p.draw();
  p.view.board.allies[0].acquiredTiers = ['tier:one:v1']; p.draw();
  p.current.seat = 'player2'; p.view.waitingAsked++; p.draw();
  p.state.holder = 'player2'; p.draw();
  p.view.board.enemies[0].acquiredTiers = ['tier:two:v1']; p.draw();
  p.view.board.subPhase = 'Speed'; p.view.waitingFor = 'Speed'; p.view.waitingAsked++; p.draw();
  assert.match(p.nodes['phase-notice-title'].textContent, /Mutations acquired/);
  assert.equal(p.nodes['phase-notice-changes'].children.length, 2, 'the purchase made before the handover is included');
  p.current.seat = 'player1'; p.view.waitingAsked++; p.draw();
  p.state.holder = 'player1'; p.draw();
  assert.match(p.nodes['phase-notice-title'].textContent, /Mutations acquired/);
  assert.equal(p.nodes['phase-notice-changes'].children.length, 2);
});

test("switching the creature to evolve starts its package list at the top, and a redraw keeps a creature's own scroll", () => {
  const p = page();
  p.view.waitingFor = 'Evolution'; p.view.board.subPhase = 'Evolution';
  p.view.board.allies.push({ id: 3, health: 20, maxHealth: 20, energy: 2 });
  p.view.options = { evolution: { remainingPicks: 2, creatures: [{ creature: 1, availableTiers: ['tier:one:v1'] }, { creature: 3, availableTiers: ['tier:two:v1'] }] } };
  p.draw();
  const list = () => p.nodes.choices.children.find(child => child.className === 'choice-cards');
  list().scrollTop = 140; p.state.rendered = null; p.draw();
  assert.equal(list().scrollTop, 140);
  p.nodes.choices.children[0].children[1].click();
  assert.equal(list().scrollTop, 0);
});

test('upkeep popup distinguishes applied ticks from conditions still active on the current board', () => {
  const p = page(); p.context.setupPhaseControls(p.state); p.draw();
  p.view.board.roundNumber = 2; p.view.board.subPhase = 'Evolution';
  p.view.board.enemies[0].conditions = [{ effect: { kind: 'DefenseDebuff', amount: 2 }, remainingRounds: 2 }];
  p.view.roundEvents = [{ sequence: 42, event: { kind: 'OngoingEffectsApplied', roundId: 2,
    regenerationTicks: [{ creature: 1, healed: 1 }], bleedTicks: [{ creature: 2, damage: 2 }] } }];
  p.draw();
  assert.match(p.nodes['phase-notice-context'].textContent, /Round start · 1 \/ 3/);
  assert.match(p.nodes['phase-notice-changes'].textContent, /1\+1 ♥/);
  assert.doesNotMatch(p.nodes['phase-notice-changes'].textContent, /−2/);
  assert.equal(p.nodes['phase-notice-changes'].children[0].children[0].children[1].title, '+1 HP · Healing over time', 'the words stay on the chip');
  assert.equal(p.timers.has(p.state.phaseTimer), false, 'steps wait for the player');
  p.nodes['phase-notice-next'].click();
  assert.match(p.nodes['phase-notice-changes'].textContent, /2−2 ♥/);
  p.nodes['phase-notice-next'].click();
  assert.match(p.nodes['phase-notice-changes'].textContent, /2◇ −2 · 2r/);
  assert.equal(p.nodes['phase-notice-changes'].children[0].children[0].children[1].title, 'DefenseDebuff 2 · 2 rounds left');
  assert.match(p.nodes['upkeep-conditions'].textContent, /Still active after the round’s start2◇ −2 · 2r/);
  p.nodes['phase-notice-next'].click();
  assert.equal(p.nodes['phase-notice'].hidden, true);
  p.view.board.enemies[0].conditions = []; p.view.board.roundNumber = 3; p.draw();
  assert.equal(p.nodes['upkeep-conditions'].hidden, true);
});

test('Skip leaves the upkeep steps at once and is gone on the last one', () => {
  const p = page(); p.context.setupPhaseControls(p.state); p.draw();
  p.view.board.roundNumber = 2;
  p.view.roundEvents = [{ sequence: 9, event: { kind: 'OngoingEffectsApplied', roundId: 2,
    regenerationTicks: [{ creature: 1, healed: 2 }], bleedTicks: [{ creature: 2, damage: 1 }] } }];
  p.draw();
  assert.equal(p.nodes['phase-notice-skip'].hidden, false);
  p.nodes['phase-notice-next'].click();
  assert.equal(p.nodes['phase-notice-skip'].hidden, true, 'the last step has Done');
  p.context.showPhaseNotice(p.state, p.state.announcements.get(p.state.announcementSeat).at(-1), true);
  assert.equal(p.nodes['phase-notice-skip'].hidden, false);
  p.nodes['phase-notice-skip'].click();
  assert.equal(p.nodes['phase-notice'].hidden, true);
  assert.equal(p.nodes.upkeep.hidden, false, 'Round start keeps the list');
});

// The seat's own action that closed the round is read as a step too: the host turned the round over before the
// page heard of it, so without the step the last hit, the Cleanup and the next Round start would all land at once.
test("a seat's own action that closed the round is read before the next round's notice", () => {
  const own = (sequence, round) => ({ sequence, round, event: { kind: 'CombatActionResolved', roundId: round, resolution: { action: { actor: 1, spell: 'one', targets: [2] } },
    appliedOutcomes: [{ kind: 'DamageOutcome', target: 2, amount: 3 }] } });
  const p = page(); p.context.setupPhaseControls(p.state);
  p.view.board.roundNumber = 3; p.view.roundEvents = [opponentAction(28, 2, 3)]; p.draw();
  p.nodes['combat-step-controls'].children[0].click();
  p.context.hidePhaseNotice(p.state);

  p.view.board.roundNumber = 4;
  p.view.roundEvents = [opponentAction(28, 2, 3), own(30, 3), { sequence: 31, round: 4, event: { kind: 'RoundEnded', roundId: 3 } }];
  p.draw();

  assert.equal(p.nodes['combat-step'].hidden, false);
  assert.equal(p.nodes['decision-phase'].textContent, 'Your last action');
  assert.match(p.nodes['combat-step-count'].textContent, /^Round 3 · your action closed the round/);
  assert.equal(p.nodes['phase-notice'].hidden, true, 'the next round waits for the OK');
  p.nodes['combat-step-controls'].children[0].click();
  assert.equal(p.nodes['combat-step'].hidden, true);
  assert.match(p.nodes['phase-round'].textContent, /^Round 4 \//);
});

test("the next round's notice waits until the opponent's actions are read, and its ticks are marked on the chips", () => {
  const p = page(); p.context.setupPhaseControls(p.state); p.draw();
  p.context.hidePhaseNotice(p.state);
  p.view.board.roundNumber = 4;
  p.view.roundEvents = [opponentAction(30, 4, 3), opponentAction(31, 2, 3), { sequence: 32, event: { kind: 'OngoingEffectsApplied', roundId: 4,
    bleedTicks: [{ creature: 1, damage: 2 }], regenerationTicks: [{ creature: 2, healed: 1 }] } }];
  p.draw();
  assert.equal(p.nodes['combat-step'].hidden, false);
  assert.equal(p.nodes['phase-notice'].hidden, true, 'no round 4 pop-up over a round 3 action');
  assert.match(p.nodes['phase-round'].textContent, /^Round 3 \//);
  assert.equal(p.nodes['phase-current'].textContent, 'Combat · Activation');
  assert.equal(p.nodes.upkeep.hidden, true, 'nor round 4\'s Round start panel under a round 3 dock');
  p.nodes['combat-step-controls'].children[0].click();
  assert.equal(p.nodes['phase-notice'].hidden, true);
  p.nodes['combat-step-controls'].children[0].click();
  assert.equal(p.nodes['combat-step'].hidden, true);
  assert.match(p.nodes['phase-round'].textContent, /^Round 4 \//);
  assert.equal(p.nodes.upkeep.hidden, false);
  assert.match(p.nodes['upkeep-title'].textContent, /Round 4 · Start$/);
  assert.match(p.nodes['phase-notice-context'].textContent, /Round start · 1 \/ 2/);
  const delta = chip => chip.children.find(node => /mini-delta/.test(node.className));
  assert.equal(delta(p.nodes['mini-enemies'].children[0]).textContent, '+1', 'healing first, in the host\'s order');
  assert.equal(delta(p.nodes['mini-enemies'].children[0]).className, 'mini-delta recovery');
  assert.equal(delta(p.nodes['mini-allies'].children[0]), undefined);
  p.nodes['phase-notice-next'].click();
  assert.equal(delta(p.nodes['mini-enemies'].children[0]), undefined);
  assert.equal(delta(p.nodes['mini-allies'].children[0]).textContent, '−2');
  assert.equal(delta(p.nodes['mini-allies'].children[0]).className, 'mini-delta harm');
  p.nodes['phase-notice-next'].click();
  assert.equal(p.nodes['phase-notice'].hidden, true);
  assert.equal(delta(p.nodes['mini-allies'].children[0]), undefined);
  p.nodes['announcement-list'].children[1].children[0].click();
  assert.equal(delta(p.nodes['mini-allies'].children[0]), undefined, 'an earlier announcement marks nothing');
});

test('muted pop-ups still read the upkeep ticks, and only them', () => {
  const p = page(); p.context.setupPhaseControls(p.state); p.state.quiet = true; p.draw();
  assert.equal(p.nodes['phase-notice'].hidden, true);
  p.view.board.subPhase = 'Activation'; p.draw();
  assert.equal(p.nodes['phase-notice'].hidden, true, 'a phase explanation is muted');
  p.view.board.roundNumber = 2; p.view.board.subPhase = 'IntentSelection';
  p.view.roundEvents = [{ sequence: 9, event: { kind: 'OngoingEffectsApplied', roundId: 2, bleedTicks: [{ creature: 2, damage: 1 }] } }];
  p.draw();
  assert.equal(p.nodes['phase-notice'].hidden, false, 'what happened to the board is not');
  assert.match(p.nodes['phase-notice-changes'].textContent, /2−1 ♥/);
  p.nodes['phase-notice-next'].click();
  p.view.board.roundNumber = 3; p.view.roundEvents = [{ sequence: 12, event: { kind: 'OngoingEffectsApplied', roundId: 3 } }]; p.draw();
  assert.equal(p.nodes['phase-notice'].hidden, true, 'a round with nothing applied announces nothing');
  p.view.board.roundNumber = 4; p.view.board.enemies[0].conditions = [{ effect: { kind: 'DefenseDebuff', amount: 2 }, remainingRounds: 2 }];
  p.view.roundEvents = [{ sequence: 15, event: { kind: 'OngoingEffectsApplied', roundId: 4 } }]; p.draw();
  assert.equal(p.nodes['phase-notice'].hidden, true, 'conditions still running are not a tick; the Round start panel lists them');
  assert.equal(p.nodes['upkeep-conditions'].hidden, false);
});

test('reopening an upkeep announcement restarts the tick sequence', () => {
  const p = page(); p.context.setupPhaseControls(p.state); p.draw();
  p.view.board.roundNumber = 2;
  p.view.roundEvents = [{ sequence: 9, event: { kind: 'OngoingEffectsApplied', roundId: 2,
    regenerationTicks: [{ creature: 1, healed: 2 }], bleedTicks: [{ creature: 2, damage: 1 }] } }];
  p.draw();
  p.nodes['phase-notice-next'].click();
  assert.match(p.nodes['phase-notice-context'].textContent, /2 \/ 2/);
  p.nodes['announcement-list'].children[1].children[0].click();
  assert.match(p.nodes['phase-notice-context'].textContent, /Earlier announcement · Round start · 1 \/ 2/);
  assert.match(p.nodes['phase-notice-changes'].textContent, /1\+2 ♥/);
});

test('a round with conditions but no health ticks shows their actual counters in one notice', () => {
  const p = page(); p.draw();
  p.view.board.roundNumber = 2;
  p.view.board.allies[0].conditions = [
    { effect: { kind: 'Ward', amount: 2 }, remainingRounds: 2, isFresh: true },
    { effect: { kind: 'Aura' }, remainingRounds: null },
  ];
  p.view.roundEvents = [{ sequence: 9, event: { kind: 'OngoingEffectsApplied', roundId: 2 } }];
  p.draw();
  assert.match(p.nodes['phase-notice-changes'].textContent, /Ward 2 · new 2r/);
  assert.match(p.nodes['phase-notice-changes'].textContent, /Aura · ∞/);
  assert.equal(p.nodes['phase-notice-next'].hidden, true);
});

test('the persistent phase guide distinguishes simultaneous speeds from sequential spell revelation', () => {
  const p = page(); p.view.board.subPhase = 'Speed'; p.draw();
  assert.match(p.nodes['phase-round'].textContent, /Round 1 \/ 16/);
  assert.match(p.nodes['phase-reminder'].textContent, /All tempos reveal together/);
  assert.match(p.nodes['phase-reminder'].textContent, /Instinct acts before Precision; only Precision can crit/);
  assert.equal(p.nodes['phase-current'].textContent, 'Command · Tempo');
  assert.equal(p.nodes['phase-steps'].children[2].attributes['aria-current'], 'step');
  p.view.board.subPhase = 'Activation'; p.draw();
  assert.match(p.nodes['phase-reminder'].textContent, /chooses targets, and it resolves at once/);
  assert.equal(p.nodes['phase-steps'].children[5].attributes['aria-current'], 'step');
  p.view.board.phase = 'StartOfRound'; p.draw();
  assert.equal(p.nodes['phase-steps'].children[0].attributes['aria-current'], 'step');
  assert.equal(p.nodes['phase-current'].textContent, 'Round start');
});

test('the round flow reads Round start, Command, Combat and Round end, each step under its phase', () => {
  const p = page(); p.view.board.subPhase = 'Cleanup'; p.draw();
  const steps = p.nodes['phase-steps'].children;
  assert.deepEqual(steps.map(step => step.textContent), ['Round start', 'Command: Evolve', 'Tempo', 'Tie order', 'Combat: Spells', 'Activation', 'Round end: Cleanup']);
  assert.deepEqual([...new Set(steps.map(step => step.dataset.phase))], ['Round start', 'Command', 'Combat', 'Round end']);
  assert.equal(p.nodes['phase-current'].textContent, 'Round end · Cleanup');
});

test('turn order labels distinguish creature identity, play position and initiative', () => {
  const p = page(); p.view.board.timeline = [{ creature: 2, initiative: 8, speed: 'Quick' }, { creature: 1, initiative: 11, speed: 'Standard' }]; p.draw();
  assert.equal(p.nodes.timeline.children[0].children[1].children[0].attributes['aria-label'], 'Turn 1, Creature 2, Instinct, initiative 8');
  assert.equal(p.nodes.timeline.children[1].children[1].children[0].attributes['aria-label'], 'Turn 2, Creature 1, Precision, initiative 11');
  assert.match(p.nodes.allies.textContent, /Creature 1/);
  assert.doesNotMatch(p.nodes.allies.textContent, /First/);
});

test('spell faces display host-provided effect cues and the exact critical reminder without guessing from names', () => {
  const p = page();
  p.state.cards.set('one', { id: 'one', name: 'A neutral title', cues: [{ tone: 'harm', label: 'Impact' }, { tone: 'critical', label: 'Critical' }], criticalNote: 'The host critical rule.' }); p.draw();
  assert.match(held(p).children[0].textContent, /↘ Impact/);
  assert.match(held(p).children[0].textContent, /✦ Critical/);
  assert.match(held(p).children[0].textContent, /The host critical rule/);
  assert.doesNotMatch(held(p).children[1].textContent, /✦/);
});

test('desktop turn guidance keeps the battlefield in view alongside planning', () => {
  const p = page(); p.context.innerWidth = 1280; p.context.innerHeight = 720; p.draw();
  assert.equal(p.nodes.board.scrolledIntoView, true);
  assert.equal(p.nodes.planning.scrolledIntoView, undefined);
});

test('the acting creature appears first in the planning spellbook with its context', () => {
  const p = page(); p.view.board.allies.push({ id: 3, name: 'Third', health: 12, maxHealth: 20, energy: 5, knownSpells: ['two'] });
  p.view.waitingFor = 'Speed'; p.view.waitingCreature = 3; p.view.options = { speed: {} }; p.draw();
  assert.match(p.nodes['own-hand'].children[0].children[0].textContent, /Creature 3/);
  assert.match(p.nodes['decision-context'].textContent, /12\/20 HP · 5 energy/);
  assert.equal(p.nodes.asking.textContent, 'Creature 3 · choose tempo');
});

test('arrows switch the evolution creature and move into its offered spells without submitting', () => {
  const p = page(); p.view.waitingFor = 'Evolution';
  p.view.options = { evolution: { creatures: [{ creature: 1, availableTiers: ['tier:one:v1'] }, { creature: 3, availableTiers: ['tier:two:v1'] }] } }; p.draw();
  p.context.keyboardDecision(p.state, keyEvent('ArrowRight'));
  assert.equal(p.state.evolving, 3); assert.equal(p.document.activeElement.dataset.focus, 'evolve-3');
  p.context.keyboardDecision(p.state, keyEvent('ArrowDown'));
  assert.equal(p.document.activeElement.dataset.focus, 'evolve-package-3-tier:two:v1'); assert.equal(p.state.sending, false);
  p.context.keyboardDecision(p.state, keyEvent('ArrowUp'));
  assert.equal(p.document.activeElement.dataset.focus, 'evolve-3');
});

test('arrows focus spell and target controls without selecting or casting them', () => {
  const p = page(); p.draw();
  p.context.keyboardDecision(p.state, keyEvent('ArrowRight'));
  assert.equal(p.document.activeElement.dataset.focus, 'card-1-one');
  p.context.keyboardDecision(p.state, keyEvent('ArrowRight'));
  assert.equal(p.document.activeElement.dataset.focus, 'card-1-two');
  assert.equal(p.state.chosen, null); assert.equal(p.state.sending, false);
  p.view.waitingFor = 'Target'; p.view.waitingAsked++;
  p.view.options = { target: { legalTargets: { candidates: [1, 2], minTargets: 1, maxTargets: 1 } } }; p.draw();
  p.context.keyboardDecision(p.state, keyEvent('ArrowRight'));
  assert.match(p.document.activeElement.dataset.focus, /^target-/); assert.equal(p.state.picked.length, 0);
});

test('vertical arrow navigation chooses the closest card in the next visual row', () => {
  const p = page(); const nodes = [new Element(), new Element(), new Element(), new Element()];
  nodes.forEach((node, index) => { node.getBoundingClientRect = () => ({ left: index % 2 * 200, top: Math.floor(index / 2) * 300, width: 180 }); });
  assert.equal(p.context.arrowNeighbour(nodes, nodes[1], 'ArrowDown'), nodes[3]);
  assert.equal(p.context.arrowNeighbour(nodes, nodes[2], 'ArrowUp'), nodes[0]);
});

test('left and right traverse choices when a narrow layout has only one item per row', () => {
  const p = page(); const nodes = [new Element(), new Element()];
  nodes.forEach((node, index) => { node.getBoundingClientRect = () => ({ left: 0, top: index * 150, width: 300 }); });
  assert.equal(p.context.arrowNeighbour(nodes, nodes[0], 'ArrowRight'), nodes[1]);
  assert.equal(p.context.arrowNeighbour(nodes, nodes[1], 'ArrowLeft'), nodes[0]);
});

test('phase notices survive selection redraws, expire once, and announce only real phase changes', () => {
  const p = page(); p.draw();
  const timer = p.state.phaseTimer;
  assert.match(p.nodes['phase-notice-title'].textContent, /Spells/);
  p.state.chosen = 'one'; p.draw(); p.view.waitingAsked++; p.draw();
  assert.equal(p.state.phaseTimer, timer);
  p.timers.get(timer)();
  assert.equal(p.nodes['phase-notice'].hidden, true);
  p.view.waitingAsked++; p.draw();
  assert.equal(p.nodes['phase-notice'].hidden, true);
  p.view.board.subPhase = 'Activation'; p.draw();
  assert.match(p.nodes['phase-notice-title'].textContent, /Combat/);
  assert.equal(p.nodes['phase-notice'].hidden, false);
  assert.equal(p.timers.has(timer), false);
});

test('upkeep remains readable after a skipped automatic phase and after the notice fades', () => {
  const p = page(); p.context.setupPhaseControls(p.state); p.draw();
  p.state.catalogue.rules.energyPerRound = 3;
  p.view.board.roundNumber = 2; p.view.board.subPhase = 'Evolution';
  p.view.roundEvents = [{ sequence: 40, round: 2, event: { kind: 'OngoingEffectsApplied', roundId: 2,
    regenerationTicks: [{ creature: 1, healed: 2 }], bleedTicks: [{ creature: 2, damage: 1 }] } }];
  p.draw();
  assert.match(p.nodes['phase-notice-title'].textContent, /Round 2 begins/);
  assert.equal(p.nodes['phase-notice'].dataset.kind, 'round');
  assert.match(p.nodes['phase-notice-detail'].textContent, /\+3 ϟ.*Healing over time/);
  assert.match(p.nodes['upkeep-energy'].textContent, /\+3 ϟ/);
  assert.match(p.nodes['upkeep-effects'].textContent, /1\+2 ♥/);
  assert.match(p.nodes['upkeep-effects'].textContent, /2−1 ♥/);
  p.nodes.upkeep.open = true;
  p.nodes['phase-notice-close'].click(); p.view.waitingAsked++; p.draw();
  assert.equal(p.nodes.upkeep.open, true);
  assert.equal(p.nodes.upkeep.hidden, false);
  p.context.keyboardDecision(p.state, { key: 'Escape', preventDefault() {} });
  assert.equal(p.nodes.upkeep.open, false);
  p.nodes.upkeep.open = true;
  p.view.board.roundNumber = 3; p.draw();
  assert.equal(p.nodes.upkeep.open, false);
  assert.equal(p.nodes.upkeep.hidden, true);
});

test('handover hides and cancels the old notice before the other seat sees the table', () => {
  const p = page(); p.draw(); const timer = p.state.phaseTimer;
  p.current.seat = 'player2'; p.draw();
  assert.equal(p.nodes['phase-notice'].hidden, true);
  assert.equal(p.timers.has(timer), false);
  p.state.holder = 'player2'; p.draw();
  assert.equal(p.nodes['phase-notice'].hidden, false);
});

test('the account\'s less motion keeps the phase announcement without animating it, as the system\'s does', () => {
  const p = page(); let animated = false;
  p.context.document.documentElement.dataset.motion = 'less';
  p.nodes['phase-notice'].animate = () => { animated = true; };
  p.draw();
  assert.equal(animated, false);
  assert.equal(p.nodes['phase-notice'].hidden, false);
});

test('reduced motion keeps the phase announcement without animating it', () => {
  const p = page(); let animated = false;
  p.context.matchMedia = () => ({ matches: true });
  p.nodes['phase-notice'].animate = () => { animated = true; };
  p.draw();
  assert.equal(animated, false);
  assert.equal(p.nodes['phase-notice'].hidden, false);
});

test('spell stats label cast cost and crit without reviving retired spell initiative', () => {
  const p = page(); p.state.cards.set('one', { name: 'Probe', cost: 0, initiative: 2, critical: '35%', criticalThreshold: 14 });
  const parts = p.context.cardParts(p.state, 'one');
  assert.match(parts[0].textContent, /ϟ 0Energy/);
  assert.doesNotMatch(parts[2].textContent, /Initiative|On unlock/);
  assert.match(parts[2].textContent, /Crit chance35%Precision only$/);
  p.state.cards.set('one', { name: 'Unknown stats' });
  const missing = p.context.cardParts(p.state, 'one');
  assert.equal(missing[0].children.length, 1);
  assert.equal(missing[2].children.length, 0);
});

test('targeting names the actual host cursor separately from creature identity in both headers', () => {
  const p = page(); p.view.waitingFor = 'Target'; p.view.board.subPhase = 'Activation';
  p.view.board.timeline = [4, 5, 1, 3, 6, 2].map(creature => ({ creature, speed: 'Standard' }));
  p.view.board.activationCursor = 2;
  p.view.options = { target: { actor: 1, spell: 'two', legalTargets: { candidates: [2], minTargets: 1, maxTargets: 1 } } };
  p.draw();
  assert.equal(p.nodes['decision-phase'].textContent, 'Targeting');
  assert.equal(p.nodes['decision-turn'].textContent, 'Turn 3 of 6 · Precision');
  assert.equal(p.nodes['phase-current'].textContent, 'Combat · Activation');
  assert.equal(p.nodes['phase-turn'].textContent, 'Turn 3 of 6 · Creature 1');
  p.view.board.activationCursor = 6; p.draw();
  assert.equal(p.nodes['decision-turn'].hidden, true);
  assert.equal(p.nodes['phase-turn'].textContent, '');
});

test('announcements last longer, pause while reading and can be kept open', () => {
  const p = page(); p.context.setupPhaseControls(p.state); p.draw();
  assert.equal(p.delays.get(p.state.phaseTimer), 6000);
  p.nodes['phase-notice'].events.mouseenter();
  assert.equal(p.timers.has(p.state.phaseTimer), false);
  p.nodes['phase-notice'].events.mouseleave();
  assert.equal(p.timers.has(p.state.phaseTimer), true);
  p.nodes['phase-notice-pin'].click();
  assert.equal(p.state.noticePinned, true);
  assert.equal(p.timers.has(p.state.phaseTimer), false);
  p.nodes['phase-notice'].events.mouseleave();
  assert.equal(p.timers.has(p.state.phaseTimer), false);
  p.nodes['phase-notice-close'].click();
  assert.equal(p.nodes['phase-notice'].hidden, true);
  p.view.board.roundNumber++; p.draw();
  assert.equal(p.delays.get(p.state.phaseTimer), 8000);
});

test('announcement history is bounded, separate per seat, and replays without changing current decisions', () => {
  const p = page(); p.draw(); p.state.chosen = 'one'; p.draw();
  assert.equal(p.state.announcements.get('player1').length, 1);
  p.view.board.subPhase = 'Activation'; p.draw();
  p.nodes['announcement-list'].children[2].children[0].click();
  assert.match(p.nodes['phase-notice-context'].textContent, /Earlier announcement/);
  assert.match(p.nodes['phase-notice-title'].textContent, /Spells/);
  assert.equal(p.nodes['phase-current'].textContent, 'Combat · Activation');
  assert.equal(p.state.chosen, 'one');
  assert.equal(p.state.noticePinned, true);
  assert.equal(p.timers.has(p.state.phaseTimer), false);
  for (let round = 2; round <= 16; round++) { p.view.board.roundNumber = round; p.draw(); }
  assert.equal(p.state.announcements.get('player1').length, 12);
  p.current.seat = 'player2'; p.draw();
  assert.equal(p.nodes.table.hidden, true);
  p.state.holder = 'player2'; p.draw();
  assert.equal(p.nodes['announcement-list'].children.length, 2);
  assert.equal(p.state.announcements.get('player1').length, 12);
});

test('own battlefield cards track draft, private declaration, pending targets and public confirmation', () => {
  const p = page(); p.draw(); p.state.chosen = 'one'; p.draw();
  assert.match(p.nodes.allies.textContent, /Not declaredFirst cardNo targets chosen yet/);
  p.view.board.intents = [{ actor: 1, spell: 'one' }, { actor: 2, spell: 'two' }];
  p.view.waitingAsked++; p.view.waitingFor = 'Target'; p.view.board.subPhase = 'Activation';
  p.view.options = { target: { actor: 1, spell: 'one', legalTargets: { candidates: [2], minTargets: 1, maxTargets: 1 } } }; p.draw();
  assert.match(p.nodes.allies.textContent, /Not revealedFirst cardNo targets chosen yet/);
  assert.doesNotMatch(p.nodes.enemies.textContent, /Second card/);
  p.state.picked = [2]; p.draw();
  assert.match(p.nodes.allies.textContent, /Selecting → Creature 2 · not confirmed/);
  p.view.board.revealedActions = [{ actor: 1, spell: 'one', targets: [2] }]; p.draw();
  assert.match(p.nodes.allies.textContent, /RevealedFirst card→ Creature 2/);
  assert.doesNotMatch(p.nodes.allies.textContent, /Not revealed|not confirmed|No targets chosen/);
  p.view.board.roundNumber++; p.view.board.intents = []; p.view.board.revealedActions = []; p.state.chosen = null; p.draw();
  assert.doesNotMatch(p.nodes.allies.textContent, /First card/);
});

function completedRound(round) {
  return [
    { sequence: 10, round, event: { kind: 'CombatActionResolved', roundId: round, resolution: { action: { actor: 1, spell: 'one', targets: [2] }, isCritical: true }, appliedOutcomes: [{ kind: 'DamageOutcome', target: 2, amount: 3 }] } },
    { sequence: 11, round, event: { kind: 'CombatActionResolved', roundId: round, resolution: { action: { actor: 2, spell: 'two', targets: [1] }, fizzled: true, fizzleReason: { message: 'Cannot act.' } }, appliedOutcomes: [] } },
    { sequence: 12, round: round + 1, event: { kind: 'RoundEnded', roundId: round } },
  ];
}

function stepOk(p) {
  p.nodes['combat-step-controls'].children[0].click();
}

function openReplay(p) {
  p.nodes['recap-actions'].children[0].children[0].click();
}

// Each action is shown as it resolves (ADR 0083), so the end of a round no longer plays them back; the recap
// replays them on demand, one at a time, and holds the next question until the player leaves it.
test('a completed round is not replayed on its own, and its recap replays one actual action at a time', async () => {
  const p = page(); const acknowledgements = []; const sent = [];
  p.current.transport.seat = async (_, drawn) => { acknowledgements.push(drawn); return { ok: true }; };
  p.current.transport.decide = async body => { sent.push(body); return { ok: true }; };
  p.draw();
  p.view.board.roundNumber = 2; p.view.waitingAsked = 2; p.view.roundEvents = completedRound(1); p.draw();
  assert.equal(p.state.playback ?? null, null);
  assert.equal(p.nodes.planning.hidden, false);
  // The opponent's last action of the round is read first, and the next question is only acknowledged after it.
  assert.deepEqual(acknowledgements, [1]);
  stepOk(p);
  assert.deepEqual(acknowledgements, [1, 2]);
  openReplay(p);
  assert.equal(p.state.playback.index, 0);
  assert.equal(p.nodes.planning.hidden, true);
  assert.equal(p.nodes.playback.hidden, false);
  assert.equal(p.nodes['phase-current'].textContent, 'Round replay');
  assert.match(p.nodes['playback-action'].textContent, /First cardCritical/);
  assert.match(p.nodes['playback-action'].textContent, /Damage 3 → Creature 2/);
  assert.match(p.nodes.allies.children[0].className, /replay-caster/);
  assert.match(p.nodes.enemies.children[0].className, /replay-target/);
  await p.context.submit(p.state, p.current, { kind: 'Intent', spell: 'one' });
  assert.deepEqual(sent, []);
  p.nodes['playback-controls'].children[1].click();
  assert.match(p.nodes['playback-action'].textContent, /Second cardFizzled/);
  assert.match(p.nodes['playback-action'].textContent, /Cannot act/);
  p.view.feedNext = 100; p.draw();
  assert.equal(p.state.playback.index, 1);
  p.nodes['playback-controls'].children[0].click();
  assert.equal(p.state.playback.index, 0);
  p.nodes['playback-controls'].children[2].click();
  assert.equal(p.state.playback, null);
  assert.equal(p.nodes.planning.hidden, false);
  assert.deepEqual(sent, []);
  p.draw(); assert.equal(p.state.playback, null);
});

// The page keeps only the last two rounds, so a finished match asks for its whole feed once, from its start.
function finishedMatch(p) {
  const feed = [...completedRound(1), ...completedRound(2).map(entry => ({ ...entry, sequence: entry.sequence + 10 }))];
  const asked = [];
  // An acknowledgement of a drawn question goes through the same call; only the fetches are counted.
  p.current.transport.seat = async (since, drawn) => { if (drawn === undefined) asked.push(since); return { ok: true, body: { ...p.view, feed } }; };
  Object.assign(p.view, { over: true, waitingFor: null, outcome: { winner: 'player1', reason: 'Elimination' }, roundEvents: feed.slice(3) });
  p.view.board.roundNumber = 2;
  return asked;
}

test('a finished match offers a replay of every round from its result, asking the host for its feed once', async () => {
  const p = page(); const asked = finishedMatch(p); p.draw(); stepOk(p);

  assert.equal(p.nodes.choices.children[0].textContent, 'Replay the match action by action');
  await p.nodes.choices.children[0].click();
  assert.deepEqual(asked, [0]);
  assert.equal(p.state.playback.actions.length, 4);
  assert.equal(p.nodes['phase-current'].textContent, 'Match replay');
  assert.equal(p.nodes['playback-kind'].textContent, 'Match replay · action by action');
  assert.match(p.nodes['playback-count'].textContent, /Round 1 · action 1 of 4/);
  p.nodes['playback-controls'].children[1].click(); p.nodes['playback-controls'].children[1].click();
  assert.match(p.nodes['playback-count'].textContent, /Round 2 · action 3 of 4/);
  assert.equal(p.nodes['phase-round'].textContent, 'Round 2');
  p.nodes['playback-controls'].children[2].click();
  assert.equal(p.state.playback, null);
  assert.match(p.nodes.asking.textContent, /You win/);
  await p.nodes.choices.children[0].click();
  assert.deepEqual(asked, [0]);
});

test('a match replay jumps to the first action of the round chosen', async () => {
  const p = page(); finishedMatch(p); p.draw(); stepOk(p);
  await p.nodes.choices.children[0].click();

  const jump = p.nodes['playback-controls'].children[3];
  assert.deepEqual(jump.children.map(option => option.textContent), ['Round 1', 'Round 2']);
  jump.value = jump.children[1].value; jump.events.change();
  assert.equal(p.state.playback.index, 2);
  assert.match(p.nodes['playback-count'].textContent, /Round 2 · action 3 of 4/);
});

test('a match replay the host cannot be reached for says so and opens nothing', async () => {
  const p = page(); finishedMatch(p); p.draw(); stepOk(p);
  p.current.transport.seat = async () => { throw new TypeError('Failed to fetch'); };

  await p.nodes.choices.children[0].click();

  assert.equal(p.state.playback ?? null, null);
  assert.equal(p.state.matchFeed, undefined);
});

test('a match replay reads a round upkeep and the packages it revealed before its casts', async () => {
  const p = page(); finishedMatch(p); p.draw(); stepOk(p);
  const feed = [
    { sequence: 1, round: 2, event: { kind: 'OngoingEffectsApplied', roundId: 2, bleedTicks: [{ creature: 1, damage: 2 }] } },
    { sequence: 2, round: 2, event: { kind: 'PurchasesRevealed', roundId: 2, choices: [{ creature: 2, tier: 'tier:one:v1' }] } },
    ...completedRound(2),
  ];
  p.current.transport.seat = async () => ({ ok: true, body: { ...p.view, feed } });

  await p.nodes.choices.children[0].click();
  assert.equal(p.nodes['playback-title'].textContent, 'Round 2 · Start');
  assert.match(p.nodes['playback-action'].textContent, /Creature 1 · yoursOngoing damage −2 HP/);
  p.nodes['playback-controls'].children[1].click();
  assert.equal(p.nodes['playback-title'].textContent, 'Round 2 · mutations acquired');
  assert.match(p.nodes['playback-action'].textContent, /Creature 2 · opponentFirst package/);
  p.nodes['playback-controls'].children[1].click();
  assert.match(p.nodes['playback-action'].textContent, /First card/);
});

test('a replay opened from the admin names the winner rather than saying you', () => {
  const p = page(); finishedMatch(p); p.view.replay = true; p.draw(); stepOk(p);

  assert.equal(p.nodes.asking.textContent, 'Player 1 wins · the last team standing.');
});

test('a replay the host refuses forgets no seat this browser saved, and says why', async () => {
  const p = page(); p.state.replaying = true;
  p.current.transport.seat = async () => ({ status: 403, ok: false, body: { message: 'The panel carries the operator\'s token.' } });

  await p.context.poll(p.state);

  assert.equal(p.state.seats.length, 1);
  assert.match(p.nodes.phase.textContent, /operator's token/);
});

test('a round replay names one round and offers no jump between rounds', () => {
  const p = page(); p.view.roundEvents = completedRound(1); p.view.board.roundNumber = 2; p.draw();
  openReplay(p);

  assert.equal(p.nodes['playback-controls'].children.length, 3);
  assert.match(p.nodes['playback-count'].textContent, /^Action 1 of 2/);
});

test('the action resolved last is shown in the round bar and battlefield until combat moves on', () => {
  const p = page(); p.view.waitingFor = null; p.view.board.subPhase = 'Activation'; p.view.board.activationCursor = 1;
  p.view.board.timeline = [{ creature: 1, speed: 'Standard' }, { creature: 2, speed: 'Standard' }];
  p.view.roundEvents = [completedRound(1)[0]];
  p.view.roundEvents[0].event.frame = { before: [{ ...p.view.board.enemies[0], health: 13 }], after: [], timeline: p.view.board.timeline, rollOffs: [] };
  p.draw();
  assert.equal(p.state.playback ?? null, null);
  assert.match(p.nodes['combat-line'].textContent, /First card/);
  assert.match(p.nodes.allies.children[0].className, /replay-caster/);
  assert.match(p.nodes.enemies.children[0].className, /replay-target/);
  assert.match(p.nodes.enemies.textContent, /HP 13 → 10/);
  p.view.board.subPhase = 'Cleanup'; p.draw();
  assert.equal(p.nodes['combat-line'].hidden, true);
  assert.doesNotMatch(p.nodes.allies.children[0].className, /replay-caster/);
});

test('the next decision keeps the round bar and recap available without another resolved-action box', async () => {
  const p = page(); p.view.waitingFor = 'Intent'; p.view.board.subPhase = 'Activation';
  p.current.transport.decide = async () => ({ ok: true });
  p.view.roundEvents = completedRound(1).slice(0, 2); p.draw();
  stepOk(p);
  assert.match(p.nodes['combat-line'].textContent, /Second card/);
  assert.equal(p.nodes['live-action'], undefined);
  await p.context.submit(p.state, p.current, { kind: 'Intent', spell: 'one' });
  p.draw();
  assert.equal(p.nodes['combat-step'].hidden, true);
});

test('loading an old recap does not auto replay it, but its replay button is available after a skip', () => {
  const p = page(); p.view.roundEvents = completedRound(1); p.view.board.roundNumber = 2; p.draw();
  assert.equal(p.state.playback, undefined);
  p.nodes['recap-actions'].children[0].children[0].click();
  assert.equal(p.state.playback.round, 1);
  assert.match(p.nodes['playback-controls'].textContent, /Skip to round 2/);
  p.context.movePlayback(p.state, 1); p.context.movePlayback(p.state, 1);
  assert.equal(p.state.playback, null);
  assert.equal(p.nodes.playback.hidden, true);
});

function framedRound(p) {
  const entries = completedRound(1);
  const before = [
    { ...p.view.board.allies[0], health: 17, energy: 4, currentInitiative: 8, totalDefense: 1, conditions: [], isAlive: true },
    { ...p.view.board.enemies[0], health: 3, energy: 2, conditions: [], isAlive: true },
  ];
  const after = [{ ...before[0], health: 20, energy: 2 }, { ...before[1], health: 0, isAlive: false }];
  const timeline = [{ creature: 1, owner: 'Player1', speed: 'Standard', initiative: 8 }, { creature: 2, owner: 'Player2', speed: 'Standard', initiative: 5 }];
  entries[0].event.frame = { before, after, timeline, rollOffs: [{ creature: 1, rolls: [19] }] };
  entries[0].event.appliedOutcomes.push({ kind: 'HealOutcome', target: 1, amount: 3, onCaster: true });
  entries[1].event.frame = { before: after, after, timeline, rollOffs: [] };
  return entries;
}

test('recorded frames rewind stats, death, timeline and energy without replacing live state', async () => {
  const p = page(); const sent = []; p.current.transport.decide = async body => { sent.push(body); return { ok: true }; };
  p.draw(); p.view.roundEvents = framedRound(p); p.view.board.roundNumber = 2; p.view.board.allies[0].energy = 6;
  const live = JSON.stringify(p.view.board); p.draw(); openReplay(p);
  assert.equal(p.state.playback.stage, 'before');
  assert.match(p.nodes.allies.textContent, /17\/20 HP/);
  assert.match(p.nodes.enemies.textContent, /3\/20 HP/);
  assert.doesNotMatch(p.nodes['playback-action'].textContent, /Damage 3|Heal 3|Critical/);
  assert.match(p.nodes.timeline.textContent, /Tie settled at random/); assert.doesNotMatch(p.nodes.timeline.textContent, /d20|19/);
  assert.match(p.nodes['playback-board-note'].textContent, /Before action 1/);
  assert.equal(p.nodes['playback-controls'].children[0].disabled, true);

  p.nodes['playback-controls'].children[1].click();
  assert.equal(p.state.playback.stage, 'after');
  assert.match(p.nodes.allies.textContent, /20\/20 HP/);
  assert.match(p.nodes.allies.textContent, /HP 17 → 20Energy 4 → 2/);
  assert.match(p.nodes.enemies.textContent, /HP 3 → 0/);
  assert.match(p.nodes.enemies.children[0].className, /dead/);
  assert.match(p.nodes['playback-action'].textContent, /Heal 3 · caster/);
  assert.equal(p.nodes['playback-controls'].children[0].disabled, false);
  p.view.feedNext = 100; p.draw(); assert.equal(p.state.playback.stage, 'after');
  p.context.movePlayback(p.state, -1);
  assert.match(p.nodes.enemies.textContent, /3\/20 HP/);
  assert.doesNotMatch(p.nodes.enemies.children[0].className, /dead/);
  p.context.movePlayback(p.state, 1); p.context.movePlayback(p.state, 1);
  assert.equal(p.state.playback.index, 1); assert.equal(p.state.playback.stage, 'before');
  p.context.movePlayback(p.state, -1);
  assert.equal(p.state.playback.index, 0); assert.equal(p.state.playback.stage, 'after');
  p.context.movePlayback(p.state, 1); p.context.movePlayback(p.state, 1);
  assert.match(p.nodes['playback-action'].textContent, /Fizzled/);
  assert.doesNotMatch(p.nodes.allies.textContent, /HP 17 →/);
  await p.context.submit(p.state, p.current, { kind: 'Intent', spell: 'one' });
  assert.equal(sent.length, 0); assert.equal(JSON.stringify(p.view.board), live);
  p.context.movePlayback(p.state, 1);
  assert.equal(p.state.playback, null);
  stepOk(p);
  assert.equal(p.nodes.allies.children[0].children[2].children[0].children[0].textContent, '6');
  assert.equal(p.nodes.timeline.textContent, '');
});

test('replay shows recorded conditions and spellbooks and skip restores the next round', () => {
  const p = page(); p.draw(); const entries = framedRound(p);
  entries[0].event.frame.after[0] = { ...entries[0].event.frame.after[0], isStunned: true, totalDefense: 3,
    conditions: [{ effect: { kind: 'Stun', duration: { rounds: 1 } }, remainingRounds: 1, isFresh: true }], knownSpells: ['one'] };
  p.view.roundEvents = entries; p.view.board.roundNumber = 2; p.draw(); openReplay(p);
  p.context.movePlayback(p.state, 1);
  assert.match(p.nodes.allies.textContent, /stunned/);
  assert.match(p.nodes.allies.textContent, /Defense 1 → 3/);
  assert.doesNotMatch(p.nodes['own-hand'].textContent, /Second card/);
  p.context.keyboardDecision(p.state, keyEvent('ArrowLeft'));
  assert.doesNotMatch(p.nodes.allies.textContent, /stunned/);
  p.context.keyboardDecision(p.state, keyEvent('Escape'));
  assert.equal(p.state.playback, null);
  // The opponent's last action of round 1 is still to read, over that round's spellbook; its OK is round 2.
  assert.doesNotMatch(p.nodes['own-hand'].textContent, /Second card/);
  stepOk(p);
  assert.match(p.nodes['own-hand'].textContent, /Second card/);
});

test('end-of-match replay uses results controls and hotseat fences keep the review hidden', () => {
  const p = page(); p.draw(); p.view.over = true; p.view.waitingFor = null;
  p.view.roundEvents = completedRound(1); p.draw(); openReplay(p);
  assert.match(p.nodes['playback-controls'].textContent, /Skip to results/);
  p.context.movePlayback(p.state, 1);
  assert.match(p.nodes['playback-controls'].textContent, /Match results/);
  p.view.over = false; p.view.waitingFor = 'Intent'; p.current.seat = 'player2'; p.draw();
  assert.equal(p.nodes.table.hidden, true);
  p.state.holder = 'player2'; p.draw();
  assert.equal(p.state.playback, null);
  assert.equal(p.nodes.playback.hidden, true);
});

// The rule line is how a deck and a screen are checked to be the same game (ADR 0054), so a value that changes
// play has to reach it. Two schedules with the same interval and a different first round are two games.
test('the rule line separates schedules that share an interval but not their first opportunity', () => {
  const p = page();
  const rules = { teamSize: 3, energyPerRound: 2, evolutionPicksPerOpportunity: 2, roundCap: 30, criticalMultiplier: 2 };

  const odd = p.context.ruleLine({ contentHash: 'abcdef012345', rules: { ...rules, firstEvolutionRound: 1, evolutionInterval: 2 } });
  const even = p.context.ruleLine({ contentHash: 'abcdef012345', rules: { ...rules, firstEvolutionRound: 2, evolutionInterval: 2 } });
  const each = p.context.ruleLine({ contentHash: 'abcdef012345', rules: { ...rules, firstEvolutionRound: 3, evolutionInterval: 1 } });

  assert.match(odd, /2 picks every 2 rounds from round 1/);
  assert.match(even, /2 picks every 2 rounds from round 2/);
  assert.match(each, /2 picks every round from round 3/);
  assert.notEqual(odd, even);
});

test('a purchased creature leaves the offer list and the atlas cannot buy again during this opportunity', async () => {
  const p = page(); talentFixture(p); const sent = [];
  p.view.waitingFor = 'Evolution'; p.view.waitingCreature = null;
  p.view.options = { evolution: { remainingPicks: 2, creatures: [{ creature: 1, availableTiers: ['tier:one:v1'] }, { creature: 3, availableTiers: ['tier:one:v1'] }] } };
  p.state.inspectClass = 'tier:one:v1';
  p.current.transport.decide = async decision => { sent.push(decision); return { ok: true }; }; p.draw();
  const old = unlocks(p)[0];
  p.view.board.allies[0].acquiredTiers = ['tier:one:v1'];
  p.view.board.evolutionChoices = [{ creature: 1, tier: 'tier:one:v1' }];
  p.view.options.evolution = { remainingPicks: 1, creatures: [{ creature: 3, availableTiers: ['tier:one:v1'] }] };
  p.view.waitingAsked++; p.draw();
  assert.match(p.nodes.asking.textContent, /Creature 3/);
  assert.match(p.nodes['evolution-budget'].textContent, /1 \/ 2 team picks remaining/);
  p.state.inspectCreature = 1; p.state.inspectClass = 'tier:two:v1'; p.draw();
  assert.equal(unlocks(p).length, 0);
  await old.click(); assert.equal(sent.length, 0);
});

test('a capped opportunity and the next evolution round use the host projections', () => {
  const p = page(); p.view.waitingFor = 'Evolution'; p.state.catalogue.rules.evolutionPicksPerOpportunity = 2;
  p.view.options = { evolution: { remainingPicks: 1, creatures: [{ creature: 1, availableTiers: ['tier:one:v1'] }] } }; p.draw();
  assert.match(p.nodes['evolution-budget'].textContent, /1 \/ 1 team picks remaining/);
  p.view.waitingFor = 'Speed'; p.view.board.subPhase = 'Speed'; p.view.board.roundNumber = 2;
  p.view.board.nextEvolutionRound = 3; p.draw();
  assert.match(p.nodes['phase-reminder'].textContent, /Next mutation round: 3\./);
});

test('tie order shows rolls, supports arrow focus and number choices, then submits the order exactly once', async () => {
  const p = page(); const sent = []; p.view.waitingFor = 'TieOrder'; p.view.waitingCreature = null;
  p.view.board.subPhase = 'TieOrder';
  p.view.board.timeline = [{ creature: 1, owner: 'player1', initiative: 8, speed: 'Quick' }, { creature: 2, owner: 'player2', initiative: 8, speed: 'Quick' }, { creature: 3, owner: 'player1', initiative: 8, speed: 'Quick' }];
  p.view.board.rollOffs = [{ creature: 1, rolls: [12, 19] }];
  p.view.options = { tieOrder: { ties: [[1, 3]] } };
  p.current.transport.decide = async decision => { sent.push(decision); return { ok: true }; }; p.draw();
  assert.match(p.nodes.timeline.textContent, /Tie settled at random/); assert.doesNotMatch(p.nodes.timeline.textContent, /d20|12 → 19/);
  assert.equal(p.nodes['phase-current'].textContent, 'Command · Tie order');
  assert.equal(p.nodes['decision-phase'].textContent, 'Order tied creatures');
  p.context.keyboardDecision(p.state, keyEvent('ArrowRight'));
  assert.equal(p.document.activeElement.dataset.focus, 'tie-1');
  await p.context.keyboardDecision(p.state, keyEvent('2'));
  assert.equal(sent.length, 0); assert.deepEqual([...p.state.ordered], [3]);
  assert.match(p.nodes.choices.textContent, /creature 3 → creature 1/);
  await p.context.keyboardDecision(p.state, keyEvent('Enter'));
  assert.equal(sent.length, 1); assert.deepEqual([...sent[0].order], [3, 1]);
  assert.equal(sent[0].kind, 'TieOrder');
});

test('a stale or handed-over tie control cannot submit or change a later question', async () => {
  const p = page(); const sent = []; p.view.waitingFor = 'TieOrder'; p.view.options = { tieOrder: { ties: [[1, 3]] } };
  p.current.transport.decide = async decision => { sent.push(decision); return { ok: true }; }; p.draw();
  const controls = p.nodes.choices.querySelectorAll('[data-focus]');
  p.state.views = p.state.rawViews = [{ ...p.current, view: { ...p.view, waitingAsked: 2 } }]; p.draw();
  await controls.find(node => node.dataset.focus === 'tie-keep').click();
  controls.find(node => node.dataset.focus === 'tie-3').click();
  assert.equal(sent.length, 0); assert.deepEqual([...p.state.ordered], []);
  p.state.holder = null; p.draw();
  await p.context.keyboardDecision(p.state, keyEvent('1'));
  assert.deepEqual([...p.state.ordered], []);
});

// ADR 0083: an opponent's action resolves the moment its owner confirms targets, so several can land between two
// decisions of a person. Each is read before the seat's next question, with the battlefield marking what it did.
function opponentAction(sequence, amount, round = 1) {
  return { sequence, round, event: { kind: 'CombatActionResolved', roundId: round, resolution: { action: { actor: 2, spell: 'two', targets: [1] } },
    appliedOutcomes: [{ kind: 'DamageOutcome', target: 1, amount }] } };
}

test("opponent actions hold the next question, one OK each, and the question is acknowledged after the last", () => {
  const p = page(); const acknowledgements = [];
  p.current.transport.seat = async (_, drawn) => { acknowledgements.push(drawn); return { ok: true }; };
  p.view.waitingFor = 'Target'; p.view.board.subPhase = 'Activation';
  p.view.options = { target: { actor: 1, spell: 'one', legalTargets: { candidates: [2], minTargets: 1, maxTargets: 1 } } };
  p.draw();
  p.view.waitingAsked = 2; p.view.roundEvents = [opponentAction(30, 4), opponentAction(31, 2)]; p.draw();
  assert.equal(p.nodes['combat-step'].hidden, false);
  assert.match(p.nodes['combat-step-count'].textContent, /opponent action · 2 to read/);
  assert.match(p.nodes['combat-step-action'].textContent, /Second card.*Damage 4 → Creature 1/);
  assert.equal(p.nodes['combat-line'].textContent, 'Creature 2 (opponent) · Second card → Creature 1 · Damage 4 → Creature 1');
  assert.equal(p.nodes['combat-line'].dataset.pending, 'true');
  assert.equal(p.nodes.choices.children.length, 0);
  assert.match(p.nodes.enemies.children[0].className, /replay-caster/);
  assert.match(p.nodes.allies.children[0].className, /replay-target/);
  assert.doesNotMatch(p.nodes['mini-enemies'].children[0].className, /legal/);
  p.context.pick(p.state, p.current, 2);
  assert.deepEqual([...p.state.picked], []);
  assert.deepEqual(acknowledgements, [1]);

  p.nodes['combat-step-controls'].children[0].click();
  assert.match(p.nodes['combat-step-action'].textContent, /Damage 2/);
  assert.doesNotMatch(p.nodes['combat-step-count'].textContent, /to read/);
  assert.equal(p.nodes['combat-step-controls'].children[0].textContent, 'OK · your move →');
  p.nodes['combat-step-controls'].children[0].click();
  assert.equal(p.nodes['combat-step'].hidden, true);
  assert.deepEqual(acknowledgements, [1, 2]);
  assert.ok(p.nodes.choices.children.length > 0);
  assert.equal(p.nodes['combat-line'].dataset.pending, 'false');
});

test("the seat's own action is shown in the round bar and never held", () => {
  const p = page(); p.view.waitingFor = null; p.view.board.subPhase = 'Activation';
  p.view.roundEvents = [opponentAction(28, 3), { ...completedRound(1)[0], sequence: 29 }]; p.draw();
  assert.equal(p.nodes['combat-step'].hidden, true, 'an opponent action before the seat acted was read then');
  assert.match(p.nodes['combat-line'].textContent, /^Creature 1 \(yours\) · First card/);
  assert.equal(p.nodes['combat-line'].dataset.pending, 'false');
});

test('Skip all reads past every opponent action, and Enter and Escape step from the keyboard', () => {
  const p = page(); p.draw();
  p.view.roundEvents = [opponentAction(30, 4), opponentAction(31, 2), opponentAction(32, 1)]; p.draw();
  p.context.keyboardDecision(p.state, keyEvent('1'));
  assert.equal(p.state.chosen, null, 'a number never picks a card while an action is read');
  p.context.keyboardDecision(p.state, keyEvent('Enter'));
  assert.match(p.nodes['combat-step-action'].textContent, /Damage 2/);
  assert.match(p.nodes['combat-step-controls'].textContent, /Skip all/);
  p.context.keyboardDecision(p.state, keyEvent('Escape'));
  assert.equal(p.nodes['combat-step'].hidden, true);
  p.view.roundEvents = [...p.view.roundEvents, opponentAction(33, 5), opponentAction(34, 6)]; p.draw();
  p.nodes['combat-step-controls'].children[2].click();
  assert.equal(p.nodes['combat-step'].hidden, true);
});

test('auto OKs the opponent actions of its round after a pause, and ends with the round', () => {
  const p = page(); p.draw();
  p.view.roundEvents = [opponentAction(30, 4), opponentAction(31, 2)]; p.draw();
  p.nodes['combat-step-controls'].children[1].click();
  assert.match(p.nodes['combat-step-action'].textContent, /Damage 2/, 'the action on screen is OK-ed at once');
  assert.match(p.nodes['combat-step-count'].textContent, /auto$/);
  assert.equal(p.nodes['combat-step-controls'].children[1].textContent, 'Stop auto');
  assert.equal(p.delays.get(p.state.stepTimer), 1400);
  p.draw();
  assert.equal(p.timers.size, 2, 'a redraw does not start a second pause');
  p.timers.get(p.state.stepTimer)();
  assert.equal(p.nodes['combat-step'].hidden, true);
  p.view.roundEvents = [...p.view.roundEvents, opponentAction(32, 1)]; p.draw();
  assert.equal(p.state.stepTimerFor, 32, 'a later action of the same round is OK-ed too');
  p.timers.get(p.state.stepTimer)();
  p.view.roundEvents = [...p.view.roundEvents, opponentAction(40, 1, 2)]; p.view.board.roundNumber = 2; p.draw();
  assert.equal(p.nodes['combat-step'].hidden, false);
  assert.equal(p.state.stepTimerFor, null, 'the next round is read by hand again');
});

test('muted pop-ups stay listed, hold for the rest of the match across a reload, and can be turned back on', () => {
  const p = page(); const kept = new Map();
  p.context.storage = { getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) };
  p.state.quietKey = 'token-1';
  p.context.setupPhaseControls(p.state); p.draw();
  assert.equal(p.nodes['phase-notice'].hidden, false);
  p.nodes['phase-notice-mute'].click();
  assert.equal(p.nodes['phase-notice'].hidden, true);
  p.view.board.subPhase = 'Activation'; p.draw();
  assert.equal(p.nodes['phase-notice'].hidden, true);
  assert.equal(p.state.announcements.get('player1').length, 2);
  assert.match(p.nodes['announcements-label'].textContent, /· muted$/);
  assert.deepEqual([...p.context.quietTables()], ['token-1']);
  p.nodes['announcement-list'].children[1].children[0].click();
  assert.equal(p.nodes['phase-notice'].hidden, false, 'an earlier announcement still opens when asked for');
  const toggle = p.nodes['announcement-list'].children[0].children[0];
  assert.equal(toggle.attributes['aria-pressed'], 'true');
  toggle.click();
  assert.equal(p.state.quiet, false);
  assert.deepEqual([...p.context.quietTables()], []);
  p.view.board.roundNumber = 2; p.draw();
  assert.equal(p.nodes['phase-notice'].hidden, false);
});

test('revealed speeds open the turn order once a round, opponent first, even with the phase pop-ups muted', () => {
  const p = page(); p.view.board.slot = 'Player1';
  p.view.board.timeline = [{ creature: 2, owner: 'Player2', speed: 'Quick', initiative: 9 }, { creature: 1, owner: 'Player1', speed: 'Standard', initiative: 7 }];
  p.draw();
  assert.equal(p.nodes.order.hidden, false);
  assert.equal(p.nodes.order.open, true);
  assert.equal(p.nodes['order-theirs'].textContent, 'Opponent: Creature 2 Instinct');
  assert.equal(p.nodes['order-mine'].textContent, 'You: Creature 1 Precision');
  assert.equal(p.nodes['order-list'].children[0].textContent, '1Creature 2opponent · Instinct · initiative 9');
  p.nodes.order.open = false; p.view.waitingAsked++; p.draw();
  assert.equal(p.nodes.order.open, false);
  p.view.board.roundNumber = 2; p.draw();
  assert.equal(p.nodes.order.open, true);
  p.nodes.order.open = false; p.state.quiet = true; p.view.board.roundNumber = 3; p.draw();
  assert.equal(p.nodes.order.open, true, 'the mute is for phase explanations only');
  p.view.board.timeline = []; p.draw();
  assert.equal(p.nodes.order.hidden, true);
});

test('choosing a spell shows where its creature acts, in the heading and on its spellbook row', () => {
  const p = page(); p.view.board.timeline = [{ creature: 2, speed: 'Quick' }, { creature: 1, speed: 'Standard' }]; p.draw();
  assert.equal(p.nodes['decision-turn'].textContent, 'Acts 2 of 2 · Precision');
  assert.equal(p.nodes['decision-turn'].hidden, false);
  assert.match(p.nodes['own-hand'].textContent, /Creature 1 · acts 2 of 2 · choose a card/);
});

test('stopping auto cancels the pause already running, and auto never carries over to the other seat', () => {
  const p = page(); p.draw();
  p.view.roundEvents = [opponentAction(30, 4), opponentAction(31, 2), opponentAction(32, 1)]; p.draw();
  p.nodes['combat-step-controls'].children[1].click();
  const pending = p.state.stepTimer;
  assert.equal(p.timers.has(pending), true);
  p.nodes['combat-step-controls'].children[1].click();
  assert.equal(p.timers.has(pending), false, 'Stop auto cancels the pending OK');
  assert.match(p.nodes['combat-step-action'].textContent, /Damage 2/);

  p.nodes['combat-step-controls'].children[1].click();
  assert.equal(p.state.stepAuto.seat, 'player1');
  p.current.seat = 'player2'; p.state.holder = 'player2'; p.draw();
  assert.equal(p.nodes['combat-step'].hidden, false);
  assert.equal(p.state.stepTimerFor, null, "the other seat's actions wait for its own OK");
  assert.doesNotMatch(p.nodes['combat-step-count'].textContent, /auto/);
});

test('the turn order closes itself, closes on a tap, and waits out a tie order question', () => {
  const p = page(); p.context.setupPhaseControls(p.state); p.view.board.slot = 'Player1';
  p.view.board.timeline = [{ creature: 2, owner: 'Player2', speed: 'Quick', initiative: 9 }, { creature: 1, owner: 'Player1', speed: 'Quick', initiative: 9 }];
  p.view.waitingFor = 'TieOrder'; p.view.options = { tieOrder: { ties: [[1]] } }; p.draw();
  assert.notEqual(p.nodes.order.open, true, 'the tie order buttons stay free');
  p.view.waitingFor = 'Intent'; p.view.waitingAsked++; p.view.options = { intent: { creatures: [{ creature: 1, castableSpells: ['one'] }] } }; p.draw();
  assert.equal(p.nodes.order.open, true);
  assert.equal(p.delays.get(p.state.orderTimer), 9000);
  p.timers.get(p.state.orderTimer)();
  assert.equal(p.nodes.order.open, false);
  p.nodes.order.open = true;
  p.nodes['order-panel'].click();
  assert.equal(p.nodes.order.open, false);
});

test("an opponent action being read heads the sheet with its own turn, and names the seat's move as next", () => {
  const p = page(); p.view.waitingFor = 'Target'; p.view.board.subPhase = 'Activation';
  p.view.board.timeline = [4, 5, 2, 3, 6, 1].map(creature => ({ creature, speed: 'Standard' }));
  p.view.board.activationCursor = 5;
  p.view.options = { target: { actor: 1, spell: 'one', legalTargets: { candidates: [2], minTargets: 1, maxTargets: 1 } } };
  p.draw();
  p.view.waitingAsked = 2; p.view.roundEvents = [opponentAction(30, 4)]; p.draw();
  assert.equal(p.nodes['decision-phase'].textContent, "Opponent's turn");
  assert.equal(p.nodes['decision-turn'].textContent, 'Turn 3 of 6');
  assert.equal(p.nodes.asking.textContent, 'Creature 2 · Second card');
  assert.equal(p.nodes['decision-context'].textContent, 'Then your move: Creature 1 · First card (turn 6 of 6).');
  assert.equal(p.nodes['phase-turn'].textContent, 'Turn 3 of 6 · Creature 2');
  stepOk(p);
  assert.equal(p.nodes['decision-phase'].textContent, 'Targeting');
  assert.equal(p.nodes['decision-turn'].textContent, 'Turn 6 of 6 · Precision');
});

test("a round's last opponent action read in the next round keeps the round bar on its own round's combat", () => {
  const p = page(); p.view.board.timeline = [{ creature: 2, speed: 'Standard' }, { creature: 1, speed: 'Standard' }]; p.draw();
  p.view.board.roundNumber = 2; p.view.waitingAsked = 2;
  p.view.roundEvents = [opponentAction(30, 4)]; p.draw();
  assert.equal(p.nodes['combat-step'].hidden, false);
  assert.match(p.nodes['phase-round'].textContent, /^Round 1 \//);
  assert.equal(p.nodes['phase-current'].textContent, 'Combat · Activation');
  assert.equal(p.nodes['phase-turn'].textContent, '', 'the live timeline is the next round\'s, not this action\'s');
  p.view.over = true; p.draw();
  assert.equal(p.nodes['phase-current'].textContent, 'Match complete');
  assert.equal(p.nodes['phase-turn'].textContent, '');
  p.nodes['combat-step-controls'].children[0].click();
  assert.match(p.nodes['phase-round'].textContent, /^Round 2 \//);
});

test("the next creature's speed or spell question starts its spellbook at the top", () => {
  const p = page(); p.draw();
  p.nodes['hand-section'].scrollTop = 320; p.nodes.planning.scrollTop = 40;
  p.state.chosen = 'one'; p.draw();
  assert.equal(p.nodes['hand-section'].scrollTop, 320, 'a redraw of the same question keeps the scroll');
  p.view.waitingCreature = 2; p.view.waitingAsked++; p.draw();
  assert.equal(p.nodes['hand-section'].scrollTop, 0);
  assert.equal(p.nodes.planning.scrollTop, 0);
});

for (const seats of [[{ slot: 'player2', code: 'K7F2Q9XM', join: '/j/K7F2Q9XM' }], []]) {
  test(`round one announcements wait for the match to begin with ${seats.length} missing seats`, () => {
    const p = page();
    p.view.waiting = { seats };
    p.view.waitingFor = null; p.view.waitingCreature = null;
    p.view.board.subPhase = 'Evolution';
    p.view.roundEvents = [{ sequence: 1, event: { kind: 'OngoingEffectsApplied', roundId: 1 } }];
    p.draw();
    assert.equal(p.nodes['phase-notice'].hidden, true);
    assert.equal(p.nodes.upkeep.hidden, true);
    assert.equal(p.nodes['phase-current'].textContent, 'Waiting for players');
    assert.equal(p.state.phaseSeen?.has('player1') ?? false, false);
    assert.equal(p.state.announcements?.get('player1')?.length ?? 0, 0);

    p.view.waiting = null; p.view.waitingFor = 'Evolution'; p.draw();
    assert.equal(p.nodes['phase-notice'].hidden, false);
    assert.match(p.nodes['phase-notice-title'].textContent, /Round 1 started → Command · Evolve/);
    assert.equal(p.nodes.upkeep.hidden, false);
    assert.equal(p.state.announcements.get('player1').length, 1);
    p.draw();
    assert.equal(p.state.announcements.get('player1').length, 1);
  });
}

test('a table given up while it waited shows the outcome without the waiting room under it', () => {
  const p = page();
  p.view.waiting = { seats: [{ slot: 'player2', code: 'K7F2Q9XM', join: '/j/K7F2Q9XM' }] };
  p.view.waitingFor = null; p.view.waitingCreature = null;
  p.draw();
  assert.equal(p.nodes['waiting-room'].hidden, false);
  assert.equal(p.nodes['waiting-seats'].children.length, 1);
  assert.equal(p.nodes['waiting-seats'].children[0].textContent.includes('K7F2Q9XM'), true);

  p.view.over = true; p.view.outcome = { winner: 'player2', reason: 'Concession' };
  p.draw();
  assert.equal(p.nodes['waiting-room'].hidden, true);
  assert.equal(p.nodes['phase-current'].textContent, 'Match complete');
  assert.equal(p.nodes['phase-notice'].hidden, false);
});

// ADR 0101: a capstone is opened by any one of its family's level-3 packages and teaches no spell, so its lane
// and its offer card say which packages open it and print the passive the host wrote instead of a spell list.
function capstoneFixture(p) {
  const capstone = { id: 'tier:cap:v1', name: 'Capstone', level: 3, prerequisites: [], anyOf: ['tier:two:v1', 'tier:one:v1'], spells: [], initiativeBonus: 0,
    passive: { stunImmunity: true, upkeepEnergy: 0, damageBonus: 0 }, passiveLines: ['Immune to stun'] };
  p.state.packages.set(capstone.id, capstone);
  p.state.catalogue.packages.push(capstone);
}

test('a capstone lane says any one of its packages opens it and shows its passive instead of spells', () => {
  const p = page(); talentFixture(p); capstoneFixture(p); p.state.inspectClass = 'tier:cap:v1'; p.draw();
  const lane = p.nodes.mat.children[2];
  assert.match(lane.textContent, /Capstone · Stage III\b/);
  assert.match(lane.textContent, /Requires one of: Second package \/ First package/);
  assert.match(lane.textContent, /Held while owned · Immune to stun/);
  const section = lane.children[1];
  assert.equal(section.className, 'talent-lane');
  assert.equal(section.children.some(child => child.className === 'talent-tier'), false);
  p.state.inspectClass = 'tier:two:v1'; p.draw();
  assert.equal(p.nodes.mat.children[2].children[1].children.some(child => child.className === 'talent-tier'), true);
  assert.match(p.nodes.mat.children[0].textContent, /Stage IV/);
});

test('a capstone offer card prints its passive and its any-of requirement', () => {
  const p = page(); capstoneFixture(p); p.view.waitingFor = 'Evolution';
  p.view.options = { evolution: { remainingPicks: 1, creatures: [{ creature: 1, availableTiers: ['tier:cap:v1'] }] } }; p.draw();
  const text = p.nodes.choices.textContent;
  assert.match(text, /Held: Immune to stun/);
  assert.match(text, /Requires one of: Second package \/ First package/);
});

// ADR 0110: a creature whose slot has come up, under a rule set that declares no intent, is asked one Action.
function atTheSlot(p) {
  p.view.waitingFor = 'Action';
  p.view.board.subPhase = 'Activation';
  p.view.options = { kind: 'Action', action: { actor: 1, spells: [
    { actor: 1, spell: 'one', legalTargets: { candidates: [2], minTargets: 1, maxTargets: 1 } },
    { actor: 1, spell: 'two', legalTargets: { candidates: [1], minTargets: 1, maxTargets: 1 } },
  ] } };
  p.state.catalogue.rules = { ...p.state.catalogue.rules, combatDeclaration: 'AtActivation' };
  p.context.redraw(p.state);
}

test('at its slot a card leads to its targets, and confirming them posts one action', async () => {
  const p = page(); const sent = [];
  p.current.transport.decide = async decision => { sent.push(decision); return { ok: true }; };
  atTheSlot(p);
  assert.match(p.nodes.asking.textContent, /your turn: choose a spell/);

  held(p).children[0].events.click();
  assert.equal(p.state.chosen, 'one');
  assert.equal(p.state.views[0].view.waitingFor, 'Target', 'the spell screen gives way to its targets');
  assert.equal(sent.length, 0, 'nothing is sent before the targets');
  p.nodes.enemies.children[0].events.click();
  assert.deepEqual([...p.state.picked], [2]);
  p.nodes.choices.children.at(-1).click();
  await new Promise(resolve => setImmediate(resolve));

  assert.deepEqual(JSON.parse(JSON.stringify(sent)), [{ kind: 'Action', creature: 1, spell: 'one', targets: [2], asked: 1 }]);
});

test('at its slot the spell can be changed until the targets are confirmed, and its targets go with it', () => {
  const p = page();
  atTheSlot(p);
  held(p).children[0].events.click();
  p.nodes.enemies.children[0].events.click();
  assert.deepEqual([...p.state.picked], [2]);

  p.nodes.choices.children.find(node => node.textContent === 'Choose another spell').click();

  assert.equal(p.state.chosen, null);
  assert.deepEqual([...p.state.picked], []);
  assert.equal(p.state.views[0].view.waitingFor, 'Intent');
});

test('an action the host has accepted does not put its cards back up before the next poll', async () => {
  const p = page();
  atTheSlot(p);
  held(p).children[0].events.click();
  p.nodes.enemies.children[0].events.click();

  p.nodes.choices.children.at(-1).click();
  await new Promise(resolve => setImmediate(resolve));

  assert.doesNotMatch(p.nodes.asking.textContent, /choose a spell/);
  assert.equal(p.state.views[0].view.waitingFor, null);
  p.view.waitingAsked += 1; await p.context.refresh(p.state);
  assert.match(p.nodes.asking.textContent, /your turn: choose a spell/, 'the next asking, polled, is drawn as asked');
});

test('a refused action stays on its targets, with the reason, to be tried again', async () => {
  const p = page();
  p.current.transport.decide = async () => ({ ok: false, status: 409, body: { message: 'Not your turn any more.' } });
  atTheSlot(p);
  held(p).children[0].events.click();
  p.nodes.enemies.children[0].events.click();

  p.nodes.choices.children.at(-1).click();
  await new Promise(resolve => setImmediate(resolve));

  assert.equal(p.state.views[0].view.waitingFor, 'Target');
  assert.equal(p.state.error, 'Not your turn any more.');
});

test('at the slot Escape goes back to the cards and Enter casts the picked targets', async () => {
  const p = page(); const sent = [];
  p.current.transport.decide = async decision => { sent.push(decision); return { ok: true }; };
  atTheSlot(p);
  held(p).children[0].events.click();
  p.context.keyboardDecision(p.state, { key: 'Escape', preventDefault() {}, target: null });
  assert.equal(p.state.views[0].view.waitingFor, 'Intent');

  held(p).children[0].events.click();
  p.nodes.enemies.children[0].events.keydown({ key: 'Enter', preventDefault() {} });
  p.nodes.enemies.children[0].events.keydown({ key: 'Enter', preventDefault() {} });
  await new Promise(resolve => setImmediate(resolve));

  assert.deepEqual(JSON.parse(JSON.stringify(sent)), [{ kind: 'Action', creature: 1, spell: 'one', targets: [2], asked: 1 }]);
});

test('a new asking at the slot starts on the cards, whatever was chosen for the last one', () => {
  const p = page();
  atTheSlot(p);
  held(p).children[0].events.click();
  assert.equal(p.state.views[0].view.waitingFor, 'Target');

  p.view.waitingAsked += 1; p.view.waitingCreature = 1; p.context.redraw(p.state);

  assert.equal(p.state.chosen, null);
  assert.equal(p.state.views[0].view.waitingFor, 'Intent');
});

test('a game that chooses spells at the slot says so on its rule line and in its phase guide', () => {
  const p = page();
  const rules = { teamSize: 3, energyPerRound: 2, evolutionPicksPerOpportunity: 2, roundCap: 30, criticalMultiplier: 2, firstEvolutionRound: 1, evolutionInterval: 2 };

  atTheSlot(p);

  assert.match(p.context.ruleLine({ contentHash: 'abcdef', rules: { ...rules, combatDeclaration: 'AtActivation' } }), /spells chosen at the slot/);
  assert.doesNotMatch(p.context.ruleLine({ contentHash: 'abcdef', rules }), /at the slot/);
  assert.match(p.context.ruleLine({ contentHash: 'abcdef', rules }), /hidden intents/, 'the other rule is named too since ADR 0112');
  assert.match(JSON.stringify(p.nodes), /chooses its spell when its turn comes|chooses a spell and its targets/);
});

// The host's lobby answers, by path, as the page's `lobbyPost` reads them; every path asked is kept.
function lobbyHost(p, answers, asked = []) {
  p.context.fetch = async (path, options) => {
    asked.push({ path, body: options?.body ? JSON.parse(options.body) : null });
    const [status, body] = answers[path] ?? [404, { message: 'No such lobby route.' }];
    if (body instanceof Error) throw body;
    return { ok: status < 300, status, text: async () => typeof body === 'string' ? body : JSON.stringify(body) };
  };
  return asked;
}

const invited = { token: 'inv', kind: 'invitation', seat: 'player2', table: { id: 't1', format: '3v3', waiting: true } };

test('a player who opens the link meant for the other player is offered their own seat back, and nothing is accepted', async () => {
  const p = page();
  const entered = [];
  p.context.enter = seats => entered.push(seats);
  const asked = lobbyHost(p, {
    '/api/lobby/invitations': [200, { invitations: [invited] }],
    '/api/lobby/resume': [200, { tables: [{ table: { id: 't1' }, seats: [{ seat: 'player1', token: 'mine' }] }] }],
  });

  await p.context.arrive([{ seat: 'player2', token: 'inv' }]);

  assert.equal(p.nodes.invitation.hidden, false);
  assert.equal(p.nodes['invitation-title'].textContent, 'You already play Player 1 at this table');
  assert.equal(p.nodes['invitation-take'].hidden, true);
  assert.equal(p.document.activeElement, p.nodes['invitation-keep']);
  p.nodes['invitation-keep'].onclick();
  // Read across the page's realm, whose arrays are not this one's.
  assert.deepEqual(JSON.parse(JSON.stringify(entered)), [[{ seat: 'player1', token: 'mine' }]]);
  assert.deepEqual(asked.map(one => one.path), ['/api/lobby/invitations', '/api/lobby/resume'], 'the invitation is not accepted');
});

test('taking the place accepts the invitation and plays the seat the host hands back', async () => {
  const p = page();
  const entered = [];
  p.context.enter = seats => entered.push(seats);
  const asked = lobbyHost(p, {
    '/api/lobby/invitations': [200, { invitations: [invited] }],
    '/api/lobby/resume': [200, { tables: [] }],
    '/api/lobby/claim': [200, { seats: [{ seat: 'player2', token: 'seat-token' }] }],
  });

  await p.context.arrive([{ seat: 'player2', token: 'inv' }]);
  assert.equal(p.nodes['invitation-title'].textContent, 'Join as Player 2?');
  assert.equal(entered.length, 0, 'nothing is played before the tap');
  await p.nodes['invitation-take'].onclick();

  assert.deepEqual(asked.at(-1), { path: '/api/lobby/claim', body: { tokens: ['inv'] } });
  assert.equal(p.nodes.invitation.hidden, true);
  assert.deepEqual(JSON.parse(JSON.stringify(entered)), [[{ seat: 'player2', token: 'seat-token' }]]);
});

test('a place taken first by another device says so, and leaves only the way out', async () => {
  const p = page();
  p.context.enter = () => assert.fail('nothing is played');
  lobbyHost(p, {
    '/api/lobby/invitations': [200, { invitations: [invited] }],
    '/api/lobby/resume': [200, { tables: [] }],
    '/api/lobby/claim': [409, { message: 'This invitation has already been used.' }],
  });

  await p.context.arrive([{ seat: 'player2', token: 'inv' }]);
  await p.nodes['invitation-take'].onclick();

  assert.equal(p.nodes['invitation-problem'].textContent, 'This invitation has already been used.');
  assert.equal(p.nodes['invitation-take'].hidden, true);
  assert.equal(p.document.activeElement, p.nodes['invitation-lobby']);
});

// #1341: a proxy's page (a Cloudflare 52x) is said by its status, and a claim that never arrived by the shared fallback,
// never as the browser's parse error or "Failed to fetch".
for (const [answer, said] of [
  [[502, '<!DOCTYPE html><title>Bad gateway</title>'], 'The game answered 502. Try again.'],
  [[0, new TypeError('Failed to fetch')], 'Could not reach the game. Try again.'],
]) {
  test(`an invitation claim answered ${answer[0] || 'with nothing'} says "${said}"`, async () => {
    const p = page();
    p.context.enter = () => assert.fail('nothing is played');
    lobbyHost(p, {
      '/api/lobby/invitations': [200, { invitations: [invited] }],
      '/api/lobby/resume': [200, { tables: [] }],
      '/api/lobby/claim': answer,
    });

    await p.context.arrive([{ seat: 'player2', token: 'inv' }]);
    await p.nodes['invitation-take'].onclick();

    assert.equal(p.nodes['invitation-problem'].textContent, said);
  });
}

test('a host that cannot be reached keeps nothing, and only an older host is read the old way', () => {
  const p = page();
  const resumed = [];
  p.context.resume = held => resumed.push(held);

  p.context.arrivalFailed(Object.assign(new Error('Bad gateway'), { status: 502 }));
  assert.equal(p.nodes['invitation-title'].textContent, 'The table could not be reached');
  assert.equal(p.nodes['invitation-keep'].textContent, 'Try again');
  assert.equal(resumed.length, 0);

  p.context.arrivalFailed(new TypeError('Failed to fetch'));
  assert.equal(resumed.length, 0, 'a network failure is not an older host');

  p.context.arrivalFailed(Object.assign(new Error('No such lobby route.'), { status: 404 }));
  assert.equal(resumed.length, 1);
});

test('the notices button is drawn from where the page stands, in the room and in the match panel alike', () => {
  const p = page();
  p.state.push = { supported: true, keyed: true, permission: 'default', subscribed: false, busy: false, practice: false };

  p.context.renderNotices(p.state);
  assert.equal(p.nodes.notices.hidden, false);
  assert.equal(p.nodes['notices-row'].hidden, false);
  assert.equal(p.nodes['notices-match'].textContent, "Notify me when it's my turn");
  assert.equal(p.nodes['notices-hint'].textContent, 'Even with the screen off or the browser closed.');

  p.state.push.keyed = false;
  p.context.renderNotices(p.state);
  assert.equal(p.nodes.notices.hidden, true, 'a host without keys offers nothing');
  assert.equal(p.nodes['notices-row'].hidden, true);
});

// The offer of pop-ups is the lobby's and the battle view's (push-offer.js, notifications plan N4): the classic page
// makes none of its own, and keeps its switch in the room and in the match panel.
test('the classic page makes no offer of its own', () => {
  const p = page();
  p.state.push = { supported: true, keyed: true, permission: 'default', subscribed: false, busy: false, practice: false };
  p.context.renderNotices(p.state);
  assert.equal(p.nodes['notices-row'].hidden, false);
  assert.equal(p.nodes['notices-match'].textContent, "Notify me when it's my turn");
  assert.equal(typeof p.context.declineOffer, 'undefined');
  assert.doesNotMatch(readFileSync(new URL('./index.html', import.meta.url), 'utf8'), /notices-offer/);
});

test('a browser that cannot take a push says so in the match panel instead of showing nothing', () => {
  const p = page();
  p.state.push = { supported: false, keyed: true, permission: 'default', subscribed: false, busy: false, practice: false };

  p.context.renderNotices(p.state);

  assert.equal(p.nodes['notices-match'].hidden, false);
  assert.equal(p.nodes['notices-match'].disabled, true);
  assert.equal(p.nodes['notices-match'].textContent, 'This browser cannot notify you');
});

test('a hidden page acknowledges nothing, and the next poll in front of somebody does', () => {
  const p = page();
  const announced = [];
  p.context.announce = (_state, _current, drawn) => announced.push(drawn);
  p.state.holder = 'player1';
  p.current.view.waitingAsked = 4;

  p.document.visibilityState = 'hidden';
  p.draw();
  assert.deepEqual(announced, [], 'nobody is looking: the host is not told the question was drawn');

  p.document.visibilityState = 'visible';
  p.state.rendered = null;
  p.draw();
  assert.deepEqual(announced, [4]);
});

test('no clock reads the page: a read that failed is tried again, later each time, and only then', async () => {
  const p = page();
  p.context.poll = async () => { throw new Error('offline'); };
  p.context.connectionStatus = () => {};
  p.context.setPhase = () => {};

  await p.context.refresh(p.state);
  await p.context.refresh(p.state);

  assert.deepEqual([...p.delays.entries()].filter(([id]) => p.timers.has(id)).map(([, delay]) => delay), [2000], 'one retry due, the second one later');
});

test('a finished match opens no stream again, and a seat with no stream opens none at all', async () => {
  const p = page();
  p.state.wake = new Set(); p.state.live = new Set();
  let opened = 0;
  const seat = { seat: 'player1', transport: { events: async () => { opened++; return { status: 200, ok: true }; } } };
  p.state.seats = [seat];
  p.state.views = [{ seat: 'player1', view: { ...p.view, over: true } }];

  await p.context.watch(p.state, seat);
  await p.context.watch(p.state, { seat: 'player2', transport: {} });

  assert.equal(opened, 0);
  assert.equal(p.timers.size, 0);
});

test('a read asked for while one is in flight is made once that one is done, not dropped', async () => {
  const p = page();
  let release;
  const polls = [];
  p.context.poll = () => new Promise(resolve => { polls.push(Date.now()); release = resolve; });
  p.state.live = new Set();

  const first = p.context.refresh(p.state);
  await new Promise(resolve => setTimeout(resolve, 0));
  await p.context.refresh(p.state);
  assert.equal(polls.length, 1, 'one read in flight, the second owed');

  p.context.poll = async () => { polls.push(Date.now()); };
  release();
  await first;
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(polls.length, 2, 'the owed read was made once the first was done');
});

test('a test notice that finds the subscription gone lets the browser\'s go too, so the next tap makes a new one', async () => {
  const p = page();
  let unsubscribed = 0;
  const held = { unsubscribe: async () => { unsubscribed += 1; } };
  p.state.push = { subscribed: true, supported: true, keyed: true, registration: { pushManager: { getSubscription: async () => held } } };
  p.state.seats = [{ seat: 'player1', transport: { pushTest: async () => ({ status: 502, ok: false, body: { message: 'The push service says this subscription is gone.' } }) } }];

  await p.context.testNotices(p.state);

  assert.equal(unsubscribed, 1);
  assert.equal(p.state.push.subscribed, false);
  assert.match(p.nodes['notices-problem'].textContent, /gone/);
  assert.equal(p.nodes['notices-match'].textContent, "Notify me when it's my turn");
});

test('a test notice on a push service the host does not send to lets the browser\'s subscription go, as the host forgot it (#1209)', async () => {
  const p = page();
  let unsubscribed = 0;
  const held = { unsubscribe: async () => { unsubscribed += 1; } };
  p.state.push = { subscribed: true, supported: true, keyed: true, registration: { pushManager: { getSubscription: async () => held } } };
  p.state.seats = [{ seat: 'player1', transport: { pushTest: async () => ({ status: 400, ok: false, body: { error: 'Lobby.UnknownPushService', message: 'This browser\'s notification service is not one the game can send to. Try another browser.' } }) } }];

  await p.context.testNotices(p.state);

  assert.equal(unsubscribed, 1);
  assert.equal(p.state.push.subscribed, false);
  assert.match(p.nodes['notices-problem'].textContent, /not one the game can send to/);
});

test('a test notice whose local unsubscribe fails keeps the game\'s answer, not a browser refusal (#1355)', async () => {
  const p = page();
  const held = { unsubscribe: async () => { throw new DOMException('Could not unsubscribe.', 'InvalidStateError'); } };
  p.state.push = { subscribed: true, supported: true, keyed: true, registration: { pushManager: { getSubscription: async () => held } } };
  p.state.seats = [{ seat: 'player1', transport: { pushTest: async () => ({ status: 400, ok: false, body: { error: 'Lobby.UnknownPushService', message: 'This browser\'s notification service is not one the game can send to. Try another browser.' } }) } }];

  await p.context.testNotices(p.state);

  assert.match(p.nodes['notices-problem'].textContent, /not one the game can send to/);
  assert.doesNotMatch(p.nodes['notices-problem'].textContent, /could not turn notifications on/);
  assert.equal(p.state.push.subscribed, false);
});

test('a test notice is two: the page shows one itself through a worker brought up to date, then asks the host for its push', async () => {
  const p = page();
  const shown = [];
  const steps = [];
  p.state.push = { subscribed: true, supported: true, keyed: true, registration: { update: async () => { steps.push('update'); }, showNotification: async (title, options) => { steps.push('shown'); shown.push({ title, ...options }); }, pushManager: { getSubscription: async () => null } } };
  p.state.seats = [{ seat: 'player1', transport: { pushTest: async () => { steps.push('push'); return { status: 200, ok: true, body: { message: 'Sent.' } }; } } }];

  await p.context.testNotices(p.state);

  assert.deepEqual(steps, ['update', 'shown', 'push']);
  assert.equal(shown[0].title, 'Notifications work on this phone');
  assert.equal(shown[0].tag, 'test:page');
  assert.match(p.nodes['notices-problem'].textContent, /^The page showed one itself\. Sent\. Two notices, then\./);
  assert.equal(p.state.push.subscribed, true);
});

test('a page whose worker will not show a notice says so, and still asks the host', async () => {
  const p = page();
  p.state.push = { subscribed: true, supported: true, keyed: true, registration: { showNotification: async () => { throw new TypeError('No notification permission has been granted'); }, pushManager: { getSubscription: async () => null } } };
  p.state.seats = [{ seat: 'player1', transport: { pushTest: async () => ({ status: 200, ok: true, body: { message: 'Sent.' } }) } }];

  await p.context.testNotices(p.state);

  assert.equal(p.nodes['notices-problem'].textContent, 'The page could not show one itself: No notification permission has been granted. Sent. Allow notifications for this site in the browser\'s settings.');
});

test('a notice the browser took and then lists no more was dropped by it, and the page says so', async () => {
  const p = page();
  p.state.push = { subscribed: true, supported: true, keyed: true, registration: { showNotification: async () => {}, getNotifications: async () => [], pushManager: { getSubscription: async () => null } } };
  p.state.seats = [{ seat: 'player1', transport: { pushTest: async () => ({ status: 200, ok: true, body: { message: 'Sent.' } }) } }];

  await p.context.testNotices(p.state);

  assert.match(p.nodes['notices-problem'].textContent, /^The page could not show one itself: the browser took it and then listed no such notice: it dropped it\. Sent\./);
});

test('a notice the browser still lists was shown', async () => {
  const p = page();
  p.state.push = { subscribed: true, supported: true, keyed: true, registration: { showNotification: async () => {}, getNotifications: async ({ tag }) => [{ tag }], pushManager: { getSubscription: async () => null } } };
  p.state.seats = [{ seat: 'player1', transport: { pushTest: async () => ({ status: 200, ok: true, body: { message: 'Sent.' } }) } }];

  await p.context.testNotices(p.state);

  assert.match(p.nodes['notices-problem'].textContent, /^The page showed one itself\. Sent\./);
});

test('a page holding both seats of its table is hotseat and offers no notices, and its match panel says why', () => {
  const p = page();
  p.state.push = { supported: true, keyed: true, permission: 'default', subscribed: false, busy: false };
  p.state.seats = [{ seat: 'player1' }, { seat: 'player2' }];

  p.state.push.subscribed = true;
  p.context.renderNotices(p.state);

  assert.equal(p.nodes['notices-match'].disabled, true, 'said, not offered');
  assert.equal(p.nodes['notices-match'].textContent, 'No notices with both seats here');
  assert.equal(p.nodes['notices-row'].hidden, true);
  assert.equal(p.nodes['notices-test'].hidden, true);
});

test('a spell chosen at the slot is answered as a selection, and going back to the spells is not', () => {
  const p = page(); const cues = [];
  p.state.feedback = { cue: kind => cues.push(kind) };
  p.context.chooseForTheSlot(p.state, 'one');
  p.context.chooseForTheSlot(p.state, null);
  assert.deepEqual(cues, ['select']);
});

test('a target tap past the most a spell takes changes nothing and is not answered as a selection', () => {
  const p = page(); const cues = [];
  p.state.feedback = { cue: kind => cues.push(kind) };
  p.view.waitingFor = 'Target'; p.view.board.subPhase = 'Activation';
  p.view.board.enemies = [{ id: 2, health: 10, maxHealth: 20 }, { id: 3, health: 10, maxHealth: 20 }, { id: 4, health: 10, maxHealth: 20 }];
  p.view.options = { target: { actor: 1, spell: 'one', legalTargets: { candidates: [2, 3, 4], minTargets: 1, maxTargets: 2 } } };
  p.draw();
  for (const candidate of [2, 3, 4]) p.context.pick(p.state, p.current, candidate);
  assert.deepEqual([...p.state.picked], [2, 3]);
  assert.deepEqual(cues, ['select', 'select']);
});

// A tempo is chosen for each creature from its own tab and can be changed until Confirm, which sends them all;
// the host asks one creature at a time, so each is sent when its creature is asked, and only once.
const settle = () => new Promise(resolve => setImmediate(resolve));
const tempoConfirm = p => p.nodes.choices.children.find(child => child.dataset.focus === 'tempo-confirm');
const tempoTab = (p, creature) => p.nodes.choices.children[0].children.find(child => child.dataset.focus === `tempo-creature-${creature}`);
const tempoButton = (p, speed) => p.nodes.choices.children.find(child => child.dataset.focus === `speed-${speed}`);

function tempoPage() {
  const p = page();
  p.view.board.allies.push({ id: 3, name: 'Third', health: 12, maxHealth: 20, energy: 5, knownSpells: ['two'] });
  p.view.board.subPhase = 'Speed'; p.view.waitingFor = 'Speed'; p.view.options = { speed: { missing: [1, 3] } };
  const sent = [];
  p.current.transport.decide = async decision => { sent.push(decision); return { ok: true }; };
  return { p, sent };
}

test('tempos are chosen creature by creature, nothing is sent, and a tab goes back to change one', () => {
  const { p, sent } = tempoPage(); p.draw();
  assert.equal(p.nodes.asking.textContent, 'Creature 1 · choose tempo');
  assert.equal(tempoConfirm(p).disabled, true);
  tempoButton(p, 'Quick').click();
  assert.equal(p.nodes.asking.textContent, 'Creature 3 · choose tempo', 'the sheet moves on to the next creature');
  assert.match(tempoTab(p, 1).textContent, /Creature 1 · Instinct/);
  tempoButton(p, 'Standard').click();
  assert.equal(tempoConfirm(p).disabled, false);
  assert.match(tempoConfirm(p).textContent, /2 of 2/);

  tempoTab(p, 1).click();
  assert.equal(p.nodes.asking.textContent, 'Creature 1 · choose tempo');
  assert.equal(tempoButton(p, 'Quick').getAttribute('aria-pressed'), 'true');
  tempoButton(p, 'Standard').click();
  assert.match(tempoTab(p, 1).textContent, /Creature 1 · Precision/);
  assert.deepEqual(sent, []);
});

test('Confirm sends each tempo when the host asks for its creature, once', async () => {
  const { p, sent } = tempoPage(); p.draw();
  tempoButton(p, 'Standard').click(); tempoButton(p, 'Quick').click();
  tempoConfirm(p).click(); await settle();
  assert.deepEqual(sent.map(one => [one.creature, one.speed]), [[1, 'Standard']]);
  assert.match(tempoConfirm(p).textContent, /Sending tempos/);

  p.view.waitingCreature = 3; p.view.waitingAsked++; p.view.board.speedChoices = [{ creature: 1, speed: 'Standard' }];
  await p.context.refresh(p.state); await settle();
  p.draw(); await settle();
  assert.deepEqual(sent.map(one => [one.creature, one.speed]), [[1, 'Standard'], [3, 'Quick']]);
});

test('a refused tempo is shown, not sent again on its own, and Confirm retries it', async () => {
  const { p, sent } = tempoPage();
  p.view.options = { speed: { missing: [1] } };
  p.current.transport.decide = async decision => { sent.push(decision); return { ok: false, status: 409, body: { message: 'Late.' } }; };
  p.draw();
  tempoButton(p, 'Quick').click(); tempoConfirm(p).click(); await settle(); await settle();
  p.draw(); await settle();
  assert.equal(sent.length, 1);
  assert.match(p.nodes.problem.textContent, /Late/);
  assert.equal(tempoConfirm(p).disabled, false, 'Confirm can be pressed again');

  tempoButton(p, 'Standard').click();
  p.current.transport.decide = async decision => { sent.push(decision); return { ok: true }; };
  tempoConfirm(p).click(); await settle(); await settle();
  assert.deepEqual(sent.map(one => one.speed), ['Quick', 'Standard'], 'the retry sends the tempo chosen since');
});

// After the seat's own closing action the round turns over in steps: the Cleanup ends a condition, the next
// Round start bleeds a creature, each on the dock's own phase, and only then is the next round's question asked --
// without its Round start announced a second time.
function turnoverRound(p) {
  const own = { sequence: 30, round: 3, event: { kind: 'CombatActionResolved', roundId: 3, resolution: { action: { actor: 1, spell: 'one', targets: [2] } },
    appliedOutcomes: [{ kind: 'DamageOutcome', target: 2, amount: 3 }] } };
  p.context.setupPhaseControls(p.state);
  p.view.board.roundNumber = 3; p.view.roundEvents = [opponentAction(28, 2, 3)]; p.draw();
  stepOk(p);
  p.context.hidePhaseNotice(p.state);
  p.view.board.roundNumber = 4;
  p.view.roundEvents = [opponentAction(28, 2, 3), own,
    { sequence: 32, round: 4, event: { kind: 'ConditionsExpired', roundId: 3, expired: { 2: [{ effect: { kind: 'Stun' }, remainingRounds: 0 }] } } },
    { sequence: 33, round: 4, event: { kind: 'RoundEnded', roundId: 3 } },
    { sequence: 35, round: 4, event: { kind: 'OngoingEffectsApplied', roundId: 4, bleedTicks: [{ creature: 2, damage: 2 }] } }];
}

test("the round turns over in steps after the seat's closing action: its cleanup, then the next upkeep", () => {
  const p = page(); turnoverRound(p); p.draw();
  assert.match(p.nodes['combat-step-count'].textContent, /^Round 3 · your action closed the round · 3 to read/);
  assert.equal(p.nodes['combat-step-controls'].children[0].textContent, 'OK · cleanup →');

  stepOk(p);
  assert.match(p.nodes['combat-step-count'].textContent, /^Round 3 · cleanup · 2 to read/);
  assert.equal(p.nodes['decision-phase'].textContent, 'Round 3 ends');
  assert.match(p.nodes['phase-round'].textContent, /^Round 3 \//);
  assert.match(p.nodes['phase-current'].textContent, /Cleanup/);
  assert.match(p.nodes['combat-step-action'].textContent, /Creature 2.*Stun ends/);
  assert.equal(p.nodes['combat-line'].textContent, 'Cleanup · Stun ends → Creature 2');
  assert.equal(p.nodes['combat-step-controls'].children[0].textContent, 'OK · Round start →');

  stepOk(p);
  assert.match(p.nodes['combat-step-count'].textContent, /^Round 4 · Start/);
  assert.equal(p.nodes['decision-phase'].textContent, 'Round 4 begins');
  assert.match(p.nodes['phase-round'].textContent, /^Round 4 \//);
  assert.match(p.nodes['phase-current'].textContent, /Round start/);
  assert.match(p.nodes['combat-step-action'].textContent, /Creature 2.*Ongoing damage −2 HP/);
  assert.match(p.nodes['mini-enemies'].textContent, /−2/, 'the tick is on the chip it moved');

  stepOk(p);
  assert.equal(p.nodes['combat-step'].hidden, true);
  assert.doesNotMatch(p.nodes['phase-notice-title'].textContent, /started →/, 'the upkeep was read as a step');
});

test('Auto reads the turnover with the round it follows, and stops at the next round', () => {
  const p = page(); turnoverRound(p); p.draw();
  p.nodes['combat-step-controls'].children[1].click();
  assert.match(p.nodes['combat-step-count'].textContent, /^Round 3 · cleanup.* · auto$/);
  p.timers.get(p.state.stepTimer)();
  assert.match(p.nodes['combat-step-count'].textContent, /^Round 4 · Start · auto$/);
  p.timers.get(p.state.stepTimer)();
  assert.equal(p.nodes['combat-step'].hidden, true);
});

test("the next round's question waits under the action that ended the round before it", () => {
  const p = page(); turnoverRound(p);
  p.view.waitingFor = 'Evolution';
  p.view.options = { evolution: { remainingPicks: 2, creatures: [{ creature: 1, availableTiers: ['tier:two:v1'] }] } };
  p.view.roundEvents[1].event.frame = { before: [{ ...p.view.board.allies[0], knownSpells: ['one'] }, p.view.board.enemies[0]],
    after: [{ ...p.view.board.allies[0], knownSpells: ['one'] }, p.view.board.enemies[0]], timeline: [], rollOffs: [] };
  p.draw();
  assert.equal(p.nodes['evolution-budget'].hidden, true);
  assert.equal(p.nodes['decision-context'].textContent, '', 'no "then your move" for a round not reached');
  assert.doesNotMatch(p.nodes['own-hand'].textContent, /Second card/, "the spellbook is the round being read's");
  stepOk(p); stepOk(p);
  assert.match(p.nodes['decision-context'].textContent, /Then your move: Creature 1 · acquire a mutation/, 'the upkeep opens the round it asks');
  stepOk(p);
  assert.equal(p.nodes['evolution-budget'].hidden, false);
  assert.match(p.nodes['own-hand'].textContent, /Second card/);
});

// A seat whose creatures are all stunned is asked nothing, so the other side can play into the next round before
// its Round start is read: the Round start stands on the board that round's first action found, not on the live board.
test('an upkeep read after the next round has begun stands on the board that round first found', () => {
  const p = page(); turnoverRound(p);
  const next = opponentAction(37, 6, 4);
  const found = [{ ...p.view.board.allies[0] }, { ...p.view.board.enemies[0], health: 8 }];
  next.event.frame = { before: found, after: [{ ...found[0], health: 14 }, found[1]], timeline: [], rollOffs: [] };
  p.view.roundEvents.push(next);
  p.view.board.allies[0] = { ...p.view.board.allies[0], health: 14 };
  p.view.board.enemies[0] = { ...p.view.board.enemies[0], health: 8 };
  p.draw(); stepOk(p); stepOk(p);
  assert.match(p.nodes['combat-step-count'].textContent, /^Round 4 · Start/);
  assert.match(p.nodes.allies.textContent, /20\/20 HP/, 'not the 14 the next action left');
  stepOk(p);
  assert.match(p.nodes['combat-step-count'].textContent, /^Round 4 · opponent action/);
  assert.match(p.nodes.allies.textContent, /14\/20 HP/);
});

// A replay (or a stepped opponent action) shows a historical board with no question on it, but the person reading
// it is still the one being asked: the Mutation Tree keeps following that creature instead of falling back to
// the first ally the moment the replay opens.
test('the mat keeps following the creature being asked while a replay is shown', () => {
  const p = page(); p.view.roundEvents = completedRound(1); p.view.board.roundNumber = 2;
  p.view.board.allies.push({ id: 3, name: 'Third', health: 20, maxHealth: 20, energy: 4, knownSpells: ['one'] });
  p.view.waitingCreature = 3;
  p.view.options = { intent: { creatures: [{ creature: 3, castableSpells: ['one'] }] } };
  p.draw();
  assert.match(p.nodes.mat.children[0].textContent, /Creature 3 · Mutation Tree/);
  openReplay(p);
  assert.equal(p.state.playback.round, 1);
  assert.match(p.nodes.mat.children[0].textContent, /Creature 3 · Mutation Tree/);
});

// The live battle (ADR 0125) discovers seats in storage or in its own address. A browser that keeps nothing holds
// its seats in /play's address, so the link to the preview has to carry them too, or it opens on no seat at all.
test('a browser that keeps nothing hands the live battle its seats in the link', () => {
  const p = page();
  p.context.start = () => {};
  p.context.settle([{ seat: 'player1', token: 'one' }, { seat: 'player2', token: 'two' }]);
  assert.equal(p.nodes['battle-link'].href, '/battle?player1=one&player2=two');
});

test('a browser that keeps its seats links the live battle bare, with no token in the address', () => {
  const p = page();
  p.context.start = () => {};
  const kept = new Map();
  p.context.storage = { getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, String(value)), removeItem: key => kept.delete(key) };
  p.context.settle([{ seat: 'player1', token: 'one' }]);
  assert.equal(p.nodes['battle-link'].href, '/battle');
});

test('/play hands accepted seats on to the battle view, naming the table the host says they sit at (ADR 0157), and the seat (G3)', async () => {
  const p = page();
  const replaced = [];
  p.context.preferredPresentation = () => 'battle';
  p.context.keeps = () => true;
  p.context.location = { search: '', replace: url => replaced.push(url) };
  p.context.fetch = async () => ({ ok: true, json: async () => ({ tables: [{ table: { id: 'other' }, seats: [{ seat: 'player1', token: 'old' }] }, { table: { id: 'new-game' }, seats: [{ seat: 'player2', token: 'accepted' }] }] }) });
  p.context.enter([{ seat: 'player2', token: 'accepted' }], null);
  await new Promise(resolve => setImmediate(resolve)); await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(replaced, ['/battle?table=new-game&seat=player2']);
});

test('both seats of a shared device stay at the classic table, the view with a handover between two players', async () => {
  const p = page();
  const replaced = [];
  p.context.preferredPresentation = () => 'battle';
  p.context.location = { search: '', replace: url => replaced.push(url) };
  p.context.fetch = async () => ({ ok: true });
  const started = [];
  p.context.start = seats => started.push(seats.map(seat => seat.seat));
  p.context.enter([{ seat: 'player1', token: 'one' }, { seat: 'player2', token: 'two' }], null);
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(replaced, []); assert.deepEqual(started, [['player1', 'player2']]);
});
