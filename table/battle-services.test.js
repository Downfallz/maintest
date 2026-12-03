import test from 'node:test';
import assert from 'node:assert/strict';
import { createBattleServices } from './battle-services.js';
const tick = () => new Promise(resolve => setImmediate(resolve));
function harness({ permission = 'default', hotseat = false, held = false, supported = true } = {}) {
  const calls = [];
  let subscription = held ? sub() : null;
  function sub() { return { options: { applicationServerKey: new Uint8Array([1, 2, 3]) }, toJSON: () => ({ endpoint: 'local-test' }), unsubscribe: async () => { calls.push('unsubscribe'); subscription = null; } }; }
  const registration = { pushManager: { getSubscription: async () => subscription, subscribe: async () => { calls.push('subscribe'); return subscription = sub(); } },
    showNotification: async () => { calls.push('page-test'); }, getNotifications: async () => [{ tag: 'test:page' }] };
  const scope = { navigator: supported ? { serviceWorker: { register: async () => registration, ready: Promise.resolve(registration) } } : {},
    PushManager: {}, Notification: { permission, requestPermission: async () => { calls.push('permission'); scope.Notification.permission = permission === 'denied' ? 'denied' : 'granted'; return scope.Notification.permission; } } };
  const transport = { pushKey: async () => ({ ok: true, body: { publicKey: 'AQID' } }),
    push: async () => { calls.push('bind'); return { ok: true }; }, forgetPush: async () => { calls.push('forget'); return { ok: true }; },
    pushTest: async () => { calls.push('host-test'); return { ok: true, body: { message: 'Sent.' } }; },
    note: async body => { calls.push(body); return { ok: true }; } };
  const control = createBattleServices({ onChange() {}, scope });
  control.reset(transport, hotseat ? [transport, transport] : [transport]);
  control.receive({ recording: true, over: false }); control.setOnline(true);
  return { control, calls, scope, transport, registration };
}
test('opening a seat offers notices without asking permission or making a subscription', async () => {
  const h = harness(); await tick(); assert.deepEqual(h.calls, []); assert.equal(h.control.model().notice.disabled, false);
  await h.control.toggle(); assert.deepEqual(h.calls, ['permission', 'subscribe', 'bind']);
  assert.equal(h.control.model().canTest, true); await h.control.test();
  assert.deepEqual(h.calls.slice(-2), ['page-test', 'host-test']); assert.match(h.control.model().message, /Two notices/);
  await h.control.toggle(); assert.deepEqual(h.calls.slice(-2), ['unsubscribe', 'forget']);
});
test('denied and unsupported browsers explain why without subscribing or testing', async () => {
  for (const options of [{ permission: 'denied' }, { supported: false }]) {
    const h = harness(options); await tick(); assert.equal(h.control.model().notice.disabled, true);
    assert.match(h.control.model().notice.label, /blocked|cannot notify/); await h.control.toggle(); await h.control.test(); assert.deepEqual(h.calls, []);
  }
});
test('both held seats rebind an existing endpoint for server suppression and offer no test', async () => {
  const h = harness({ hotseat: true, held: true }); await tick(); assert.deepEqual(h.calls, ['bind', 'bind']);
  assert.match(h.control.model().notice.label, /both seats/); assert.equal(h.control.model().canTest, false);
  await h.control.toggle(); await h.control.test(); assert.deepEqual(h.calls, ['bind', 'bind']);
});
test('late permission does not subscribe or bind after a seat switch', async () => {
  const h = harness(); await tick(); let done;
  h.scope.Notification.requestPermission = () => new Promise(resolve => { done = resolve; });
  const pending = h.control.toggle(); h.control.reset(); done('granted'); await pending;
  assert.deepEqual(h.calls, []); assert.equal(h.control.model().notice.hidden, true);
});
test('a late worker does not bind a subscription after access loss', async () => {
  const h = harness({ held: true }); let done;
  h.scope.navigator.serviceWorker.ready = new Promise(resolve => { done = resolve; });
  await tick(); h.control.reset(); done(h.registration); await tick(); assert.deepEqual(h.calls, []);
});
test('the model names the seat it belongs to and says when its view has not arrived yet', () => {
  const control = createBattleServices({ onChange() {}, scope: {} });
  control.reset({}, [], 'one:player1');
  assert.equal(control.model().owner, 'one:player1'); assert.equal(control.model().loaded, false);
  control.receive({ recording: true, over: true }); assert.equal(control.model().loaded, true);
  control.reset(); assert.equal(control.model().owner, null);
});
test('the switch says it is this device\'s, for every game, and where what pops up is chosen', async () => {
  const h = harness(); await tick();
  assert.match(h.control.model().where, /this device's, for every game/);
  assert.match(h.control.model().where, /Settings, Notifications/);
  const both = harness({ hotseat: true }); await tick();
  assert.equal(both.control.model().where, '', 'a page holding both seats offers no switch to explain');
});
test('the offer of pop-ups reads the seat\'s switch once its worker is read, and Turn on is the switch turned on', async () => {
  const fresh = createBattleServices({ onChange() {}, scope: {} });
  assert.deepEqual(fresh.offerState(), { ready: false, where: 'in Match settings' }, 'no seat: nothing to offer');
  const h = harness(); await tick();
  assert.deepEqual(h.control.offerState(), { ready: true, keyed: true, subscribed: false, permission: 'default', hotseat: false, where: 'in Match settings' }, 'the switch Turn on turns on is this page\'s own (#1160)');
  const after = await h.control.turnOn();
  assert.deepEqual(h.calls, ['permission', 'subscribe', 'bind']);
  assert.equal(after.subscribed, true);
  await h.control.turnOn();
  assert.equal(h.calls.length, 3, 'on is not turned on twice');
});
test('the offer sees both seats here, and a browser that cannot push but heard the host\'s key', async () => {
  const both = harness({ hotseat: true }); await tick();
  assert.equal(both.control.offerState().hotseat, true);
  const unable = harness({ supported: false }); await tick();
  assert.equal(unable.control.offerState().ready, true, 'the card decides by platform: an iPhone outside the home screen is given the steps');
  assert.equal(unable.control.offerState().keyed, true);
  const offline = harness(); await tick(); offline.control.setOnline(false);
  assert.equal(offline.control.offerState().ready, false);
  assert.equal(offline.control.offerState().where, 'in Match settings', 'a Turn on that ends offline still points to this page\'s switch (#1160)');
});
test('a practice seat shows no switch and makes no offer: no lobby route answers its token', async () => {
  const h = harness(); await tick();
  h.control.receive({ recording: true, over: false, practice: { tutorial: { order: 1 } } });
  assert.equal(h.control.model().notice.hidden, true);
  assert.deepEqual(h.control.offerState(), { ready: false, where: 'in Match settings' });
});
test('a subscription the browser already held is kept when the host refuses a seat', async () => {
  const h = harness({ held: true });
  h.transport.push = async () => { h.calls.push('refused'); return { ok: false, status: 403 }; };
  await tick(); await tick();
  // The held one was refused on reading too: the page shows the switch off, and turning it on is refused again.
  assert.equal(h.control.model().notice.label, 'Notify me when it\'s my turn');
  h.calls.length = 0;
  await h.control.toggle();
  assert.equal(h.calls.includes('unsubscribe'), false, 'the account\'s device keeps its subscription');
  assert.equal(h.control.model().message, 'The game could not save notifications. Try again.');
});
test('a push service the host does not send to is said without asking for a retry that cannot work (#1175)', async () => {
  const h = harness();
  // Shaped as LobbyApiTests.A_subscription_on_a_push_service_the_host_does_not_know_is_refused_and_nothing_is_kept gets it.
  // The host's own sentence is shown, so the two never drift apart (#1233): a sentence of the host's other than the page's fallback.
  h.transport.push = async () => ({ ok: false, status: 400, body: { error: 'Lobby.UnknownPushService', message: 'The host\'s own sentence. Try another browser.' } });
  await tick();
  await h.control.toggle();
  assert.equal(h.control.model().message, 'The host\'s own sentence. Try another browser.');
  assert.doesNotMatch(h.control.model().message, /try again/i);
  assert.ok(h.calls.includes('unsubscribe'), 'the subscription this page made is let go of');
});
test('a push service the host does not send to, with no sentence of the host\'s, is said in the page\'s own (#1233)', async () => {
  const h = harness();
  h.transport.push = async () => ({ ok: false, status: 400, body: { error: 'Lobby.UnknownPushService' } });
  await tick();
  await h.control.toggle();
  assert.equal(h.control.model().message, 'This browser\'s notification service is not one the game can send to. Try another browser.');
});
test('a test on a push service the host does not send to lets the subscription go and hides the test (#1209)', async () => {
  const h = harness({ held: true }); await tick();
  h.transport.pushTest = async () => { h.calls.push('host-test'); return { ok: false, status: 400, body: { error: 'Lobby.UnknownPushService', message: 'This browser\'s notification service is not one the game can send to. Try another browser.' } }; };
  await h.control.test();
  assert.deepEqual(h.calls.slice(-2), ['host-test', 'unsubscribe']);
  assert.equal(h.control.model().testShown, false); assert.match(h.control.model().message, /not one the game can send to/);
});
test('a test whose local unsubscribe fails keeps the game\'s answer, not a browser refusal (#1355)', async () => {
  const h = harness({ held: true }); await tick();
  const held = await h.registration.pushManager.getSubscription();
  held.unsubscribe = async () => { h.calls.push('unsubscribe'); throw new DOMException('Could not unsubscribe.', 'InvalidStateError'); };
  h.transport.pushTest = async () => { h.calls.push('host-test'); return { ok: false, status: 400, body: { error: 'Lobby.UnknownPushService', message: 'This browser\'s notification service is not one the game can send to. Try another browser.' } }; };
  await h.control.test();
  assert.deepEqual(h.calls.slice(-2), ['host-test', 'unsubscribe']);
  assert.match(h.control.model().message, /not one the game can send to/);
  assert.doesNotMatch(h.control.model().message, /could not turn notifications on/);
  assert.equal(h.control.model().testShown, false, 'the game forgot it: the test is no longer offered');
});
