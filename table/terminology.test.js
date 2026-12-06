// The words a player reads hold to the Player-facing EN column of docs/domain/player-terminology.md: the labels
// terms.js serves say that column, and no legacy word the column replaced is left in the table's pages, its
// scripts' sentences or the battle view's. The tables of that page are read here, so a renamed word is renamed
// in one place.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readCalendar } from '../scripts/promo/calendar.mjs';
import { retiredWords } from '../scripts/rules/build.mjs';
import { rewrites as rewritesOf, termRows } from '../scripts/terminology.mjs';
import { IMMUNE_PLAQUE, TARGET_TAG, creatureName, decisionLabel, phaseLabel, stageLabel, stepLabel, tempoLabel } from './terms.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const terminology = readFileSync(join(root, 'docs/domain/player-terminology.md'), 'utf8');

// The page's tables, read by the one reader the rulebook's build shares (scripts/terminology.mjs).
const rows = () => termRows(terminology).map(([internal, legacy, en]) => ({ internal, legacy, en }));
const rewrites = () => rewritesOf(terminology);

const bold = cell => /\*\*(.+?)\*\*/.exec(cell)?.[1];
const row = internal => rows().find(r => r.internal.includes(internal)) ?? assert.fail(`no row for ${internal}`);

test('the page names every word the table translates', () => {
  for (const internal of ['`Speed.Quick`', '`Speed.Standard`', 'Tier `level`', 'Speed (`Speed` choice)', 'named `Main`']) {
    assert.ok(row(internal), internal);
  }
  for (const phase of ['StartOfRound', 'Planning', 'Combat', 'EndOfRound']) assert.ok(row(`\`${phase}\``), phase);
});

test('a speed reads as the tempo the EN column names', () => {
  assert.equal(tempoLabel('Quick'), bold(row('`Speed.Quick`').en));
  assert.equal(tempoLabel('Standard'), bold(row('`Speed.Standard`').en));
  assert.equal(decisionLabel('Speed'), bold(row('Speed (`Speed` choice)').en));
  assert.equal(stepLabel('Speed'), bold(row('Speed (`Speed` choice)').en));
});

test('a round phase reads as the EN column names it', () => {
  for (const phase of ['StartOfRound', 'Planning', 'Combat', 'EndOfRound']) {
    assert.equal(phaseLabel(phase), bold(row(`\`${phase}\``).en), phase);
  }
});

test('a level reads as the stage the EN column shows, and the base creature as a creature', () => {
  const stage = row('Tier `level`').en;
  assert.equal(stageLabel(2), /\((.+)\)/.exec(stage)[1]);
  assert.equal(creatureName('Main'), bold(row('named `Main`').en));
});

// Legacy words an everyday sentence also uses: matched alone only as a capitalised label ("Speed", not "playback
// speed"); the sentences the page rewrote ("Choose speed") are matched in any case. Main, Start and End open
// ordinary sentences and menus, so terms.js alone answers for them.
const EVERYDAY = new Set(['Speed', 'Quick', 'Standard', 'Planning']);
const SKIPPED = new Set(['Main', 'Start', 'End']);

// The legacy words the EN column replaced, each with the pattern that finds it in a player's text.
function retired() {
  const words = new Map();
  for (const { legacy, en } of rows()) {
    const word = legacy.replace(/\s*\(.*\)$/, '').trim();
    if (!word || SKIPPED.has(word) || en.includes(`**${word}**`)) continue;
    const flags = EVERYDAY.has(word) ? 'u' : 'iu';
    words.set(word, new RegExp(`\\b${word.replace(/\s+/g, '\\s+')}s?\\b`, flags));
  }
  for (const { before, after } of rewrites()) {
    if (before.toLowerCase() !== after.toLowerCase()) words.set(before, new RegExp(`\\b${before.replace(/\s+/g, '\\s+')}\\b`, 'iu'));
  }
  return words;
}

test('the retired words are the ones the page replaced', () => {
  assert.deepEqual([...retired().keys()].filter(word => !word.includes(' ') || word === 'Talent atlas').sort(), [
    'Aftermath',
    'Package',
    'Planning',
    'PvP',
    'Quick',
    'Speed',
    'Standard',
    'Talent atlas',
    'Tier',
    'Upkeep',
  ]);
  assert.ok(retired().has('Choose speed'));
  assert.ok(retired().has('Speeds revealed'));
  assert.ok(!retired().has('Your spellbook'), 'a sentence the page kept is not retired');
});

// Every script, page and spec of the repository (not its dependencies, builds or frozen prototypes).
function repositorySources(folder = '') {
  const found = [];
  for (const entry of readdirSync(join(root, folder), { withFileTypes: true })) {
    const path = folder ? `${folder}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      if (!/^(\.|node_modules$|battle-build$|legacy$|artifacts$|bin$|obj$|dist$)/.test(entry.name)) found.push(...repositorySources(path));
    } else if (/\.(m?js|ts|html)$/.test(entry.name)) found.push(path);
  }
  return found;
}

// A file whose code, its comments aside, names player-terminology.md loads it, however it then parses it. Only the
// reviewer picker names it as a path a diff touches, with its test; it reads no table.
const PAGE = 'player-terminology';
const NAMES_THE_PATH = new Set(['scripts/review/reviewers.mjs', 'studio/reviewers.test.js']);
const code = text => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/(^|[^:\\])\/\/.*$/gm, '$1');
const importsReader = text => /from\s+['"][./]*(scripts\/)?terminology\.mjs['"]/.test(text);

test('one reader loads player-terminology.md, and every scanner goes through it', () => {
  const texts = new Map(repositorySources().map(path => [path, readFileSync(join(root, path), 'utf8')]));
  const ownReaders = [...texts]
    .filter(([path, text]) => code(text).includes(PAGE) && !importsReader(text))
    .map(([path]) => path)
    .filter(path => path !== 'scripts/terminology.mjs' && !NAMES_THE_PATH.has(path));
  assert.deepEqual(ownReaders, [], 'a scanner loads the page itself: import scripts/terminology.mjs');
  const users = [...texts].filter(([, text]) => importsReader(text)).map(([path]) => path).sort();
  assert.deepEqual(users, Object.keys(scanners()).sort(), 'a new scanner joins scanners() below, so the Before test reads it');
});

// The scanners of the player's words, each with its patterns, by the file that reads the page.
const scanners = () => ({
  'table/terminology.test.js': [...retired().values()],
  'scripts/rules/build.mjs': [...retiredWords(terminology).values()].map(word => word.pattern),
});

// The trap the reviews found twice (W8, then R1): a scanner that exempts an everyday word lets the page's own
// rewritten sentences through ("Choose speed"). Every scanner refuses each one, whatever the case of its letters.
test('every scanner of the player\'s words refuses each sentence of the Before column, whatever its case', () => {
  const replaced = rewrites().filter(({ before, after }) => before.toLowerCase() !== after.toLowerCase());
  assert.ok(replaced.length > 0, 'the Before column was read');
  for (const [scanner, patterns] of Object.entries(scanners())) {
    for (const { before } of replaced) {
      for (const sentence of [before, before.toLowerCase(), before.toUpperCase()]) {
        assert.ok(patterns.some(pattern => pattern.test(sentence)), `${scanner} lets "${sentence}" through`);
      }
    }
  }
});

// What a person reads of a piece of HTML: its text, and the attributes a screen reader, a tooltip or a button says.
function htmlText(html) {
  const out = [];
  const body = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ');
  for (const [, , value, single] of body.matchAll(/\b(aria-label|title|alt|placeholder|content|value)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
    out.push(value ?? single);
  }
  for (const text of body.replace(/<[^>]*>/g, '\n').split('\n')) if (text.trim()) out.push(text.trim());
  return out;
}

// The properties whose value a person reads as it is: a string assigned to one is a label, even of one word.
const SHOWN = new Set(['textContent', 'innerText', 'title', 'ariaLabel', 'placeholder', 'alt']);
// The keys of an object whose value a page draws as it is: a chip builder returns its label as `value`, `label` or
// `text`, and a page or the battle view sets it as text later (`immuneChip`, #1426), so a string there is a label too.
// An engine value under one of these keys (an option's `value: 'Speed'`) is read as a label: name it through
// terms.js, do not narrow the keys.
const SHOWN_KEYS = new Set(['value', 'label', 'text']);

// Every string literal of a script as { text, shown }, its interpolations blanked; comments and regular
// expressions skipped. `shown` says the literal is assigned to a property a person reads (`x.title = 'Go'`,
// `x.textContent = step === 'a' ? 'Yes' : ('No')`): a value the expression can take, not an argument, a key, a
// property of an object or a side of a comparison. The value of an object's `value` or `label` key is shown too.
function literals(source) {
  const out = [];
  const n = source.length;
  let i = 0;
  let previous = '';
  let word = '';
  // Whether the word just read follows `{` or `,`, where an object's key stands; and the brackets open, by kind.
  let keyed = false;
  let kinds = [];
  // The brackets open here, true for one that only groups; the assignment to a shown property being read, as
  // the number of brackets open where it started; and the literal just read, which a comparison disowns.
  let open = [];
  let assigned = null;
  let literal = null;
  const shown = () =>
    assigned !== null && open.slice(assigned).every(Boolean) && /^[=?:|&(+]$/.test(previous);
  const push = (label, text) => {
    literal = { text, shown: label };
    out.push(literal);
    previous = 'value';
  };
  const quoted = quote => {
    let text = '';
    for (i++; i < n && source[i] !== quote; i++) text += source[i] === '\\' ? source[++i] : source[i];
    i++;
    return text;
  };
  const template = () => {
    let text = '';
    for (i++; i < n && source[i] !== '`'; ) {
      if (source[i] === '\\') {
        text += source[i + 1];
        i += 2;
      } else if (source[i] === '$' && source[i + 1] === '{') {
        i += 2;
        const outer = [open, kinds, assigned];
        [open, kinds, assigned] = [[], [], null];
        scan(true);
        [open, kinds, assigned] = outer;
        text += ' ';
      } else text += source[i++];
    }
    i++;
    return text;
  };
  const regex = () => {
    let inClass = false;
    for (i++; i < n && (source[i] !== '/' || inClass); i++) {
      if (source[i] === '\\') i++;
      else if (source[i] === '[') inClass = true;
      else if (source[i] === ']') inClass = false;
    }
    for (i++; /[a-z]/.test(source[i] ?? ''); ) i++;
  };
  function scan(untilBrace) {
    let depth = 0;
    while (i < n) {
      const c = source[i];
      if (c === '/' && source[i + 1] === '/') {
        while (i < n && source[i] !== '\n') i++;
      } else if (c === '/' && source[i + 1] === '*') {
        const end = source.indexOf('*/', i + 2);
        i = end < 0 ? n : end + 2;
      } else if (c === '/' && (previous === '' || previous === 'return' || /^([(,=:[!&|?{};+\-*%<>~^]|compared)$/.test(previous))) {
        regex();
        previous = 'value';
        literal = null;
      } else if (c === "'" || c === '"') {
        push(shown(), quoted(c));
      } else if (c === '`') {
        const label = shown();
        push(label, template());
      } else if (/[\w$]/.test(c)) {
        keyed = previous === '{' || previous === ',';
        word = previous === '.' ? '.' : '';
        while (i < n && /[\w$]/.test(source[i])) word += source[i++];
        previous = word === 'return' || word === 'typeof' ? 'return' : 'word';
        literal = null;
      } else {
        const arrow = (c === '=' && source[i + 1] === '>') || (c === '>' && source[i - 1] === '=');
        const compared =
          !arrow && (c === '<' || c === '>' || (c === '=' && (source[i + 1] === '=' || /[=!<>]/.test(source[i - 1]))));
        if (compared) {
          // The literal on either side of a comparison is a value the script tests, not one it shows.
          if (literal) literal.shown = false;
        } else if (c === '=' && !arrow) {
          // An assignment to a shown property opens a label, `+=` included; any other assignment closes it.
          const target = previous === 'word' || (previous === '+' && source[i - 1] === '+');
          assigned = target && word[0] === '.' && SHOWN.has(word.slice(1)) ? open.length : null;
        } else if (c === ':' && assigned === null && previous === 'word' && keyed && SHOWN_KEYS.has(word) && kinds.at(-1) === '{') {
          // An object's key whose value is drawn as text opens a label, up to the next key or the closing brace.
          assigned = open.length;
        } else if (c === '(' || c === '[' || c === '{') {
          kinds.push(c);
          // A parenthesis after a name or a value is a call: its arguments are not what the property shows.
          open.push(c === '(' && !/^(word|value|[)\]])$/.test(previous));
        } else if (c === ')' || c === ']' || c === '}') {
          open.pop();
          kinds.pop();
          if (assigned !== null && open.length < assigned) assigned = null;
        } else if ((c === ';' || c === ',') && assigned === open.length) assigned = null;
        if (untilBrace && c === '{') depth++;
        if (untilBrace && c === '}' && depth-- === 0) {
          i++;
          return;
        }
        if (!/\s/.test(c)) {
          previous = compared ? 'compared' : c;
          literal = null;
        }
        i++;
      }
    }
  }
  scan(false);
  return out;
}

// The sentences of a script a person reads: string literals of more than one word, markup read as HTML, and
// class lists left out. A one-word literal is read only where it is assigned to a property a person reads
// (`textContent`, `title`, `ariaLabel`...): every other one that says a retired word is an engine value
// ('Speed', 'Quick', 'Planning'), and a one-word label belongs in terms.js or in a page's HTML, which is.
function scriptText(source) {
  return literals(source).flatMap(({ text, shown }) => {
    if (text.includes('<')) return htmlText(text);
    if (!/\S\s+\S/.test(text)) return shown && text.trim() ? [text] : [];
    const tokens = text.trim().split(/\s+/);
    if (tokens.every(token => /^[a-z0-9_-]+$/.test(token)) && tokens.some(token => /[-_]/.test(token))) return [];
    return [text];
  });
}

// Every file under a folder, subfolders included, as a path from the root; the battle bundle is built, not written.
const files = folder =>
  readdirSync(join(root, folder), { recursive: true })
    .map(file => `${folder}/${String(file).replaceAll('\\', '/')}`)
    .filter(path => !path.startsWith('table/battle-build/') && !path.includes('/node_modules/'));

const read = path => readFileSync(join(root, path), 'utf8');

const sources = () => [
  ...files('table')
    .filter(path => path.endsWith('.html'))
    .map(path => ({ path, texts: htmlText(read(path)) })),
  ...files('table')
    .filter(path => path.endsWith('.js') && !path.endsWith('.test.js') && path !== 'table/terms.js')
    .map(path => ({ path, texts: scriptText(read(path)) })),
  ...files('battle/src')
    .filter(path => /\.[jt]s$/.test(path))
    .map(path => ({ path, texts: scriptText(read(path)) })),
  // The words a promotion's cut lays over the game (promo/README.md#a-cut): its title card and its captions.
  ...cutSources('en'),
  // The words of a post of the promotion's calendar (promo/README.md#the-calendar), read by its own parser: its title
  // and its English words, wherever its sections are.
  ...readCalendar(join(root, 'promo/calendar')).map(post => ({ path: `promo/calendar/${post.file}`, texts: [post.title, post.words.en] })),
];

/** The words of a cut in one language: its title card and its captions. */
const cutTexts = (cut, language) =>
  [cut.titleCard?.[language], ...(cut.shots ?? []).map(stretch => stretch.caption?.[language])].filter(text => typeof text === 'string');
const cutSources = language => files('promo/cuts')
  .filter(path => path.endsWith('.json'))
  .map(path => ({ path, texts: cutTexts(JSON.parse(read(path)), language) }));

// The French words of the promotion, a cut's and a post's, held to the FR column by the rulebook's French check
// (scripts/rules/build.mjs, rules/README.md#the-french-edition): Stade, not Tier; Début du round, not Upkeep (#1241).
const frenchSources = () => [
  ...cutSources('fr'),
  ...readCalendar(join(root, 'promo/calendar')).map(post => ({ path: `promo/calendar/${post.file}`, texts: [post.words.fr].filter(Boolean) })),
];

function frenchViolations(files) {
  const words = retiredWords(terminology, 'fr');
  const found = [];
  for (const { path, texts } of files) {
    for (const text of texts) {
      for (const [word, { player, pattern }] of words) {
        if (pattern.test(text)) found.push(`${path}: "${text.trim().slice(0, 100)}" says ${word}, where the FR column says ${player}`);
      }
    }
  }
  return found;
}

function violations(files) {
  const found = [];
  for (const { path, texts } of files) {
    for (const text of texts) {
      for (const [word, pattern] of retired()) {
        if (pattern.test(text)) found.push(`${path}: "${text.trim().slice(0, 100)}" says ${word}`);
      }
    }
  }
  return found;
}

test('no page, sentence or battle label says a word the EN column retired', () => {
  assert.deepEqual(violations(sources()), []);
});

test('no French word of a promotion\'s cut or post says a word the FR column retired', () => {
  const french = frenchSources();
  assert.ok(french.some(({ path, texts }) => path.startsWith('promo/cuts/') && texts.length > 0), 'a cut\'s French words were read');
  assert.ok(french.some(({ path, texts }) => path.startsWith('promo/calendar/') && texts.length > 0), 'a post\'s French words were read');
  assert.deepEqual(frenchViolations(french), []);
});

test('a cut\'s French caption is held to the FR column, as the rulebook\'s French edition is (#1241)', () => {
  const cut = { titleCard: { en: 'Evolve.', fr: 'Fais évoluer ta Créature.' }, shots: [{ caption: { en: 'Your Brute reaches Stage 2.', fr: 'Ta Brute atteint le Tier 2 au Upkeep.' } }] };
  assert.deepEqual(cutTexts(cut, 'fr'), ['Fais évoluer ta Créature.', 'Ta Brute atteint le Tier 2 au Upkeep.']);
  assert.deepEqual(frenchViolations([{ path: 'promo/cuts/sample.json', texts: cutTexts(cut, 'fr') }]), [
    'promo/cuts/sample.json: "Ta Brute atteint le Tier 2 au Upkeep." says Tier, where the FR column says Stade',
    'promo/cuts/sample.json: "Ta Brute atteint le Tier 2 au Upkeep." says Upkeep, where the FR column says Début du round',
  ]);
  assert.deepEqual(frenchViolations([{ path: 'promo/cuts/sample.json', texts: ['Ta Brute atteint le Stade 2. Fury touche en critique.'] }]), []);
});

test('a retired word is found in a page, a sentence, a label and a tooltip', () => {
  const page = htmlText(
    "<button title=\"Go on\" aria-label='Buy a package'>Go</button><h2>Talent atlas</h2><p>Tier 2</p><input value=\"Quick\"><script>\"Tier\"</script>",
  );
  const script = scriptText(
    'const a = `Choose speed for ${x}`; const b = "Speed revealed"; el.innerHTML = "<b>Quick</b>"; m = \'choose your package first\';',
  );
  const labels = scriptText(
    "chip.textContent = 'Quick'; b.title = fast ? 'Speed' : `Tier`; c.ariaLabel = 'Go'; d.title += 'Package';",
  );
  const chosen = scriptText(
    "b.title = step === 'Speed' ? 'Quick' : isFast(step, 'Tier') ? ('Standard') : names['Package'] || 'Planning';",
  );
  assert.deepEqual(violations([{ path: 'page', texts: page }, { path: 'script', texts: script }]), [
    'page: "Buy a package" says Package',
    'page: "Buy a package" says Buy a package',
    'page: "Quick" says Quick',
    'page: "Talent atlas" says Talent atlas',
    'page: "Tier 2" says Tier',
    'page: "Tier 2" says Tier 2',
    'script: "Choose speed for" says Choose speed',
    'script: "Speed revealed" says Speed',
    'script: "Quick" says Quick',
    'script: "choose your package first" says Package',
  ]);
  assert.deepEqual(violations([{ path: 'labels', texts: labels }]), [
    'labels: "Quick" says Quick',
    'labels: "Speed" says Speed',
    'labels: "Tier" says Tier',
    'labels: "Package" says Package',
  ]);
  assert.deepEqual(violations([{ path: 'chosen', texts: chosen }]), [
    'chosen: "Quick" says Quick',
    'chosen: "Standard" says Standard',
    'chosen: "Planning" says Planning',
  ]);
});

test('a one-word label an object holds as its value or label is read, as a chip builder returns it (#1426)', () => {
  const texts = scriptText(
    "export function immuneChip() { return { kind: 'immune', value: 'Quick', text: 'Immune to stun' }; }\n" +
    "const b = { label: 'Tier', id: 'Speed' }, c = [{ kind: 'x', label: 'Package' }]; go({ value: 'Standard' });",
  );
  assert.deepEqual(violations([{ path: 'chips', texts }]), [
    'chips: "Quick" says Quick', 'chips: "Tier" says Tier', 'chips: "Package" says Package', 'chips: "Standard" says Standard',
  ]);
  const engine = scriptText("const d = cond ? value : 'Planning'; e = { value: names['Speed'], kind: 'Quick' }; f = { label: tempoLabel('Quick') };");
  assert.deepEqual(violations([{ path: 'engine', texts: engine }]), []);
  assert.deepEqual(scriptText("g = { kind: 'immune', text: 'Speed' };"), ['Speed']);
  // A key inside an assignment to a shown property leaves that assignment open after its object closes.
  const nested = scriptText("el.title = fn({ value: v }) + 'Tier'; el.textContent = cond ? f({ label: x }) : 'Quick'; el.textContent = { value: 1 }.value || 'Package';");
  assert.deepEqual(nested, ['Tier', 'Quick', 'Package']);
});

test('identifiers, engine values, comments, regular expressions and everyday words are not a player\'s text', () => {
  const script = [
    "// Choose a package here",
    "chip.className = 'package-tag enemy-package';",
    "const speeds = ['Quick', 'Standard'];",
    "const r = /Talent atlas here/g;",
    "label.textContent = 'Playback speed';",
    "if (x / 2 > 1) y = 'Main menu';",
    "chip.textContent = tempoLabel('Quick');",
    "b.title = step === 'Speed' ? stepLabel(step) : '';",
    "c.dataset.step = 'Planning'; const title = 'Tier'; d.textContent = names['Quick'];",
    "e.textContent = `${speed === 'Quick' ? 1 : 2}`;",
    "f.title = 'Speed' === step ? go({ title: 'Tier' }) : ''; g.title = '', h = 'Quick'; i.alt = ''\nconst j = ['Standard'];",
  ].join('\n');
  assert.deepEqual(violations([{ path: 'script', texts: scriptText(script) }]), []);
});

// A name of more than one word is a proper name in the EN column (Mutation Tree): a page writes it with the
// column's capitals, or all in capitals as an eyebrow does (MUTATION TREE), never as an ordinary phrase (#1022).
// A name the column writes in lower case (mutation round) is an ordinary phrase: it may open a sentence or a label.
function miscased(files) {
  const names = [...new Set(rows().flatMap(({ en }) => [...en.matchAll(/\*\*(.+?)\*\*/g)].map(m => m[1])).filter(name => /\s/.test(name)))];
  const found = [];
  for (const { path, texts } of files) {
    for (const text of texts) {
      for (const name of names) {
        for (const [written] of text.matchAll(new RegExp(`\\b${name.replace(/\s+/g, '\\s+')}\\b`, 'giu'))) {
          const opening = name[0] === name[0].toLowerCase() && written === name[0].toUpperCase() + name.slice(1);
          if (written !== name && !opening && written !== written.toUpperCase()) found.push(`${path}: "${text.trim().slice(0, 100)}" writes ${written}`);
        }
      }
    }
  }
  return found;
}

// The public site says the names too (showcase/lore.mjs writes the field guide's words).
const showcaseSources = () => readdirSync(join(root, 'showcase'))
  .filter(name => name.endsWith('.mjs') && !name.endsWith('.test.mjs'))
  .map(name => ({ path: `showcase/${name}`, texts: scriptText(read(`showcase/${name}`)) }));

test('a name of several words in the EN column keeps its capitals in the table, the battle and the showcase', () => {
  assert.deepEqual(miscased([...sources(), ...showcaseSources()]), []);
});

test('a name of several words written as a phrase is found, its capitals and an eyebrow are not', () => {
  const texts = scriptText("a.textContent = 'Full mutation tree'; b.title = 'Open the Mutation Tree'; c.textContent = 'MUTATION TREE · YOURS';");
  assert.deepEqual(miscased([{ path: 'script', texts }]), ['script: "Full mutation tree" writes mutation tree']);
});

test('a name the column writes in lower case may open a label, never take a capital inside', () => {
  const texts = scriptText("a.textContent = 'Last mutation round'; b.textContent = 'Mutation round every 2 rounds'; c.textContent = 'Next Mutation Round: 5';");
  assert.deepEqual(miscased([{ path: 'script', texts }]), ['script: "Next Mutation Round: 5" writes Mutation Round']);
});

// The app says a chance as a percent and a tie between the teams as settled at random; the die belongs to the print
// edition (player-terminology.md, ## Chance and ties, ADR 0208). The record keeps the faces: no page prints one.
const DIE_WORDS = /\bd20\b|\bdic?e\b|\broll[\s-]?offs?\b|\b(re)?roll(s|ed)?\b/i;
const dieWords = files => files.flatMap(({ path, texts }) =>
  texts.filter(text => DIE_WORDS.test(text)).map(text => `${path}: "${text.trim().slice(0, 100)}"`));

// Every literal of a script, a single word included: a label handed to a helper (`text('span', 'd20', ...)`) or
// held in a constant is a label all the same, and a die is never an engine value here. A literal that is one
// identifier of the record (`rollOffs`, `criticalRoll`) is a field's name, not a word.
const everyLiteral = source => literals(source)
  .flatMap(({ text }) => text.includes('<') ? htmlText(text) : [text])
  .filter(text => !/^[a-z]+[A-Z][A-Za-z]*$/.test(text.trim()));
// The lines a tutorial's coach says, and its title and goal (scenarios/README.md): a player reads them in the match.
const tutorialLines = value => Array.isArray(value) ? value.flatMap(tutorialLines)
  : value && typeof value === 'object'
    ? Object.entries(value).flatMap(([key, one]) => ['says', 'title', 'goal'].includes(key) ? [one].flat().filter(text => typeof text === 'string') : tutorialLines(one))
    : [];
const dieSources = () => [
  ...files('table').filter(path => path.endsWith('.html')).map(path => ({ path, texts: htmlText(read(path)) })),
  ...files('table').filter(path => path.endsWith('.js') && !path.endsWith('.test.js')).map(path => ({ path, texts: everyLiteral(read(path)) })),
  ...files('battle/src').filter(path => /\.[jt]s$/.test(path)).map(path => ({ path, texts: everyLiteral(read(path)) })),
  ...files('scenarios/tutorials').filter(path => path.endsWith('.json')).map(path => ({ path, texts: tutorialLines(JSON.parse(read(path))) })),
];

test('no page of the table, label of the battle or line of a tutorial speaks of a die, a roll or a roll-off', () => {
  assert.ok(/^## Chance and ties$/m.test(terminology), 'the page says how a chance and a tie are worded');
  assert.ok(dieSources().some(({ path, texts }) => path.startsWith('scenarios/tutorials/') && texts.length > 0), 'the tutorials\' lines were read');
  assert.deepEqual(dieWords(dieSources()), []);
});

test('a die is found in a label, a sentence, a tooltip, a word handed to a helper and a tutorial\'s line, and a scroll or a field\'s name is not one', () => {
  const texts = everyLiteral(
    "a.textContent = `d20 ${face}+`; b.title = 'Ties broken by D20'; c.textContent = 'The dice gave your side its places'; d.textContent = 'A roll-off broke it'; " +
    "e.textContent = 'Recorded rolls'; f.textContent = 'Rerolled once'; g.textContent = 'Scroll to the top'; h.title = 'A role of its own'; i.textContent = 'Enrolled players'; " +
    "side.append(text('span', 'd20', 'timeline-tie')); export const RANDOM_TIE = 'Roll-off'; const rolls = board['rollOffs'], face = action['criticalRoll'];",
  );
  assert.deepEqual(dieWords([{ path: 'script', texts }]), [
    'script: "d20  +"', 'script: "Ties broken by D20"', 'script: "The dice gave your side its places"', 'script: "A roll-off broke it"',
    'script: "Recorded rolls"', 'script: "Rerolled once"', 'script: "d20"', 'script: "Roll-off"',
  ]);
  const lesson = tutorialLines({ title: 'Who acts first', steps: [{ at: { kind: 'Action' }, says: ['Pummel rolls for a critical.', 'It never crits at Instinct.'], concepts: ['critical'] }] });
  assert.deepEqual(dieWords([{ path: 'lesson', texts: lesson }]), ['lesson: "Pummel rolls for a critical."']);
});

// The round's two automatic moments read Round start and Round end (player-terminology.md, ## Round phases). The
// sentences are held by the retired words above; a label of one word handed to a helper or kept in a constant
// (`category: 'Upkeep'`, `title: 'Aftermath'`) is refused here, and so is a tutorial's line. The engine's own names
// stay: the interlude `upkeep`, the field `upkeepEnergy`, an element's id.
const MOMENT_LABEL = /^(Upkeep|Aftermath|UPKEEP|AFTERMATH)$/;
// A sentence of a tutorial or of the public site, which writes French too: the French words the moments had as well.
const MOMENT_WORDS = /(?<![\p{L}\d])(upkeeps?|aftermaths?|entretiens?|retombées?)(?![\p{L}\d])/iu;
const momentWords = files => files.flatMap(({ path, texts }) => texts
  .filter(text => /^(scenarios|showcase)\//.test(path) ? MOMENT_WORDS.test(text) : MOMENT_LABEL.test(text.trim()))
  .map(text => `${path}: "${text.trim().slice(0, 100)}"`));

test('no label of one word, no line of a tutorial and no sentence of the showcase says Upkeep or Aftermath', () => {
  assert.deepEqual(momentWords([...dieSources(), ...showcaseSources()]), []);
});

test('a moment\'s old word is found as a label of one word and in a tutorial\'s line, and the engine\'s names are not', () => {
  const texts = everyLiteral("const row = { title: 'Aftermath', category: 'Upkeep' }; small.textContent = 'UPKEEP'; step.interlude = 'upkeep'; el('upkeep-dialog'); passive['upkeepEnergy'];");
  assert.deepEqual(momentWords([{ path: 'script', texts }]), ['script: "Aftermath"', 'script: "Upkeep"', 'script: "UPKEEP"']);
  const lesson = tutorialLines({ steps: [{ says: ['Bleed takes Health each Upkeep.', 'It counts down at the end of each round.', "It ends in the round's aftermath."] }] });
  assert.deepEqual(momentWords([{ path: 'scenarios/tutorials/lesson.json', texts: lesson }]), [
    'scenarios/tutorials/lesson.json: "Bleed takes Health each Upkeep."', 'scenarios/tutorials/lesson.json: "It ends in the round\'s aftermath."',
  ]);
  const guide = scriptText("const en = `gains ${n} extra energy at each upkeep.`, fr = `gagne ${n} énergie de plus à chaque entretien.`, kept = 'au début de chaque round';");
  assert.deepEqual(momentWords([{ path: 'showcase/guide.mjs', texts: guide }]), [
    'showcase/guide.mjs: "gains   extra energy at each upkeep."', 'showcase/guide.mjs: "gagne   énergie de plus à chaque entretien."',
  ]);
});

// Every page a player reads speaks of "the game" and of a "notification service" (player-terminology.md,
// ## The game, ## Notifications, #1233, #1266, #1288): the host and the push service are the engineers' words. The
// admin pages and the pilot's speak to the operator, for whom "host" is the right word; the derived pictures hold no
// sentence. The battle view's own sources are read too, its subfolders included (#1356), as are the host's refusals
// to a player.
const PLAYER_MODULES = () => [
  ...readdirSync(join(root, 'table'))
    .filter(file => file.endsWith('.js') && !file.endsWith('.test.js') && !/^(admin|pilot)(-|\.)/.test(file))
    .filter(file => !['page-art.js', 'battle-page-art.js'].includes(file))
    .map(file => `table/${file}`),
  ...files('battle/src').filter(path => /\.[jt]s$/.test(path) && !/\.test\.[jt]s$/.test(path)),
];
const PLAYER_PAGES = () => readdirSync(join(root, 'table'))
  .filter(file => file.endsWith('.html') && !['admin.html', 'pilot.html'].includes(file))
  .map(file => `table/${file}`);
// The host's files whose refusals a player's page shows (`message`, read by `accountRequest` and the pages). The
// admin's, the pilot's, the console's practice and the session viewer are the operator's, in other files.
const PLAYER_ROUTES = ['Hosting/HttpHost.cs', 'Table/AccountApi.cs', 'Table/LobbyApi.cs', 'Table/TableApi.cs', 'Table/TableServer.cs',
  'Table/ScenariosApi.cs', 'Table/ScenarioPractices.cs', 'Table/PushTest.cs'].map(file => `src/DownfallArena.Cli/${file}`);
const ENGINEERS_WORDS = /(?<![\w-])hosts?(?![\w-])|\bpush[\s-]*services?\b/i;

const engineersWords = source => literals(source).map(({ text }) => text).filter(text => ENGINEERS_WORDS.test(text));

// The string literals of a C# file a person may read: not its comments, nor what it writes to the console, which
// the operator reads, nor an exception's text, which a bug throws and `HttpHost` never answers (#692).
const csharpSentences = source => source.split('\n')
  .filter(line => !/^\s*\/\//.test(line) && !/Console\.|Said\(|throw new/.test(line))
  .flatMap(line => [...line.matchAll(/\$?"((?:[^"\\]|\\.)*)"/g)].map(match => match[1]));

// A page's text, its tags, comments and scripts taken out: what a person reads of the markup, its text attributes too.
const pageText = html => html
  .replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
  .replace(/<[^>]+>/g, tag => ` ${[...tag.matchAll(/\b(?:alt|title|aria-label|placeholder|content|value)="([^"]*)"/gi)].map(match => match[1]).join(' ')} `);

test('no sentence of a player page tells a player "host" or "push service"', () => {
  const found = [
    ...PLAYER_MODULES().flatMap(path => engineersWords(read(path)).map(text => `${path}: "${text}"`)),
    ...PLAYER_PAGES().filter(path => ENGINEERS_WORDS.test(pageText(read(path)))).map(path => `${path}: the page's text`),
  ];
  assert.deepEqual(found, []);
});

test('no refusal of the host to a player tells them "host" or "push service"', () => {
  const found = PLAYER_ROUTES.flatMap(path => csharpSentences(read(path))
    .filter(text => ENGINEERS_WORDS.test(text) && !/^\w+\.\w+$/.test(text)).map(text => `${path}: "${text}"`));
  assert.deepEqual(found, []);
});

test('the player pages are every page but the operator\'s, and the scan reaches the seat page, the bell and the battle view', () => {
  const modules = PLAYER_MODULES();
  for (const path of ['table/table.js', 'table/inbox.js', 'table/account.js', 'table/lobby.js', 'table/push.js', 'table/battle-services.js', 'battle/src/live.ts',
    'battle/src/fx/burst.ts', 'battle/src/cue-art.js']) {
    assert.ok(modules.includes(path), path);
  }
  assert.ok(!modules.some(path => /admin|pilot/.test(path)), 'an admin page is the operator\'s');
  assert.ok(!modules.some(path => /\.test\.[jt]s$/.test(path)), 'a test is not a page');
  assert.ok(PLAYER_PAGES().includes('table/lobby.html'));
  assert.ok(!PLAYER_PAGES().includes('table/admin.html'));
  assert.deepEqual(engineersWords(read('table/table.js').replace("'Taking the place…';", "'Could not reach the host. Try again.';")), ['Could not reach the host. Try again.']);
});

test('the host\'s sentences are read, not its comments, its console or its error codes', () => {
  const source = '// the host\n    Console.WriteLine("the host");\n    throw new ArgumentException("A host with accounts off.");\n    return Problem(404, "Account.UnknownPushService", "This host keeps no notices.");';
  assert.deepEqual(csharpSentences(source), ['Account.UnknownPushService', 'This host keeps no notices.']);
  assert.deepEqual(csharpSentences(source).filter(text => ENGINEERS_WORDS.test(text) && !/^\w+\.\w+$/.test(text)), ['This host keeps no notices.']);
  assert.deepEqual(csharpSentences(read('src/DownfallArena.Cli/Table/AccountApi.cs').replace('"The game keeps no notices."', '"This host keeps no notices."'))
    .filter(text => ENGINEERS_WORDS.test(text) && !/^\w+\.\w+$/.test(text)), ['This host keeps no notices.']);
});

test('a page\'s text holds its words and every text attribute of a tag, not its ids', () => {
  assert.ok(ENGINEERS_WORDS.test(pageText('<b title="t" aria-label="the host">x</b>')));
  assert.ok(ENGINEERS_WORDS.test(pageText('<p>Confirmed by the host</p>')));
  assert.ok(!ENGINEERS_WORDS.test(pageText('<p id="host-notice" class="host" data-x="the host">x</p><!-- the host --><script>"the host"</script>')));
});

test('the player pages\' scanner finds "host" and "push service" in every spelling, and not in "hosted" or an id', () => {
  for (const text of ['Could not reach the host.', 'The HOST answered', 'Two Hosts', 'gone from its push service', 'Push-Service', 'push  services']) {
    assert.ok(ENGINEERS_WORDS.test(text), text);
  }
  assert.ok(!ENGINEERS_WORDS.test('the hosted table, or this computer at localhost, can notify.'));
  assert.ok(!ENGINEERS_WORDS.test('<p id="host-notice" class="host-notice">'), 'an id is not a sentence');
  assert.deepEqual(literals("// the host\nconst a = 'Could not reach the host. Try again.'; b = /host/;").map(({ text }) => text), ['Could not reach the host. Try again.']);
});

// #1341: the two fallbacks of a failed request are written once, in reach.js, and every page a player reads takes them
// from there; a page that writes its own copy, or a variant of it, drifts from the others.
const FALLBACK = /could\s+not\s+reach\s+the\s+(game|table)\s*[.,]|couldn.t\s+reach|the\s+game\s+(has\s+)?(answered|did\s+not\s+answer)|check\s+(your|the)\s+connection\s+and\s+try\s+again/i;
const fallbackCopies = source => literals(source).map(({ text }) => text).filter(text => FALLBACK.test(text));

test('the fallbacks of a failed request are written once, in reach.js, and no player page writes its own copy', () => {
  const found = PLAYER_MODULES().filter(path => path !== 'table/reach.js')
    .flatMap(path => fallbackCopies(read(path)).map(text => `${path}: "${text}"`));
  assert.deepEqual(found, []);
  assert.deepEqual(fallbackCopies(read('table/reach.js')).length, 2);
});

test('the fallback scan finds a copy, a variant and a template, and leaves the account check\'s own sentence', () => {
  const copies = ['Could not reach the game. Check your connection and try again.', 'Could not reach the table. Try again.', 'Could not reach the game, try again.',
    "Couldn't reach the game.", 'Could not  reach the game.', 'The game has answered 503.', 'The game did not answer. Try again.',
    'Could not save the note. Check your connection and try again.'];
  for (const copy of copies) assert.equal(fallbackCopies(`a = ${JSON.stringify(copy)};`).length, 1, copy);
  assert.equal(fallbackCopies('b = `The game answered ${status}.`;').length, 1);
  assert.equal(fallbackCopies("d = 'Could not reach the game to check your account. Reload the page to try again.';").length, 0);
});

// #1341: a failure is said through reachLine (or push.js's reachProblem), which reads the `unreached` mark; a page that
// shows `error.message` itself shows the browser's "Failed to fetch". What reads a message for another purpose is named.
const READS_A_MESSAGE = [
  'testForgot({ status: error.status, error: error.code, message: error.message })',
  "return error?.message ?? error?.code ?? 'no reason given';",
  'errors.add(event.message || event.error?.message,',
];
const shownMessages = source => source.split('\n')
  .filter(line => /\b(error|failure)\??\.message\b|\((error|failure) as \w+\)\.message\b/.test(line) && !/^\s*(\/\/|\*)/.test(line))
  .filter(line => !READS_A_MESSAGE.some(read => line.includes(read)));

test('no player page shows a failure\'s own message: it goes through reachLine, which reads the unreached mark', () => {
  const found = PLAYER_MODULES().filter(path => !['table/reach.js', 'table/push.js'].includes(path))
    .flatMap(path => shownMessages(read(path)).map(line => `${path}: ${line.trim()}`));
  assert.deepEqual(found, []);
  assert.equal(shownMessages("} catch (error) { problem(error.message || 'Could not read the tables.'); }").length, 1);
  assert.equal(shownMessages("text('opponent-problem', (error as Error).message);").length, 1, 'the battle view\'s TypeScript cast');
});

test('a stun immunity\'s plaque says the word the Plaques section gives it', () => {
  const plaques = terminology.slice(terminology.indexOf('## Plaques'), terminology.indexOf('## Tempo'));
  assert.match(plaques, new RegExp(`reads \`${IMMUNE_PLAQUE}\` on its plaque`));
});

test('a target\'s tag says the word the Target tags section gives it', () => {
  const tags = terminology.slice(terminology.indexOf('## Target tags'), terminology.indexOf('## Tempo'));
  assert.match(tags, new RegExp(`\\*\\*\\+ ${TARGET_TAG}\\*\\*`));
});
