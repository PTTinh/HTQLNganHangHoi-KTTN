/**
 * Cross-browser Fullscreen API helpers for the online exam room.
 * Handles vendor prefixes and safely identifies browsers (e.g. iOS Safari)
 * where document-level Fullscreen API is unavailable.
 */

export function getFullscreenElement() {
  if (typeof document === 'undefined') return null;
  return (
    document.fullscreenElement ||
    document.webkitFullscreenElement ||
    document.msFullscreenElement ||
    null
  );
}

export function isFullscreenSupported() {
  if (typeof document === 'undefined') return false;
  const el = document.documentElement;
  const hasMethod = Boolean(
    el &&
      (typeof el.requestFullscreen === 'function' ||
        typeof el.webkitRequestFullscreen === 'function' ||
        typeof el.msRequestFullscreen === 'function'),
  );
  if (!hasMethod) return false;
  if (typeof document.fullscreenEnabled === 'boolean') {
    return document.fullscreenEnabled;
  }
  if (typeof document.webkitFullscreenEnabled === 'boolean') {
    return document.webkitFullscreenEnabled;
  }
  return true;
}

export function watchFullscreenChanges(onChange, active = Boolean(getFullscreenElement())) {
  const events = ['fullscreenchange', 'webkitfullscreenchange', 'MSFullscreenChange'];
  const handleChange = () => {
    const next = Boolean(getFullscreenElement());
    if (next === active) return;
    active = next;
    onChange(next);
  };
  events.forEach((event) => document.addEventListener(event, handleChange));
  handleChange();
  return () => events.forEach((event) => document.removeEventListener(event, handleChange));
}

export async function requestAppFullscreen() {
  if (typeof document === 'undefined' || !isFullscreenSupported()) return false;
  if (getFullscreenElement()) return true;

  const el = document.documentElement;
  try {
    if (typeof el.requestFullscreen === 'function') {
      await el.requestFullscreen({ navigationUI: 'hide' });
    } else if (typeof el.webkitRequestFullscreen === 'function') {
      await el.webkitRequestFullscreen();
    } else if (typeof el.msRequestFullscreen === 'function') {
      await el.msRequestFullscreen();
    } else {
      return false;
    }
    return Boolean(getFullscreenElement());
  } catch {
    return false;
  }
}

export async function exitAppFullscreen() {
  if (typeof document === 'undefined' || !getFullscreenElement()) return;
  try {
    if (typeof document.exitFullscreen === 'function') {
      await document.exitFullscreen();
    } else if (typeof document.webkitExitFullscreen === 'function') {
      await document.webkitExitFullscreen();
    } else if (typeof document.msExitFullscreen === 'function') {
      await document.msExitFullscreen();
    }
  } catch {
    // Ignore errors when fullscreen was already dismissed by the browser.
  }
}
