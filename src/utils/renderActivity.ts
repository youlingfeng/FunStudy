/**
 * Global Render Activity Controller
 *
 * Automatically pauses WebGL shaders, 2D VFX canvases, and CSS animations when:
 * 1. The browser tab is hidden (`document.hidden`)
 * 2. The browser window loses OS focus (`window.blur` — e.g. user switches to another desktop app)
 * 3. A fullscreen/overlay modal completely covers the background (`backdropOccluded`)
 */

type Listener = () => void;

let initialized = false;
let windowBlurred = false;
let backdropOccluded = false;
let reducedMotion = false;

const windowListeners = new Set<Listener>();
const backdropListeners = new Set<Listener>();

function isDocumentHidden(): boolean {
  return typeof document !== 'undefined' && document.hidden;
}

/** True when the browser window is unfocused (not topmost) or tab is hidden. */
export function isAppPaused(): boolean {
  return isDocumentHidden() || windowBlurred;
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
    if (!windowBlurred) {
      windowBlurred = true;
      notifyAll();
    }
  };

  const onFocus = () => {
    if (windowBlurred) {
      windowBlurred = false;
      notifyAll();
    } else {
      syncRootClass();
    }
  };

  const onVisibility = () => {
    if (!document.hidden && document.hasFocus?.()) {
      windowBlurred = false;
    }
    notifyAll();
  };

  window.addEventListener('blur', onBlur);
  window.addEventListener('focus', onFocus);
  window.addEventListener('pageshow', onFocus);
  window.addEventListener('pointerdown', onFocus, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);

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
