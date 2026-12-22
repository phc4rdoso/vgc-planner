/**
 * "What's new": a box like the welcome tour that shows the features added since the visitor's last time here, newest
 * first, each with a small animation of how it works. The items and who sees what: domain/news.ts.
 */
import { deviceFlags } from '../state/instance.ts';
import { session } from '../state/account.ts';
import { NEWS, newsToShow, readSeen, type NewsId } from '../domain/news.ts';
import { markNewsSeen } from '../infra/auth.ts';
import { showTour, type Step } from './welcome.ts';
import { NEWS_PREVIEWS } from './welcome-previews.ts';

const svg = (path: string): string =>
  `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;

/** Each news item's icon and animation (its text is in domain/news.ts); every item must have one. */
const LOOKS: Record<NewsId, Pick<Step, 'icon' | 'preview'>> = {
  1: {
    icon: svg('<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M15 9V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h4"/>'),
    preview: NEWS_PREVIEWS.copyTurn,
  },
  2: {
    icon: svg('<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>'),
    preview: NEWS_PREVIEWS.mobile,
  },
  3: {
    icon: svg('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>'),
    preview: NEWS_PREVIEWS.teamEditor,
  },
  4: {
    icon: svg('<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/>'),
    preview: NEWS_PREVIEWS.regulationMD,
  },
};

/** At most this many items at once (someone back after a long time sees only the latest). */
const MAX_SHOWN = 5;
/** Where a signed-out visitor's news is remembered on this device. */
const SEEN_KEY = 'news-seen';

const formatDate = (date: string): string =>
  new Date(`${date}T12:00:00`).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });

/**
 * Shows what's new since this person last saw the news, then remembers it: on the account when signed in (so each
 * person sharing a device gets it), on this device when signed out. `who`: what greetAccount found; `hasLibrary`:
 * whether there are gameplans here (someone signed out who used the app before).
 */
export async function showNews(who: 'signed-out' | 'signed-in' | 'welcomed', hasLibrary: boolean): Promise<void> {
  const account = session.state?.status === 'signed-in' ? session.state.account : null;
  const visitor = who === 'welcomed' ? 'new' : account || hasLibrary ? 'returning' : 'new';
  const seen = account ? account.newsSeen : readSeen(deviceFlags.read(SEEN_KEY));
  const { show, remember } = newsToShow(NEWS.map((n) => n.id), seen, visitor, MAX_SHOWN);
  // Remembered before showing, so leaving the page halfway through doesn't bring it back.
  if (remember !== seen) {
    if (account) {
      account.newsSeen = remember;
      void markNewsSeen(remember).catch(() => undefined);
    } else {
      deviceFlags.write(SEEN_KEY, String(remember));
    }
  }
  const fresh = show.flatMap((id) => NEWS.filter((n) => n.id === id));
  if (!fresh.length) return;
  const steps: Step[] = fresh.map((n) => ({ ...LOOKS[n.id], title: n.title, text: n.text, badge: formatDate(n.date) }));
  const heading = steps.length === 1 ? 'New Feature Available' : 'New Features Available';
  await showTour(steps, { start: 'Next', finish: 'Got it', skip: 'Close', heading });
}
