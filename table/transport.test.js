import { test } from 'node:test';
import assert from 'node:assert/strict';
import { httpTransport, parseEvents, replayTransport } from './transport.js';

// The stub is the shape studio/backend.test.js uses: a recorded call and a canned answer, no network.
function stub(answer = { status: 200, body: '{"seat":"player1"}' }) {
  const calls = [];
  const fetchImpl = async (path, options) => {
    calls.push({ path, options });
    return {
      status: answer.status,
      ok: answer.status >= 200 && answer.status < 300,
      text: async () => answer.body,
    };
  };
  return { calls, fetchImpl };
}

test('a transport speaks for one seat and carries its token on every call', async () => {
  const { calls, fetchImpl } = stub();
  const transport = httpTransport('player2', 'abc', fetchImpl);

  await transport.seat();
  await transport.session();

  assert.deepEqual(calls.map(call => call.path), ['/api/seat/player2', '/api/session']);
  assert.ok(calls.every(call => call.options.headers['X-Seat-Token'] === 'abc'));
});

test('a decision is posted as json, which is also what the host requires of a write', async () => {
  const { calls, fetchImpl } = stub({ status: 204, body: '' });
  const transport = httpTransport('player1', 'abc', fetchImpl);

  const answer = await transport.decide({ kind: 'Speed', creature: 1, speed: 'Quick' });

  assert.equal(calls[0].path, '/api/seat/player1/decision');
  assert.equal(calls[0].options.method, 'POST');
  assert.equal(calls[0].options.headers['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(calls[0].options.body), { kind: 'Speed', creature: 1, speed: 'Quick' });
  assert.equal(answer.status, 204);
  assert.equal(answer.body, null);
});

test('a concession is posted to the seat as JSON, with nothing to say but which seat (ADR 0087)', async () => {
  const { calls, fetchImpl } = stub({ status: 200, body: '{"winner":"player2","reason":"Concession"}' });
  const transport = httpTransport('player1', 'abc', fetchImpl);

  const answer = await transport.concede();

  assert.equal(calls[0].path, '/api/seat/player1/concede');
  assert.equal(calls[0].options.method, 'POST');
  assert.equal(calls[0].options.headers['X-Seat-Token'], 'abc');
  // The host refuses a write that does not say it is JSON (HttpHost.CrossSite): an empty body still does.
  assert.equal(calls[0].options.headers['Content-Type'], 'application/json');
  assert.equal(calls[0].options.body, '{}');
  assert.deepEqual(answer.body, { winner: 'player2', reason: 'Concession' });
});

// One route for both seats, because the seat a note belongs to is the token's and not the path's.
test('a note is posted to one route, carrying the seat token that wrote it', async () => {
  const { calls, fetchImpl } = stub({ status: 204, body: '' });
  const transport = httpTransport('player2', 'abc', fetchImpl);

  const answer = await transport.note({ kind: 'Lookup', text: '' });

  assert.equal(calls[0].path, '/api/notes');
  assert.equal(calls[0].options.method, 'POST');
  assert.equal(calls[0].options.headers['X-Seat-Token'], 'abc');
  assert.deepEqual(JSON.parse(calls[0].options.body), { kind: 'Lookup', text: '' });
  assert.equal(answer.status, 204);
});

test('a refusal keeps the reason the host gave as json, and a proxy\'s page or line of text is no body (#1341, #1357)', async () => {
  const late = httpTransport('player1', 'abc', stub({ status: 409, body: '{"error":"Seat.NotWaiting"}' }).fetchImpl);
  const refused = httpTransport('player1', 'abc', stub({ status: 403, body: '{"error":"Seat.NotYours","message":"This token is player2\'s."}' }).fetchImpl);
  const proxy = httpTransport('player1', 'abc', stub({ status: 502, body: '<!DOCTYPE html><title>502 Bad gateway</title>' }).fetchImpl);
  const ingress = httpTransport('player1', 'abc', stub({ status: 504, body: 'upstream request timeout' }).fetchImpl);

  assert.equal((await late.decide({})).body.error, 'Seat.NotWaiting');
  assert.equal((await refused.seat()).body.message, "This token is player2's.");
  assert.deepEqual(await proxy.seat(), { status: 502, ok: false, body: null });
  assert.deepEqual(await ingress.seat(), { status: 504, ok: false, body: null });
});

test('a transport without a seat or a token refuses to exist', () => {
  assert.throws(() => httpTransport('player3', 'abc'), /neither player1 nor player2/);
  assert.throws(() => httpTransport('player1', ''), /token/);
});

// What the host starts a decision's clock on: the page naming the asking it has drawn. It is the asking and
// not a flag, because one seat is asked several questions in a row and the second must not inherit the first's
// moment. An ordinary poll names none.
test('a poll names the asking the page has drawn, or names none', async () => {
  const { calls, fetchImpl } = stub();
  const transport = httpTransport('player1', 'abc', fetchImpl);

  await transport.seat(0, 7);
  await transport.seat(4, 8);
  await transport.seat(4);
  await transport.seat(0);

  assert.deepEqual(calls.map(call => call.path), [
    '/api/seat/player1?shown=7',
    '/api/seat/player1?since=4&shown=8',
    '/api/seat/player1?since=4',
    '/api/seat/player1',
  ]);
});

// Zero is an asking like any other, so it must not be dropped the way a falsy flag would have been.
test('the first asking is acknowledged even when it is numbered zero', async () => {
  const { calls, fetchImpl } = stub();

  await httpTransport('player1', 'abc', fetchImpl).seat(0, 0);

  assert.equal(calls[0].path, '/api/seat/player1?shown=0');
});

// The seat route's other query parameter, and the only thing it trims: the board and the options come whole on
// every poll because they are a snapshot, and the feed is a log the page already holds part of.
test('a poll asks only for the feed entries it has not seen', async () => {
  const { calls, fetchImpl } = stub();
  const transport = httpTransport('player1', 'abc', fetchImpl);

  await transport.seat(0);
  await transport.seat(42);

  assert.deepEqual(calls.map(call => call.path), ['/api/seat/player1', '/api/seat/player1?since=42']);
});

test('a poll with nothing held asks for the feed from the start', async () => {
  const { calls, fetchImpl } = stub();
  const transport = httpTransport('player1', 'abc', fetchImpl);

  await transport.seat();

  assert.deepEqual(calls.map(call => call.path), ['/api/seat/player1']);
});

test('the notices calls carry the seat token, and forgetting sends an empty body so the fence lets it through', async () => {
  const calls = [];
  const transport = httpTransport('player2', 'beef', async (path, options) => { calls.push({ path, options }); return { status: 200, ok: true, text: async () => '{"publicKey":"BP8"}' }; });

  await transport.pushKey();
  await transport.push({ endpoint: 'https://push.example/x', keys: { p256dh: 'a', auth: 'b' } });
  await transport.forgetPush();
  await transport.pushTest();

  assert.deepEqual(calls.map(call => [call.options.method, call.path]), [['GET', '/api/lobby/push'], ['PUT', '/api/lobby/push'], ['DELETE', '/api/lobby/push'], ['POST', '/api/lobby/push/test']]);
  assert.equal(calls[1].options.headers['Content-Type'], 'application/json');
  assert.equal(calls[2].options.body, '{}');
  assert.ok(calls.every(call => call.options.headers['X-Seat-Token'] === 'beef'));
});

const replayed = JSON.stringify({
  id: 'x', outcome: { winner: 'player2', reason: 'Elimination' }, catalogue: { cards: [] },
  boards: { player1: { roundNumber: 6, allies: [{ id: 1 }] }, player2: { roundNumber: 6, allies: [{ id: 4 }] } },
  feed: [{ sequence: 3, event: { kind: 'RoundEnded' } }, { sequence: 9, event: { kind: 'CombatActionResolved' } }],
});

test('a replay asks the host for its session once, carrying the operator token it holds, and serves it as a finished seat', async () => {
  const { calls, fetchImpl } = stub({ status: 200, body: replayed });
  const transport = replayTransport('20261031 x', 'player2', 'op', fetchImpl);

  const [seat, catalogue] = await Promise.all([transport.seat(0), transport.catalogue()]);
  await transport.seat(10);

  assert.equal(calls.length, 1);
  assert.equal(calls[0].path, '/api/lobby/tables/20261031%20x/replay');
  assert.equal(calls[0].options.headers['X-Seat-Token'], 'op');
  assert.equal(seat.body.over, true);
  assert.equal(seat.body.replay, true);
  assert.equal(seat.body.waitingFor, null);
  assert.deepEqual(seat.body.board.allies, [{ id: 4 }]);
  assert.equal(seat.body.feedNext, 10);
  assert.deepEqual(catalogue.body, { cards: [] });
});

test('a replay decides nothing, and asks again after a refusal', async () => {
  const { calls, fetchImpl } = stub({ status: 403, body: '{"message":"Not the operator."}' });
  const transport = replayTransport('x', 'player1', null, fetchImpl);

  const refused = await transport.seat(0);
  await transport.seat(0);
  const decided = await transport.decide({ kind: 'Speed' });

  assert.equal(refused.ok, false);
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[0].options.headers, {});
  assert.equal(decided.ok, false);
});

test('without the operator token, a replay asks the same route bare: a platform sign-in or a player\'s account answers it', async () => {
  const { calls, fetchImpl } = stub({ status: 200, body: replayed });
  const transport = replayTransport('20261031 x', 'player1', null, fetchImpl);

  const seat = await transport.seat(0);

  assert.equal(calls[0].path, '/api/lobby/tables/20261031%20x/replay');
  assert.deepEqual(calls[0].options.headers, {});
  assert.deepEqual(seat.body.board.allies, [{ id: 1 }]);
});

test('server-sent events are cut at the blank line, comments dropped, and the unfinished one kept for later', () => {
  const parsed = parseEvents('event: ready\ndata: 3\n\n: keep-alive\n\nevent: changed\ndata: 4\n\nevent: chan');

  assert.deepEqual(parsed.events, [{ event: 'ready', data: '3' }, { event: 'message', data: '' }, { event: 'changed', data: '4' }]);
  assert.equal(parsed.rest, 'event: chan');
  assert.deepEqual(parseEvents(''), { events: [], rest: '' });
});

test('the events call reads the stream under the seat token and tells of each change until the host closes it', async () => {
  const calls = [];
  const chunks = ['event: ready\ndata: 1\n\n', ': keep-alive\n\nevent: changed\nda', 'ta: 2\n\n'].map(text => new TextEncoder().encode(text));
  const body = { getReader: () => ({ read: async () => (chunks.length ? { value: chunks.shift(), done: false } : { value: undefined, done: true }) }) };
  const transport = httpTransport('player1', 'cafe', async (path, options) => { calls.push({ path, options }); return path.endsWith('/negotiate') ? { status: 404, ok: false } : { status: 200, ok: true, body }; });
  const heard = [];

  const answer = await transport.events(event => heard.push(event), new AbortController().signal);

  // A host without a relay (ADR 0165) is asked first, and read through its own stream.
  assert.equal(calls[0].path, '/api/seat/player1/negotiate');
  assert.equal(calls[1].path, '/api/seat/player1/events');
  assert.equal(calls[1].options.headers['X-Seat-Token'], 'cafe');
  assert.deepEqual(heard, [{ event: 'ready', data: '1' }, { event: 'changed', data: '2' }]);
  assert.equal(answer.ok, true);
});

test('a stream the host refuses is answered as refused, with nothing read', async () => {
  const transport = httpTransport('player1', 'cafe', async () => ({ status: 403, ok: false, body: null }));

  assert.deepEqual(await transport.events(() => assert.fail('nothing to hear'), new AbortController().signal), { status: 403, ok: false });
});

test('a reaction is posted to the seat by its name alone (ADR 0173)', async () => {
  const { calls, fetchImpl } = stub({ status: 200, body: '{"reaction":{"sequence":1}}' });
  const transport = httpTransport('player2', 'abc', fetchImpl);

  await transport.react('good-game');

  assert.equal(calls[0].path, '/api/seat/player2/reaction');
  assert.equal(calls[0].options.method, 'POST');
  assert.equal(calls[0].options.headers['X-Seat-Token'], 'abc');
  assert.equal(calls[0].options.body, '{"reaction":"good-game"}');
});

test('what a seat was shown is put to the seat as the last feed sequence (ADR 0194)', async () => {
  const { calls, fetchImpl } = stub({ status: 200, body: '{"seen":{"sequence":12}}' });
  const transport = httpTransport('player1', 'abc', fetchImpl);

  await transport.seen(12);

  assert.equal(calls[0].path, '/api/seat/player1/seen');
  assert.equal(calls[0].options.method, 'PUT');
  assert.equal(calls[0].options.headers['X-Seat-Token'], 'abc');
  assert.equal(calls[0].options.body, '{"sequence":12}');
  // Sent as the page is hidden too: the browser keeps the request going after the page goes.
  assert.equal(calls[0].options.keepalive, true);
});

test('a replay says nothing of what it showed: it asks the host nothing', async () => {
  const { calls, fetchImpl } = stub({ status: 200, body: replayed });
  const transport = replayTransport('x', 'player1', null, fetchImpl);

  const answer = await transport.seen(4);

  assert.equal(calls.length, 0);
  assert.equal(answer.ok, false);
});

test('a seat request that never reached the game is marked unreached, a replay\'s too, so the page says the shared fallback (#1341)', async () => {
  const offline = async () => { throw new TypeError('Failed to fetch'); };
  await assert.rejects(httpTransport('player1', 'tok', offline).decide({}), error => error instanceof TypeError && error.unreached === true);
  await assert.rejects(replayTransport('t1', 'player1', null, offline).seat(0), error => error.unreached === true);
});

test('an answer cut off while it was read is marked unreached too, so the page says the shared fallback (#1341)', async () => {
  const cut = async () => ({ status: 200, ok: true, text: async () => { throw new TypeError('network error'); } });
  await assert.rejects(httpTransport('player1', 'tok', cut).seat(0), error => error.unreached === true);
});
