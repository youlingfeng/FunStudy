/**
 * Global Render Activity & Power-Saving Controller
 *
 * Automatically pauses ALL WebGL shaders, rAF loops, background timers, and CSS animations when:
 * 1. The browser tab is hidden (`document.hidden`)
 * 2. The browser window is NOT the topmost active OS window (`window.blur` / `pagehide` / `!document.hasFocus()`)
 * 3. The user has no pointer/keyboard/wheel/touch/scroll activity for 15 seconds on ANY page or subpage (`userIdle`)
 * 4. (Backdrop-only) A fullscreen/overlay modal completely covers the background (`backdropOccluded`)
 */

type Listener = () => void;

const IDLE_TIMEOUT_MS = 15_000;

let initialized = false;
let windowBlurred = false;
let userIdle = false;
let backdropOccluded = false;
let reducedMotion = false;
let idleTimerId: number | null = null;
let lastActivityMarkMs = 0;

const appPauseListeners = new Set<Listener>();
const backdropListeners = new Set<Listener>();

function isDocumentHidden(): boolean {
  return typeof document !== 'undefined' && document.hidden;
}

/**
 * True when the browser window is unfocused (not topmost OS app), tab is hidden,
 * or the user has been idle on any page/subpage for >= 15s.
 */
export function isAppPaused(): boolean {
  return isDocumentHidden() || windowBlurred || userIdle;
}

/** True when background WebGL canvases & showcase schedulers behind modals should actively animate. */
export function isBackdropActive(): boolean {
  return !isAppPaused() && !backdropOccluded;
}

/** True when the user's OS/browser requests reduced motion. */
export function prefersReducedMotion(): boolean {
  return reducedMotion;
}

function syncRootClass() {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('app-paused', isAppPaused());
}

function notifyAll() {
  syncRootClass();
  appPauseListeners.forEach((fn) => fn());
  backdropListeners.forEach((fn) => fn());
}

function armIdleTimer() {
  if (typeof window === 'undefined') return;
  if (idleTimerId !== null) {
    window.clearTimeout(idleTimerId);
  }
  if (isDocumentHidden() || windowBlurred) {
    idleTimerId = null;
    return;
  }
  idleTimerId = window.setTimeout(() => {
    idleTimerId = null;
    if (!userIdle) {
      userIdle = true;
      notifyAll();
    }
  }, IDLE_TIMEOUT_MS);
}

function markUserActivity() {
  if (isDocumentHidden()) return;
  // If another OS window (e.g. a small window floating on top) holds focus,
  // ignore pointermove/wheel/scroll passing over the exposed browser area behind it!
  if (typeof document !== 'undefined' && typeof document.hasFocus === 'function' && !document.hasFocus()) {
    if (!windowBlurred) {
      windowBlurred = true;
      if (idleTimerId !== null) {
        window.clearTimeout(idleTimerId);
        idleTimerId = null;
      }
      notifyAll();
    }
    return;
  }

  const now = performance.now();
  // Throttle high-frequency pointermove/scroll unless waking from paused state
  if (!userIdle && !windowBlurred && now - lastActivityMarkMs < 800) {
    return;
  }
  lastActivityMarkMs = now;
  const wasPaused = userIdle || windowBlurred;
  userIdle = false;
  windowBlurred = false;
  armIdleTimer();
  if (wasPaused) {
    notifyAll();
  }
}

export function initRenderActivity(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  // Accurately detect if the window is already unfocused when the app initializes
  if (typeof document !== 'undefined' && typeof document.hasFocus === 'function') {
    windowBlurred = !document.hasFocus();
  }

  const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  if (mq) {
    reducedMotion = mq.matches;
    const onMqChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
      notifyAll();
    };
    mq.addEventListener?.('change', onMqChange);
  }

  const onBlur = () => {
    if (idleTimerId !== null) {
      window.clearTimeout(idleTimerId);
      idleTimerId = null;
    }
    if (!windowBlurred) {
      windowBlurred = true;
      notifyAll();
    }
  };

  const onFocus = () => {
    const changed = windowBlurred || userIdle;
    windowBlurred = false;
    userIdle = false;
    armIdleTimer();
    if (changed) {
      notifyAll();
    } else {
      syncRootClass();
    }
  };

  const onVisibility = () => {
    if (document.hidden) {
      if (idleTimerId !== null) {
        window.clearTimeout(idleTimerId);
        idleTimerId = null;
      }
    } else {
      if (typeof document.hasFocus === 'function') {
        windowBlurred = !document.hasFocus();
      } else {
        windowBlurred = false;
      }
      userIdle = false;
      armIdleTimer();
    }
    notifyAll();
  };

  window.addEventListener('blur', onBlur);
  window.addEventListener('pagehide', onBlur);
  window.addEventListener('focus', onFocus);
  window.addEventListener('pageshow', onFocus);
  window.addEventListener('pointerdown', markUserActivity, { passive: true });
  window.addEventListener('pointermove', markUserActivity, { passive: true });
  window.addEventListener('keydown', markUserActivity, { passive: true });
  window.addEventListener('wheel', markUserActivity, { passive: true });
  window.addEventListener('scroll', markUserActivity, { passive: true, capture: true });
  window.addEventListener('touchstart', markUserActivity, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);

  armIdleTimer();
  syncRootClass();
}

export function setBackdropOccluded(occluded: boolean): void {
  if (backdropOccluded === occluded) return;
  backdropOccluded = occluded;
  backdropListeners.forEach((fn) => fn());
}

/** Subscribe to global app pause/resume (tab hidden, window not topmost, or 15s idle on any page/subpage). */
export function subscribeAppPause(listener: Listener): () => void {
  initRenderActivity();
  appPauseListeners.add(listener);
  return () => {
    appPauseListeners.delete(listener);
  };
}

/** Subscribe to backdrop activity (app active AND not occluded by an overlay modal). */
export function subscribeBackdropActivity(listener: Listener): () => void {
  initRenderActivity();
  backdropListeners.add(listener);
  return () => {
    backdropListeners.delete(listener);
  };
}
