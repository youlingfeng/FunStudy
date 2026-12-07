/**
 * Global Render Activity Controller
 *
 * Automatically pauses WebGL shaders, 2D VFX canvases, and CSS animations when:
 * 1. The browser tab is hidden (`document.hidden`)
 * 2. The browser window loses OS focus (`window.blur` — e.g. user switches to another desktop app)
 * 3. The user is idle with no pointer/keyboard/scroll activity for 15 seconds (keeps laptop fans silent!)
 * 4. A fullscreen/overlay modal completely covers the background (`backdropOccluded`)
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

const windowListeners = new Set<Listener>();
const backdropListeners = new Set<Listener>();

function isDocumentHidden(): boolean {
  return typeof document !== 'undefined' && document.hidden;
}

/** True when the browser window is unfocused (not topmost), tab is hidden, or user is idle. */
export function isAppPaused(): boolean {
  return isDocumentHidden() || windowBlurred || userIdle;
}

/** True when background WebGL / 2D VFX canvases should actively animate. */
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
  windowListeners.forEach((fn) => fn());
  backdropListeners.forEach((fn) => fn());
}

function armIdleTimer() {
  if (typeof window === 'undefined') return;
  if (idleTimerId !== null) {
    window.clearTimeout(idleTimerId);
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
  const now = performance.now();
  // Throttle pointermove re-arming to at most once every 800ms unless waking from idle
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
      if (document.hasFocus?.()) {
        windowBlurred = false;
      }
      userIdle = false;
      armIdleTimer();
    }
    notifyAll();
  };

  window.addEventListener('blur', onBlur);
  window.addEventListener('focus', onFocus);
  window.addEventListener('pageshow', onFocus);
  window.addEventListener('pointerdown', markUserActivity, { passive: true });
  window.addEventListener('pointermove', markUserActivity, { passive: true });
  window.addEventListener('keydown', markUserActivity, { passive: true });
  window.addEventListener('wheel', markUserActivity, { passive: true });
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

export function subscribeBackdropActivity(listener: Listener): () => void {
  initRenderActivity();
  backdropListeners.add(listener);
  return () => {
    backdropListeners.delete(listener);
  };
}

export function subscribeAppPause(listener: Listener): () => void {
  initRenderActivity();
  windowListeners.add(listener);
  return () => {
    windowListeners.delete(listener);
  };
}
