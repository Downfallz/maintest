// Settings, Account, Ways to sign in (sign-in methods plan, P4, ADR 0204): the providers the signed-in account uses,
// and the others this host offers. Adding one goes through that provider's own sign-in, then
// `POST /api/account/identities/<provider>`; removing one is `DELETE` there, and signs the account out on every other
// device. Both ask for a sign-in made in the last ten minutes, which the host hands the page in a sign-in's answer
// (`recent`) and never in a cookie, so a session cookie taken from a device left signed in cannot change how the
// account is reached. The host decides what may be added or removed; this page draws what it answered.

import { accountRequest, answerGoogle, confirmAction, loadGoogle, prepareGoogle, forgetRecentSignIn, recentSignIn, signInWays } from './account.js';
import { CODE_FLOWS, startCodeFlow } from './codeflow.js';
import { reachLine } from './reach.js';

export const WAYS_ROUTE = '/api/account/identities';

// A note handed to Settings in the same tab, by a provider's return page or by a sign in again.
const NOTE = 'downfall.waysNote';

/** How a player reads a provider's name; a provider this page does not know by its own name, capitalised. */
export function wayName(provider) {
  const known = { google: 'Google', discord: 'Discord', microsoft: 'Microsoft', dev: 'A typed name' }[provider];
  return known ?? String(provider).slice(0, 1).toUpperCase() + String(provider).slice(1);
}

/**
 * The rows Settings draws: each way the account uses, removable where the host says so, then each way the host
 * offers that the account does not use yet, to add. `held` is the host's `identities`, `me` its `/api/me`. A way
 * the host says is `pending` is one whose removal stopped before it finished (#1262): drawn to finish removing.
 */
export function wayRows(held, me) {
  const kept = (Array.isArray(held) ? held : []).filter(way => typeof way?.provider === 'string');
  const used = new Set(kept.map(way => way.provider));
  const offered = signInWays(me);
  return [
    ...kept.map(way => ({ provider: way.provider, name: wayName(way.provider), held: true, removable: way.removable === true, pending: way.pending === true })),
    ...offered.filter(way => !used.has(way.provider)).map(way => ({ provider: way.provider, name: wayName(way.provider), held: false, clientId: way.clientId })),
  ];
}

/** The line under a way's name: whether the account signs in with it, and whether it can go. */
export function wayHint(row) {
  if (!row.held) return 'You do not sign in with it yet.';
  if (row.pending) return 'Its removal did not finish. You no longer sign in with it.';
  return row.removable ? 'You sign in with it.' : 'Your only way to sign in. Add another before you can remove it.';
}

/** What removing a way in asks first: the player is signed out on every other device, and pop-ups stop. */
export function removeWords(provider) {
  const name = wayName(provider);
  return {
    title: `Remove ${name}?`,
    detail: `You will not be able to sign in with ${name} any more. You stay signed in here. Every other device is signed out, and pop-ups stop on all of them, this one too.`,
    action: `Remove ${name}`,
  };
}

/** What finishing a removal that stopped asks first: the way is already out, and pop-ups stop. */
export function finishWords(provider) {
  const name = wayName(provider);
  return {
    title: `Finish removing ${name}?`,
    detail: `You no longer sign in with ${name}. This finishes its removal. You stay signed in here. Pop-ups stop on every device, this one too.`,
    action: 'Finish removing',
  };
}

/** Removes a way in. A write carries JSON, or the host's fence refuses it (415). */
export function removeWay(request, provider, recent) {
  return request(`${WAYS_ROUTE}/${provider}`, { recent }, undefined, 'DELETE');
}

/**
 * Hands a line to Settings for the page the tab goes to next. A line for one account (`account`, its id) is said only to
 * it: another account signing in on the tab never reads it (#1349). A line without one is said to whoever reads it.
 */
export function keepWaysNote(storage, text, account = null) {
  try { storage?.setItem(NOTE, account ? JSON.stringify({ text, account }) : text); } catch { /* Settings then opens without a line. */ }
}

/** The line kept and the account it is for, null for any; a line from before #1349 is plain text, for any. */
function keptNote(storage) {
  const kept = storage?.getItem(NOTE) ?? null;
  if (typeof kept !== 'string' || !kept) return null;
  if (!kept.startsWith('{')) return { text: kept, account: null };
  try {
    const note = JSON.parse(kept);
    return typeof note?.text === 'string' && note.text ? { text: note.text, account: typeof note.account === 'string' ? note.account : null } : null;
  } catch { return { text: kept, account: null }; }
}

/** The line handed over, read once, if it is for `account` (the id signed in) or for any; a line for another goes. */
export function takeWaysNote(storage, account = null) {
  try {
    const note = keptNote(storage);
    storage?.removeItem(NOTE);
    return note && (!note.account || note.account === account) ? note.text : null;
  } catch { return null; }
}

/** Whether a line waits for `account`, without reading it. A line for another account is dropped. */
function noteWaits(storage, account) {
  try {
    const note = keptNote(storage);
    if (note?.account && note.account !== account) { storage?.removeItem(NOTE); return false; }
    return Boolean(note);
  } catch { return false; }
}

function tabStorage() {
  try { return globalThis.sessionStorage ?? null; } catch { return null; }
}

/**
 * Draws the ways in, in Settings' Account tab, for the account the navigation says is signed in. They are read from
 * the host when the tab is shown (`shown`), not on every page. `openSettings` opens Settings on a tab, which a note
 * handed over by the Discord return page or a sign in again asks for.
 */
export function mountWays(doc, { request = accountRequest, google = () => loadGoogle(doc), session = tabStorage(), win = globalThis, openSettings = () => {} } = {}) {
  const el = id => doc.getElementById(id);
  const list = el('ways-list');
  if (!list) return { setAccount() {}, shown() {} };
  const say = (id, text = '') => { el(id).textContent = text; el(id).hidden = !text; };
  const quiet = () => { say('ways-problem'); say('ways-note'); el('ways-again').hidden = true; };
  let me = null;
  let account = null;
  let read = null;
  let drawn = 0;

  // A sign in again: this device signs out, the lobby asks for the sign-in, and Settings opens again after it.
  el('ways-again-button')?.addEventListener('click', async () => {
    el('ways-again-button').disabled = true;
    try {
      await request('/api/account/signout', { everywhere: false });
      forgetRecentSignIn(session);
      keepWaysNote(session, 'Signed in again. You can change how you sign in for the next ten minutes.', account?.id);
      win.location.assign('/lobby');
    } catch (error) {
      say('ways-problem', reachLine(error));
      el('ways-again-button').disabled = false;
    }
  });

  /**
   * A removal answered 401, signed out (#1334): the session it carried is one an earlier try ended, its answer lost, so the
   * way may be gone. The lobby asks for the sign-in, and Settings opens on the list after, with a line that says so.
   */
  function signInAgainAfter(provider) {
    forgetRecentSignIn(session);
    keepWaysNote(session, `Signed in again. ${wayName(provider)} may already be removed. Check the list above.`, account?.id);
    win.location.assign('/lobby');
  }

  /** What a refusal says, the sign in again it asks for, and the list read again: the change may have gone through. */
  function refused(error) {
    say('ways-problem', reachLine(error));
    if (error.code === 'Account.SignInAgain') { el('ways-again').hidden = false; return; }
    void refresh();
  }

  /** The proof of a recent sign-in this tab holds; without one, asks for a sign in again and says so. */
  function recentOrAsk() {
    const recent = recentSignIn(session);
    if (!recent) refused({ code: 'Account.SignInAgain', message: 'For your safety, sign in again to change how you sign in.' });
    return recent;
  }

  function draw(held) {
    drawn += 1;
    list.replaceChildren(...wayRows(held, me).map(row => {
      const item = doc.createElement('li');
      item.className = 'app-settings-row';
      const words = doc.createElement('div');
      const name = doc.createElement('strong');
      name.textContent = row.name;
      const hint = doc.createElement('small');
      hint.textContent = wayHint(row);
      words.append(name, hint);
      item.append(words);
      if (row.held && row.removable) item.append(removeButton(row.provider, row.pending));
      if (!row.held && Object.hasOwn(CODE_FLOWS, row.provider)) item.append(codeFlowButton(row));
      if (!row.held && row.provider === 'google') item.append(googleSlot(row));
      return item;
    }));
  }

  function removeButton(provider, pending) {
    const button = doc.createElement('button');
    button.type = 'button';
    button.className = 'secondary';
    button.textContent = pending ? 'Finish removing' : 'Remove';
    button.setAttribute('aria-label', `${pending ? 'Finish removing' : 'Remove'} ${wayName(provider)}`);
    const removedLine = pending ? `${wayName(provider)} removed.` : `${wayName(provider)} removed. Other devices are signed out.`;
    button.addEventListener('click', async () => {
      quiet();
      const recent = recentOrAsk();
      if (!recent) return;
      const words = pending ? finishWords(provider) : removeWords(provider);
      if (!await confirmAction(doc, words.title, words.detail, words.action)) return;
      button.disabled = true;
      const asking = account?.id;
      try {
        const answer = await removeWay(request, provider, recent);
        if (asking !== account?.id) return;
        draw(answer.identities);
        // The row and its button are gone: the line saying what happened takes the focus.
        say('ways-note', removedLine);
        el('ways-note').focus?.();
      } catch (error) {
        button.disabled = false;
        if (error.status === 401) { signInAgainAfter(provider); return; }
        if (error.code !== 'Account.IdentityNotLinked') { refused(error); return; }
        // The way went already, by an earlier try whose answer was lost or from another device (#1289): the list
        // is read again, and the line says what the player asked for is so.
        const held = await refresh();
        if (asking !== account?.id) return;
        // Said only once the host's own list no longer holds it. A read that failed has said so itself.
        if (!held) return;
        if (held.some(way => way?.provider === provider)) { say('ways-problem', `${wayName(provider)} could not be removed. Try again.`); return; }
        say('ways-note', `${wayName(provider)} removed.`);
        el('ways-note').focus?.();
      }
    });
    return button;
  }

  function codeFlowButton(row) {
    const button = doc.createElement('button');
    button.type = 'button';
    button.className = 'secondary';
    button.textContent = 'Add';
    button.setAttribute('aria-label', `Add ${row.name}`);
    button.addEventListener('click', async () => {
      quiet();
      // Asked before leaving: a sign-in too old would be refused only once the provider has sent the player back.
      if (!recentOrAsk()) return;
      button.disabled = true;
      win.addEventListener?.('pageshow', event => { if (event.persisted) button.disabled = false; }, { once: true });
      try {
        await startCodeFlow({ provider: row.provider, clientId: row.clientId, origin: win.location.origin, purpose: 'link', account: account?.id ?? null, storage: session, go: url => win.location.assign(url) });
      } catch (error) {
        say('ways-problem', reachLine(error));
        button.disabled = false;
      }
    });
    return button;
  }

  // Google draws its own button. Its configuration is the page's one (account.js), shared with the sign-in: its
  // answer comes here while an account is signed in.
  function googleSlot(row) {
    const slot = doc.createElement('div');
    slot.className = 'way-google';
    if (!row.clientId) return slot;
    answerGoogle('link', response => {
      quiet();
      request(`${WAYS_ROUTE}/google`, { credential: response.credential, recent: recentSignIn(session) ?? '' })
        .then(answer => { draw(answer.identities); say('ways-note', 'Google added. You can sign in with it now.'); el('ways-note').focus?.(); })
        .catch(refused);
    });
    google().then(id => prepareGoogle(id, row.clientId).renderButton(slot, { theme: 'filled_black', shape: 'rectangular', text: 'continue_with', size: 'large' }))
      .catch(error => say('ways-problem', reachLine(error)));
    return slot;
  }

  async function refresh() {
    if (!account) { list.replaceChildren(); return null; }
    const asking = account.id, before = drawn;
    try {
      const answer = await request(WAYS_ROUTE);
      // Another account signed in on this tab meanwhile, or a later answer drew the list already.
      if (asking === account?.id && before === drawn) draw(answer.identities);
      return Array.isArray(answer.identities) ? answer.identities : [];
    } catch (error) {
      if (asking === account?.id) say('ways-problem', reachLine(error));
      return null;
    }
  }

  return {
    /** The account signed in now, or null, and the host's /api/me it was read from. */
    setAccount(next, answer) {
      const changed = (next?.id ?? null) !== (account?.id ?? null);
      account = next ?? null;
      me = answer ?? me;
      el('ways').hidden = !account || signInWays(me).length === 0;
      if (!changed) return;
      read = null;
      quiet();
      list.replaceChildren();
      if (!account) { answerGoogle('link', null); return; }
      // A line handed over opens Settings on Account, which reads the ways and says it.
      if (noteWaits(session, account.id)) openSettings('account');
    },
    /** Settings shows a tab: Account reads the ways once for this account, and says a line handed over. */
    async shown(tab) {
      if (tab !== 'account' || !account) return;
      read ??= refresh();
      await read;
      const note = takeWaysNote(session, account.id);
      if (note) { say('ways-note', note); el('ways-note').focus?.(); }
    },
    refresh,
  };
}
