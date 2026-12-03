import test from 'node:test';
import assert from 'node:assert/strict';
import { finishWords, keepWaysNote, mountWays, removeWay, removeWords, takeWaysNote, wayHint, wayName, wayRows } from './ways.js';

// Shaped as the host answers: GET /api/account/identities and /api/me (AccountIdentitiesApiTests, AccountApiTests).
const me = { accounts: 'signin', signIn: [{ provider: 'google', clientId: 'g-client' }, { provider: 'discord', clientId: '1311' }] };

function tab() {
  const store = new Map();
  return { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value), removeItem: key => store.delete(key), store };
}

test('the account\'s ways come first, then the ways the host offers that it does not use', () => {
  const rows = wayRows([{ provider: 'google', removable: false }], me);

  assert.deepEqual(rows.map(row => [row.provider, row.held]), [['google', true], ['discord', false]]);
  assert.equal(rows[0].removable, false, 'the host said the only way in cannot be removed');
  assert.equal(rows[1].clientId, '1311');
});

test('a way is removable where the host says so, and only there', () => {
  const rows = wayRows([{ provider: 'google', removable: true }, { provider: 'discord', removable: true }], me);

  assert.deepEqual(rows.map(row => [row.provider, row.removable]), [['google', true], ['discord', true]]);
});

test('a way the host no longer offers is still listed, to remove', () => {
  const rows = wayRows([{ provider: 'google' }, { provider: 'retired' }], me);

  assert.deepEqual(rows.map(row => [row.name, row.held]), [['Google', true], ['Retired', true], ['Discord', false]]);
});

test('a provider this page cannot draw a button for is not offered to add', () => {
  const rows = wayRows([{ provider: 'google' }], { ...me, signIn: [...me.signIn, { provider: 'facebook', clientId: 'f' }] });

  assert.deepEqual(rows.map(row => row.provider), ['google', 'discord']);
});

// Shaped as the host answers a removal that stopped before its binding went (AccountIdentitiesApiTests,
// A_removal_stopped_before_its_binding_went_is_listed_as_pending_so_the_page_can_finish_it, #1262).
const stopped = [{ provider: 'google', removable: false, pending: false }, { provider: 'discord', removable: true, pending: true }];

test('a way whose removal stopped is listed apart, to finish removing, and not offered to add', () => {
  const rows = wayRows(stopped, me);

  assert.deepEqual(rows.map(row => [row.provider, row.held, row.pending]), [['google', true, false], ['discord', true, true]]);
  assert.equal(wayHint(rows[1]), 'Its removal did not finish. You no longer sign in with it.');
});

test('finishing a removal that stopped is a DELETE of that way, and says it is removed', async () => {
  const doc = page();
  const session = tab();
  session.setItem('downfall.recentSignIn', JSON.stringify({ value: 'R', at: Date.now() }));
  const asked = [];
  const answers = [{ identities: stopped }, { identities: [{ provider: 'google', removable: false, pending: false }] }];
  const ways = mountWays(doc, { request: async (path, body, _, method) => { asked.push([path, method]); return answers.shift(); }, session });
  ways.setAccount({ id: 'a1', username: 'MarkF' }, me);
  await ways.shown('account');
  const dialog = doc.getElementById('action-dialog');
  dialog.showModal = () => { dialog.returnValue = 'confirm'; dialog.listeners.close(); };
  const finish = doc.getElementById('ways-list').children[1].children.at(-1);

  await finish.listeners.click();

  assert.equal(finish.textContent, 'Finish removing');
  assert.equal(finish['aria-label'], 'Finish removing Discord');
  assert.deepEqual(asked, [['/api/account/identities', undefined], ['/api/account/identities/discord', 'DELETE']]);
  assert.equal(doc.getElementById('ways-note').textContent, 'Discord removed.');
  assert.equal(doc.getElementById('action-title').textContent, 'Finish removing Discord?');
  assert.equal(doc.getElementById('action-detail').textContent, finishWords('discord').detail);
});

// A host of the revision before #1289 still refuses a removal that already went through; the way is gone all the same.
for (const [pending, said] of [[true, 'Discord removed.'], [false, 'Discord removed.']]) {
  test(`a ${pending ? 'finish' : 'removal'} the host says went through already reads the list again and says removed, not a refusal`, async () => {
    const doc = page();
    const session = tab();
    session.setItem('downfall.recentSignIn', JSON.stringify({ value: 'R', at: Date.now() }));
    const held = pending ? stopped : [{ provider: 'google', removable: true, pending: false }, { provider: 'discord', removable: true, pending: false }];
    const reads = [{ identities: held }, { identities: [{ provider: 'google', removable: false, pending: false }] }];
    const gone = Object.assign(new Error('This account does not use that way to sign in.'), { status: 404, code: 'Account.IdentityNotLinked' });
    const ways = mountWays(doc, { request: async (path, body, _, method) => { if (method === 'DELETE') throw gone; return reads.shift(); }, session });
    ways.setAccount({ id: 'a1', username: 'MarkF' }, me);
    await ways.shown('account');
    const dialog = doc.getElementById('action-dialog');
    dialog.showModal = () => { dialog.returnValue = 'confirm'; dialog.listeners.close(); };

    await doc.getElementById('ways-list').children[1].children.at(-1).listeners.click();

    assert.equal(doc.getElementById('ways-note').textContent, said);
    assert.equal(doc.getElementById('ways-problem').hidden, true);
    assert.equal(reads.length, 0);
    // Discord is offered to add again, or not at all: its row to remove is gone.
    assert.ok([...doc.getElementById('ways-list').children].every(item => !/Remove|Finish/.test(item.children.at(-1).textContent ?? '')));
  });
}

for (const [reread, problem] of [['still lists the way', 'Discord could not be removed. Try again.'], ['fails', 'The table did not answer.']]) {
  test(`a removal refused as gone already is not said removed when the list read again ${reread}`, async () => {
    const doc = page();
    const session = tab();
    session.setItem('downfall.recentSignIn', JSON.stringify({ value: 'R', at: Date.now() }));
    const gone = Object.assign(new Error('This account does not use that way to sign in.'), { status: 404, code: 'Account.IdentityNotLinked' });
    let reads = 0;
    const request = async (path, body, _, method) => {
      if (method === 'DELETE') throw gone;
      reads += 1;
      if (reads > 1 && reread === 'fails') throw new Error('The table did not answer.');
      return { identities: stopped };
    };
    const ways = mountWays(doc, { request, session });
    ways.setAccount({ id: 'a1', username: 'MarkF' }, me);
    await ways.shown('account');
    const dialog = doc.getElementById('action-dialog');
    dialog.showModal = () => { dialog.returnValue = 'confirm'; dialog.listeners.close(); };

    await doc.getElementById('ways-list').children[1].children.at(-1).listeners.click();

    assert.equal(reads, 2);
    assert.equal(doc.getElementById('ways-note').hidden, true);
    assert.equal(doc.getElementById('ways-problem').textContent, problem);
    assert.equal(doc.getElementById('ways-list').children[1].children.at(-1).textContent, 'Finish removing');
  });
}

// Shaped as the host answers a removal asked again with the session it ended (AccountIdentitiesApiTests,
// A_removal_asked_again_with_the_session_it_ended_is_asked_to_sign_in_and_removes_nothing_more, #1334).
test('a removal the host answers signed out sends the player to sign in again and opens Settings after, saying the way may be removed', async () => {
  const doc = page();
  const session = tab();
  session.setItem('downfall.recentSignIn', JSON.stringify({ value: 'R', at: Date.now() }));
  const ended = Object.assign(new Error('Sign in to remove a way to sign in.'), { status: 401, code: 'Account.SignInRequired' });
  const went = [];
  let reads = 0;
  const request = async (path, body, _, method) => {
    if (method === 'DELETE') throw ended;
    reads += 1;
    if (reads > 1) throw Object.assign(new Error('Sign in to see how you sign in.'), { status: 401, code: 'Account.SignInRequired' });
    return { identities: [{ provider: 'google', removable: true, pending: false }, { provider: 'discord', removable: true, pending: false }] };
  };
  const ways = mountWays(doc, { request, session, win: { location: { origin: 'https://play.example', assign: url => went.push(url) } } });
  ways.setAccount({ id: 'a1', username: 'MarkF' }, me);
  await ways.shown('account');
  const dialog = doc.getElementById('action-dialog');
  dialog.showModal = () => { dialog.returnValue = 'confirm'; dialog.listeners.close(); };

  await doc.getElementById('ways-list').children[1].children.at(-1).listeners.click();

  assert.deepEqual(went, ['/lobby']);
  assert.equal(reads, 1, 'the list is not read again with the session the removal ended');
  assert.equal(doc.getElementById('ways-list').children[1].children.at(-1).disabled, false);
  assert.equal(doc.getElementById('ways-problem').hidden, true);
  assert.equal(session.getItem('downfall.recentSignIn'), null);
  assert.equal(takeWaysNote(session, 'a1'), 'Signed in again. Discord may already be removed. Check the list above.');
});

test('finishing a removal asks first in words that say this device stays signed in and pop-ups stop, and no sign-out', () => {
  const words = finishWords('discord');

  assert.equal(words.title, 'Finish removing Discord?');
  assert.equal(words.detail, 'You no longer sign in with Discord. This finishes its removal. You stay signed in here. Pop-ups stop on every device, this one too.');
  assert.equal(words.action, 'Finish removing');
  assert.doesNotMatch(words.detail, /signed out/);
});

test('removing a way in says the other devices are signed out', () => {
  const words = removeWords('discord');

  assert.equal(words.title, 'Remove Discord?');
  assert.match(words.detail, /Every other device is signed out/);
  assert.match(words.detail, /pop-ups stop/);
  assert.equal(wayName('dev'), 'A typed name');
});

test('a line for Settings is handed over once', () => {
  const storage = tab();
  keepWaysNote(storage, 'Discord added.');

  assert.equal(takeWaysNote(storage), 'Discord added.');
  assert.equal(takeWaysNote(storage), null);
});

function page() {
  const made = new Map();
  const node = id => ({
    id, hidden: true, textContent: '', children: [], className: '', listeners: {}, dataset: {},
    classList: { add() {}, remove() {}, toggle() {} },
    removeAttribute() {},
    replaceChildren(...nodes) { this.children = nodes; },
    append(...nodes) { this.children.push(...nodes); },
    setAttribute(name, value) { this[name] = value; },
    addEventListener(type, listener) { this.listeners[type] = listener; },
  });
  return {
    getElementById: id => made.get(id) ?? made.set(id, node(id)).get(id),
    createElement: () => node(null),
  };
}

test('the ways are read when Settings shows Account, once per account, and not on every page', async () => {
  const doc = page();
  const asked = [];
  const ways = mountWays(doc, { request: async path => { asked.push(path); return { identities: [{ provider: 'google', removable: true }, { provider: 'discord', removable: true }] }; }, session: tab() });

  ways.setAccount({ id: 'a1', username: 'MarkF' }, me);
  await ways.shown('game');
  const before = [...asked];
  await ways.shown('account');
  await ways.shown('account');

  assert.deepEqual(before, []);
  assert.deepEqual(asked, ['/api/account/identities']);
  assert.equal(doc.getElementById('ways').hidden, false);
  assert.equal(doc.getElementById('ways-list').children.length, 2);
});

test('a line handed over opens Settings on Account once signed in, and is said there', async () => {
  const doc = page();
  const storage = tab();
  keepWaysNote(storage, 'Discord added. You can sign in with it now.');
  const opened = [];
  const ways = mountWays(doc, { request: async () => ({ identities: [{ provider: 'google', removable: false }] }), session: storage, openSettings: name => opened.push(name) });

  ways.setAccount({ id: 'a1', username: 'MarkF' }, me);
  await ways.shown('account');

  assert.deepEqual(opened, ['account']);
  assert.equal(doc.getElementById('ways-note').textContent, 'Discord added. You can sign in with it now.');
  assert.equal(takeWaysNote(storage), null);
});

test('nobody signed in reads no ways and sees none', async () => {
  const doc = page();
  let asked = false;
  const ways = mountWays(doc, { request: async () => { asked = true; return {}; }, session: tab() });

  ways.setAccount(null, me);
  await ways.shown('account');

  assert.equal(asked, false);
  assert.equal(doc.getElementById('ways').hidden, true);
});

test('a host that signs in through no provider shows no ways', async () => {
  const doc = page();
  const ways = mountWays(doc, { request: async () => ({ identities: [{ provider: 'dev' }] }), session: tab() });

  ways.setAccount({ id: 'a1', username: 'MarkF' }, { accounts: 'dev' });

  assert.equal(doc.getElementById('ways').hidden, true);
});

test('removing a way in is a DELETE that carries JSON, which the host\'s fence asks of every write', async () => {
  const sent = [];
  const fetchImpl = async (path, options) => { sent.push([path, options]); return { ok: true, text: async () => '{"identities":[]}' }; };
  const { accountRequest } = await import('./account.js');

  await removeWay((path, body, _, method) => accountRequest(path, body, fetchImpl, method), 'discord', 'R');

  assert.equal(sent[0][0], '/api/account/identities/discord');
  assert.equal(sent[0][1].method, 'DELETE');
  assert.equal(sent[0][1].headers['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(sent[0][1].body), { recent: 'R' });
});

test('a removal with no recent sign-in in the tab asks for a sign in again and asks the host nothing', async () => {
  const doc = page();
  doc.getElementById('ways-again').hidden = true;
  const asked = [];
  const ways = mountWays(doc, { request: async (path, body, _, method) => { asked.push([path, method]); return { identities: [{ provider: 'google', removable: true }, { provider: 'discord', removable: true }] }; }, session: tab() });
  ways.setAccount({ id: 'a1', username: 'MarkF' }, me);
  await ways.shown('account');

  await doc.getElementById('ways-list').children[1].children[1].listeners.click();

  assert.deepEqual(asked, [['/api/account/identities', undefined]]);
  assert.equal(doc.getElementById('ways-again').hidden, false);
  assert.match(doc.getElementById('ways-problem').textContent, /sign in again/);
});

test('Microsoft offered and not yet used is added through its own authorize page, as Discord is', async () => {
  const doc = page();
  const session = tab();
  session.setItem('downfall.recentSignIn', JSON.stringify({ value: 'R', at: Date.now() }));
  const went = [];
  const offering = { accounts: 'signin', signIn: [{ provider: 'google', clientId: 'g-client' }, { provider: 'microsoft', clientId: 'ms-app' }] };
  const ways = mountWays(doc, { request: async () => ({ identities: [{ provider: 'google', removable: false }] }), session, win: { location: { origin: 'https://play.example', assign: url => went.push(url) } } });
  ways.setAccount({ id: 'a1', username: 'MarkF' }, offering);
  await ways.shown('account');

  const add = doc.getElementById('ways-list').children[1].children.at(-1);
  await add.listeners.click();

  assert.equal(add['aria-label'], 'Add Microsoft');
  assert.match(went.at(-1), /^https:\/\/login\.microsoftonline\.com\/consumers\/oauth2\/v2\.0\/authorize\?/);
  assert.equal(JSON.parse(session.getItem('downfall.microsoftSignIn')).purpose, 'link');
});

test('a way added from Settings keeps the account that asked for it, for the line the return page hands back (#1399)', async () => {
  const doc = page();
  const session = tab();
  session.setItem('downfall.recentSignIn', JSON.stringify({ value: 'R', at: Date.now() }));
  const offering = { accounts: 'signin', signIn: [{ provider: 'google', clientId: 'g-client' }, { provider: 'microsoft', clientId: 'ms-app' }] };
  const ways = mountWays(doc, { request: async () => ({ identities: [{ provider: 'google', removable: false }] }), session, win: { location: { origin: 'https://play.example', assign: () => {} } } });
  ways.setAccount({ id: 'a1', username: 'MarkF' }, offering);
  await ways.shown('account');

  await doc.getElementById('ways-list').children[1].children.at(-1).listeners.click();

  assert.equal(JSON.parse(session.getItem('downfall.microsoftSignIn')).account, 'a1');
});

// #1349: a line handed over by a sign in again is for the account that asked for it, not whoever signs in next.
test('a line a sign in again handed over is not said to another account that signs in on the tab, and goes', async () => {
  const doc = page();
  const session = tab();
  session.setItem('downfall.recentSignIn', JSON.stringify({ value: 'R', at: Date.now() }));
  const went = [];
  const request = async (path, body, _, method) => {
    if (method === 'DELETE') throw Object.assign(new Error('Sign in to remove a way to sign in.'), { status: 401, code: 'Account.SignInRequired' });
    return { identities: [{ provider: 'google', removable: true }, { provider: 'discord', removable: true }] };
  };
  const first = mountWays(doc, { request, session, win: { location: { origin: 'https://play.example', assign: url => went.push(url) } } });
  first.setAccount({ id: 'a1', username: 'MarkF' }, me);
  await first.shown('account');
  const dialog = doc.getElementById('action-dialog');
  dialog.showModal = () => { dialog.returnValue = 'confirm'; dialog.listeners.close(); };
  await doc.getElementById('ways-list').children[1].children.at(-1).listeners.click();
  assert.deepEqual(went, ['/lobby']);

  const next = page();
  const opened = [];
  const other = mountWays(next, { request, session, openSettings: name => opened.push(name) });
  other.setAccount({ id: 'b2', username: 'Someone' }, me);
  await other.shown('account');

  assert.deepEqual(opened, []);
  assert.equal(next.getElementById('ways-note').textContent, '');
  assert.equal(takeWaysNote(session, 'a1'), null);
});

test('a line a sign in again handed over is said to the account that asked for it', async () => {
  const doc = page();
  const session = tab();
  keepWaysNote(session, 'Signed in again. You can change how you sign in for the next ten minutes.', 'a1');
  const opened = [];
  const ways = mountWays(doc, { request: async () => ({ identities: [{ provider: 'google', removable: false }] }), session, openSettings: name => opened.push(name) });

  ways.setAccount({ id: 'a1', username: 'MarkF' }, me);
  await ways.shown('account');

  assert.deepEqual(opened, ['account']);
  assert.equal(doc.getElementById('ways-note').textContent, 'Signed in again. You can change how you sign in for the next ten minutes.');
});
