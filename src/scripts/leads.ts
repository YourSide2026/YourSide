// Records form submissions (leads and newsletter sign-ups) for Google Analytics.
//
// The event is saved when the form is sent and recorded on the thank-you page that follows.
// That way it only counts once the form has actually gone through, and it isn't lost while the
// browser is leaving the page (which happens often on phones). Refreshing the thank-you page
// doesn't count it twice.
//
// Every contact form sends the same event, lead_submitted, so they all add up to one goal.
// The `form` and `source` details say which form and page it came from.
// Never include names, email addresses, phone numbers or calculator figures.
import { track } from './calc';

const KEY = 'yourside-pending-event';
const MAX_AGE = 30 * 60 * 1000; // ignore anything older than 30 minutes

type Pending = { event: string; props: Record<string, string>; at: number };

/** Call when a form passes its checks and is about to be sent. */
export function recordOnArrival(event: 'lead_submitted' | 'newsletter_signup', props: Record<string, string>) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ event, props, at: Date.now() } satisfies Pending));
  } catch {
    track(event, props); // storage blocked: send it now instead
  }
}

/** Call on the thank-you pages. */
export function sendPending() {
  let pending: Pending | null = null;
  try {
    pending = JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
    sessionStorage.removeItem(KEY);
  } catch {
    return;
  }
  if (pending && Date.now() - pending.at < MAX_AGE) track(pending.event, pending.props);
}
