// "Your turn" on a phone nobody is looking at (ADR 0118).
//
// The host sends a push to a seat whose page did not say it drew the question within two seconds: a page
// asleep, closed, on another app, or hidden -- a hidden page acknowledges nothing (table.js). The service
// worker (sw.js) shows it, unless the game is visible and focused. Everything here is the pure part: what the
// one button says, and what a key is to the browser. The page does the asking.

import { UNREACHABLE, answeredWith, reachLine } from './reach.js';

export const TAG = 'turn';

const NAMES = { player1: 'Player 1', player2: 'Player 2' };

// Whether this browser can take a push at all: a worker, a push manager, notifications, and a secure
// context, which http on a LAN address is not (the hosted table and localhost are).
export function pushSupported(nav = globalThis.navigator, win = globalThis) {
  return Boolean(nav && 'serviceWorker' in nav && win && 'PushManager' in win && 'Notification' in win && win.isSecureContext !== false);
}

// The host's public key as `applicationServerKey` wants it: the base64url text as bytes.
export function keyBytes(base64url) {
  const padded = `${base64url}${'='.repeat((4 - (base64url.length % 4)) % 4)}`.replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(padded);
  return Uint8Array.from(raw, character => character.charCodeAt(0));
}

// Whether a subscription this browser already holds was made with the host's current key: a host whose keys
// changed cannot send to one made with the old pair, and the page has to subscribe again.
export function sameKey(subscription, publicKey) {
  const held = subscription?.options?.applicationServerKey;
  if (!held || !publicKey) return false;
  const wanted = keyBytes(publicKey);
  const bytes = new Uint8Array(held);
  return bytes.length === wanted.length && bytes.every((byte, index) => byte === wanted[index]);
}

// What the one button says, from where the page stands, and whether it is offered outside the match panel
// (`offered`: the classic page's waiting room; the offer of pop-ups is push-offer.js's). Hidden only when there is
// nothing to say: a host without keys, a
// practice table. Everywhere else the match panel says something, because a notice that silently is not there
// reads as one that is broken: disabled, with the way out, when the person said no, on an iPhone, which pushes
// only to a page added to the home screen, and in a browser that cannot take a push at all, an app's built-in
// browser that a chat opened the invitation in most often. A device holding both seats is told nothing, since
// nobody is away from it (ADR 0120): the panel says so, and nothing is offered.
export function noticeButton({ supported, keyed, permission, subscribed, busy, practice, ios, hotseat, secure }) {
  if (!keyed || practice) return { hidden: true, disabled: true, offered: false, label: '', hint: '' };
  if (hotseat) {
    return { hidden: false, disabled: true, offered: false, label: 'No notices with both seats here', hint: 'This device holds both seats, so whoever holds it is the other player: nobody is away to be told.' };
  }
  if (!supported && ios) {
    return { hidden: false, disabled: true, offered: true, label: 'Notifications need the home screen', hint: 'On iPhone: Share, Add to Home Screen, then open the table from there to be told when it is your turn.' };
  }
  if (!supported && secure === false) {
    return { hidden: false, disabled: true, offered: false, label: 'Notifications need https', hint: 'This page is served over plain http, where no browser takes a push. Open the hosted game, or this computer at localhost, to be notified.' };
  }
  if (!supported) {
    return { hidden: false, disabled: true, offered: true, label: 'This browser cannot notify you', hint: 'Open the table in Chrome, Firefox or Safari to be told when it is your turn: the browser built into a chat or social app cannot show notifications.' };
  }
  if (permission === 'denied') {
    return { hidden: false, disabled: true, offered: true, label: 'Notifications are blocked', hint: 'Allow them for this site in the browser\'s settings to be told when it is your turn.' };
  }
  if (subscribed) return { hidden: false, disabled: Boolean(busy), offered: true, label: 'Stop notifying me', hint: 'This phone is told when it is your turn.' };
  return { hidden: false, disabled: Boolean(busy), offered: true, label: 'Notify me when it\'s my turn', hint: 'Even with the screen off or the browser closed.' };
}

// What the notification pages say when the game cannot be reached, or refuses without a sentence of its own
// (player-terminology.md, ## Notifications, #1266): every page's, from reach.js (#1341).
export { UNREACHABLE, answeredWith };

// What a notification page says when the browser itself refuses to subscribe (a DOMException from `pushManager`):
// its own words name the "push service", the engineers' word.
export const BROWSER_REFUSED = 'This browser could not turn notifications on. Try again.';

/**
 * What a failed request of a notification page says: the game's own sentence (`own`, set by `accountRequest` for a
 * refusal that carries its code), `answeredWith` its status when it carried none (a proxy's empty 502), UNREACHABLE
 * when the request never reached it (`unreached`, set by reach.js's `reach` when `fetch` itself failed, whose words are
 * the browser's, "Failed to fetch"; a TypeError of the page's own code keeps its words, #1288),
 * and BROWSER_REFUSED when the browser would not subscribe.
 */
export function reachProblem(error) {
  if (error?.status) return error.own ? error.message : answeredWith(error.status);
  // A timeout is a DOMException too: one that never reached the game is said as such, not as the browser's refusal.
  if (error?.unreached) return UNREACHABLE;
  if (typeof DOMException === 'function' && error instanceof DOMException) return BROWSER_REFUSED;
  return reachLine(error);
}

// What the two test notices say together, for the phone to read against what appeared. The page shows one
// itself, through the worker and no push service: whether this browser shows any for this site at all. The
// host sends the other through the push service: whether a push reaches this browser. Both, only the page's,
// or neither is the diagnosis, and the page cannot see which: the person can.
export function testReading({ page, host, hostOk }) {
  const lines = [page ? `The page could not show one itself: ${page}.` : 'The page showed one itself.', host];
  if (page && /dropped/.test(page)) lines.push('Look for it in the system\'s notification history, and at the browser\'s own settings for this site.');
  else if (page) lines.push('Allow notifications for this site in the browser\'s settings.');
  else if (hostOk) lines.push('Two notices, then. Both appeared: notices work. Only the page\'s: the notification service is not reaching this browser; check the browser\'s own settings for this site, and a battery saver that puts it to sleep. Neither: the browser is not showing notifications for this site.');
  return lines.join(' ');
}

// Whether the host's answer to a test notice means it forgot this subscription, so the page lets go of it too: gone
// from its notification service (502), or kept on one the host does not send to (400, #1209). The next tap then
// makes a new subscription, and the host says whether it takes it.
export function testForgot({ status, error, message } = {}) {
  return (status === 502 && /gone/.test(message ?? '')) || (status === 400 && /\.UnknownPushService$/.test(error ?? ''));
}

/**
 * Lets go of the subscription the browser holds for this site, once the game has forgotten it (testForgot), so the
 * next tap makes a fresh one. The browser may refuse with a DOMException: the page already shows the game's answer,
 * which a browser's refusal to let go must not replace (#1355). The browser then still holds it, the next tap is
 * handed the same subscription, and the game's refusal of it is said again then.
 */
export async function letGo(registration) {
  try {
    await (await registration?.pushManager?.getSubscription())?.unsubscribe();
  } catch {
    // The browser keeps it; the game does not, and the switch reads off as the game sees it.
  }
}

export async function showOwnNotice(registration, scope = globalThis) {
  if (!registration?.showNotification) return 'no worker';
  try {
    await registration.update?.();
  } catch {
    // An update that cannot be fetched leaves the worker there is, which still shows.
  }
  const permission = scope.Notification?.permission;
  if (permission && permission !== 'granted') return `the browser says notifications are ${permission} for this site`;
  try {
    await registration.showNotification('Notifications work on this phone', { body: 'Shown by the page itself. A notification from the game should follow.', tag: 'test:page', icon: '/icon-192.png', badge: '/notification-badge.png' });
  } catch (error) {
    return error?.message || String(error);
  }
  // Taken is not shown: a browser lists the notices it is showing, and one it took and lists no more it dropped
  // on the way, which is the browser's or the system's doing, not the page's.
  // A list the browser will not give says nothing of the notice it took: the person sees whether it appeared. Its
  // refusal is not the browser refusing notifications, which a Test tap must not read (#1355).
  let listed = null;
  try { listed = await registration.getNotifications?.({ tag: 'test:page' }) ?? null; } catch { listed = null; }
  return listed !== null && listed.length === 0 ? 'the browser took it and then listed no such notice: it dropped it' : null;
}
