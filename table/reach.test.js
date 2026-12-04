import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UNREACHABLE, answeredWith, ownMessage, reach, reachLine, readText } from './reach.js';

test('the two fallbacks say "the game", and each says to try again', () => {
  assert.equal(UNREACHABLE, 'Could not reach the game. Try again.');
  assert.equal(answeredWith(502), 'The game answered 502. Try again.');
});

test('a fetch that never arrived is marked unreached, and reads as UNREACHABLE, not as the browser\'s words', async () => {
  for (const failure of [new TypeError('Failed to fetch'), new TypeError('NetworkError when attempting to fetch resource.'), new DOMException('The operation timed out.', 'TimeoutError')]) {
    const error = await reach(async () => { throw failure; }, '/api/lobby').catch(caught => caught);
    assert.equal(error, failure);
    assert.equal(error.unreached, true);
    assert.equal(reachLine(error), UNREACHABLE);
  }
});

test('a fetch that rejects with nothing is still an error, marked unreached', async () => {
  const error = await reach(async () => { throw undefined; }).catch(caught => caught);
  assert.ok(error instanceof Error);
  assert.equal(error.unreached, true);
});

test('an answer is passed on as it came, a refusal too: reaching the game is all that is judged', async () => {
  const answer = { ok: false, status: 503 };
  let asked;
  assert.equal(await reach(async (...args) => { asked = args; return answer; }, '/api/x', { method: 'POST' }), answer);
  assert.deepEqual(asked, ['/api/x', { method: 'POST' }]);
});

test('a failure that reached the game keeps its own sentence, and one with no words falls back', () => {
  assert.equal(reachLine(new Error('That table is full.')), 'That table is full.');
  assert.equal(reachLine(new TypeError('Cannot read properties of undefined (reading \'id\')')), 'Cannot read properties of undefined (reading \'id\')');
  assert.equal(reachLine(new Error('')), UNREACHABLE);
  assert.equal(reachLine(undefined), UNREACHABLE);
});

test('an answer cut off while it was read is marked unreached, and a frozen failure is replaced by one that can carry the mark', async () => {
  const cut = await readText({ text: async () => { throw new TypeError('network error'); } }).catch(caught => caught);
  assert.equal(cut.unreached, true);
  assert.equal(await readText({ text: async () => 'body' }), 'body');
  const frozen = await reach(async () => { throw Object.freeze(new TypeError('Failed to fetch')); }).catch(caught => caught);
  assert.equal(frozen.unreached, true);
  assert.equal(reachLine(frozen), UNREACHABLE);
});

test('the game\'s own sentence is a JSON message only; a line of text or a page of HTML is a proxy\'s (#1341, #1357)', () => {
  assert.equal(ownMessage('{"error":"Note.NotRecording","message":"This table is not recording a session, so it has nowhere to keep a note."}'),
    'This table is not recording a session, so it has nowhere to keep a note.');
  assert.equal(ownMessage('{"message":"That table is full."}'), 'That table is full.');
  assert.equal(ownMessage('{"error":"Seat.NotWaiting"}'), null);
  assert.equal(ownMessage('{"message":"  "}'), null);
  assert.equal(ownMessage('{"message":42}'), null);
  assert.equal(ownMessage('upstream request timeout'), null, 'the ingress\'s line of text');
  assert.equal(ownMessage('<!DOCTYPE html><title>502 Bad gateway</title>'), null);
  assert.equal(ownMessage('null'), null);
  assert.equal(ownMessage(''), null);
  assert.equal(ownMessage(undefined), null);
});
