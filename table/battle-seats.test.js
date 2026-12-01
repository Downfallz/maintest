import test from 'node:test';
import assert from 'node:assert/strict';
import { battleSeats, seatPath } from './battle-seats.js';
import { nextPath, signInPath } from './account.js';
const choices = [{ table: { id: 'one' }, seats: [{ seat: 'player1', token: 'first' }, { seat: 'player2', token: 'second' }] }, { table: { id: 'two' }, seats: [{ seat: 'player1', token: 'third' }] }];
// An answer as the browser gives it: its body read once, as text (reach.js's `readJson`).
const answered = body => ({ ok: true, status: 200, text: async () => JSON.stringify(body) });
const storage = { getItem: key => key === 'downfall.table.seats' ? JSON.stringify({ player1: 'first', player2: 'second' }) : '[]', setItem: () => assert.fail('Discovery must not write storage') };
function host(calls, invitations = []) { return async (path, options) => {
  calls.push({ path, body: JSON.parse(options.body) });
  return answered(path.endsWith('/resume') ? { tables: choices } : { invitations });
}; }

test('discovery keeps separate tables and both held viewpoints without reading either board', async () => {
  const calls = []; const result = await battleSeats('', storage, host(calls));
  assert.equal(result.choices.length, 3); assert.deepEqual(calls, [{ path: '/api/lobby/resume', body: { tokens: ['first', 'second'] } }]);
});
test('an explicit table never silently falls back to another saved table', async () => {
  assert.equal((await battleSeats('?table=missing', storage, host([]))).choices.length, 0);
  assert.deepEqual((await battleSeats('?table=two', storage, host([]))).choices.map(one => one.token), ['third']);
});
test('a linked invitation is offered for review and is never claimed', async () => {
  const calls = []; const result = await battleSeats('?player1=invite', null, host(calls, [{ kind: 'invitation', token: 'invite' }]));
  assert.equal(result.choices.length, 0); assert.equal(result.invitations.length, 1);
  assert.deepEqual(calls.map(one => one.path), ['/api/lobby/resume', '/api/lobby/invitations']);
});
test('a saved seat of a voided match names its table, and only the one the link asks for', async () => {
  const voided = async path => answered(path.endsWith('/resume') ? { tables: [], ended: [{ table: 'gone' }, { table: 'other' }] } : { invitations: [] });
  assert.deepEqual((await battleSeats('', storage, voided)).ended, ['gone', 'other']);
  assert.deepEqual((await battleSeats('?table=gone', storage, voided)).ended, ['gone']);
  assert.deepEqual((await battleSeats('', storage, host([]))).ended, [], 'a host before ADR 0163 says nothing of it');
});
test('a saved seat of a match the operator voided says why, in the operator\'s words', async () => {
  const voided = async path => answered(path.endsWith('/resume')
    ? { tables: [], ended: [{ table: 'gone', explanation: 'The match stopped answering after a host restart.' }, { table: 'other' }] } : { invitations: [] });
  assert.equal((await battleSeats('', storage, voided)).why, 'The match stopped answering after a host restart.');
  assert.equal((await battleSeats('?table=other', storage, voided)).why, null, 'a host before ADR 0176 says no reason');
});
test('an account refusal retains its status and never fetches a private board', async () => {
  await assert.rejects(battleSeats('', storage, async () => ({ ok: false, status: 401 })), error => error.status === 401);
});
test('a refusal says the game\'s status, and a fetch that never arrived is marked unreached (#1341)', async () => {
  await assert.rejects(battleSeats('', storage, async () => ({ ok: false, status: 500 })), error => error.message === 'The game answered 500. Try again.');
  await assert.rejects(battleSeats('', storage, async () => { throw new TypeError('Failed to fetch'); }), error => error.unreached === true);
  await assert.rejects(battleSeats('', storage, async () => ({ ok: true, status: 200, text: async () => '<!DOCTYPE html>' })),
    error => error.message === 'The game answered 200. Try again.' && !error.unreached);
});
test('storage-disabled links keep their exact seat while saved seats need no token in the address', () => {
  const choice = { ...choices[0].seats[0], table: choices[0].table };
  assert.equal(seatPath('/play', choice, storage), '/play?table=one&seat=player1');
  assert.equal(seatPath('/play', choice, null), '/play?table=one&seat=player1&player1=first');
});
test('sign-in returns to the battle but never a battle-like external or unexpected path', () => {
  assert.equal(nextPath(new URL(signInPath('/battle?table=one'), 'https://host').search), '/battle?table=one');
  for (const path of ['/battle-lab', '/battleevil', '/battle/elsewhere', '//evil/battle', '/\\evil/battle']) assert.equal(nextPath(`?next=${encodeURIComponent(path)}`), null);
});
