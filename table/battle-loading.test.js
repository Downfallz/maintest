import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { firstWords, loadingWords, seatOfAddress } from './battle-loading.js';

const table = (...seats) => ({ id: 't1', seats });
const bastien = { seat: 'player1', kind: 'person', name: 'bastien' };

test('the seat is read from the address a link or the lobby opens', () => {
  assert.equal(seatOfAddress('?player2=key&table=t1'), 'player2');
  assert.equal(seatOfAddress('?player1=key'), 'player1');
  assert.equal(seatOfAddress('?table=t1&seat=player2'), 'player2');
});

test('no seat is read from an address with both seats, none, or one the battle does not play', () => {
  assert.equal(seatOfAddress('?player1=a&player2=b&table=t1'), null);
  assert.equal(seatOfAddress('?table=t1'), null);
  assert.equal(seatOfAddress(''), null);
  assert.equal(seatOfAddress('?table=t1&seat=dealer'), null);
  assert.equal(seatOfAddress('?table=t1&seat=constructor'), null);
  // A recording and a practice say their own words.
  assert.equal(seatOfAddress('?replay=r1&seat=player2'), null);
  assert.equal(seatOfAddress('?scenario=sc-one&player2=key'), null);
});

test('before the host answers, the card says the seat the address names', () => {
  assert.deepEqual(loadingWords({ seat: 'player2' }), { title: 'Opening your battle', detail: 'You play Player 2.' });
});

test('with no seat in the address, the card says the browser\'s seats are being verified', () => {
  assert.deepEqual(loadingWords({}), { title: 'Opening your battle', detail: 'Verifying the seats saved in this browser…' });
});

test('one seat at a table names the other player', () => {
  assert.deepEqual(loadingWords({ seat: 'player2', table: table(bastien, { seat: 'player2', kind: 'person', name: 'Walker' }) }),
    { title: 'Opening your battle with bastien', detail: 'You play Player 2.' });
});

test('a bot is named as the lobby names it', () => {
  assert.equal(loadingWords({ seat: 'player1', table: table({ seat: 'player1', kind: 'person', name: 'Walker' }, { seat: 'player2', kind: 'bot', name: 'Hard' }) }).title,
    'Opening your battle with Hard\u00a0(bot)');
});

test('several other players are each named', () => {
  const four = table({ seat: 'player1', kind: 'person', name: 'Walker' }, { ...bastien, seat: 'player2' },
    { seat: 'player3', kind: 'person', name: 'luce' }, { seat: 'player4', kind: 'bot', name: 'Easy' });
  assert.equal(loadingWords({ seat: 'player1', table: four }).title, 'Opening your battle with bastien, luce and Easy\u00a0(bot)');
});

test('a seat with no name yet, or an open one, leaves the title plain', () => {
  for (const other of [{ seat: 'player1', kind: 'person', name: 'Player' }, { seat: 'player1', kind: 'open', name: 'Open seat' }, { seat: 'player1', kind: 'person', name: '' }]) {
    assert.deepEqual(loadingWords({ seat: 'player2', table: table(other, { seat: 'player2', kind: 'person', name: 'Walker' }) }),
      { title: 'Opening your battle', detail: 'You play Player 2.' });
  }
});

test('a seat this browser also holds is not named: two people at one device', () => {
  const hotseat = table({ seat: 'player1', kind: 'person', name: 'Walker' }, { seat: 'player2', kind: 'person', name: 'Walker' });
  assert.equal(loadingWords({ seat: 'player1', held: ['player1', 'player2'], table: hotseat }).title, 'Opening your battle');
});

test('a player invited by name is named before they sit', () => {
  assert.equal(loadingWords({ seat: 'player1', table: table({ seat: 'player1', kind: 'person', name: 'Walker' }, { seat: 'player2', kind: 'invited', name: 'luce' }) }).title,
    'Opening your battle with luce');
});

// The page's first paint, as battle.html writes it before any module: the inline script after the card says the
// same words as the module for the same address.
const PAGE = readFileSync(new URL('./battle.html', import.meta.url), 'utf8');

function firstPaint(search) {
  const card = /<div id="loading"([^>]*)>/.exec(PAGE);
  assert.ok(card, 'battle.html holds #loading');
  const words = {
    'load-title': /<strong id="load-title">([^<]*)</.exec(PAGE)[1],
    'load-detail': /<p id="load-detail">([^<]*)</.exec(PAGE)[1],
  };
  const script = /<div id="loading"[\s\S]*?<\/div>\s*(?:<!--[\s\S]*?-->\s*)?<script>([\s\S]*?)<\/script>/.exec(PAGE);
  assert.ok(script, 'an inline script follows the card');
  let hidden = / hidden(\s|$|=)/.test(card[1]);
  const element = id => ({
    get textContent() { return words[id]; }, set textContent(value) { words[id] = value; },
    get hidden() { return hidden; }, set hidden(value) { if (id === 'loading') hidden = value; },
  });
  runInNewContext(script[1], { location: { search }, URLSearchParams, document: { getElementById: element } });
  return { hidden, title: words['load-title'], detail: words['load-detail'] };
}

test('the first paint shows the card with the seat the address names, a practice as one, and no card for a recording', () => {
  assert.deepEqual(firstWords('?player2=key&table=t1'), { hidden: false, title: 'Opening your battle', detail: 'You play Player 2.' });
  assert.deepEqual(firstWords('?scenario=sc-one'), { hidden: false, title: 'Opening the practice', detail: 'Setting the board at the top of its round…' });
  assert.equal(firstWords('?replay=r1&seat=player2').hidden, true);
});

test('battle.html\'s first paint says what the module says, before any module arrives', () => {
  for (const search of ['?player2=key&table=t1', '?player1=key', '?table=t1&seat=player2', '?table=t1', '', '?player1=a&player2=b', '?replay=r1&seat=player2', '?scenario=sc-one', '?scenario=sc-one&player2=key', '?table=t1&seat=constructor', '?table=t1&seat=dealer']) {
    const painted = firstPaint(search), said = firstWords(search);
    assert.equal(painted.hidden, said.hidden, search);
    if (!said.hidden) assert.deepEqual([painted.title, painted.detail], [said.title, said.detail], search);
  }
});
