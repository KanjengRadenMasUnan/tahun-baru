export function isFullscreenSupported() {
  if (typeof document === 'undefined') return false;
  const el = document.documentElement;
  const hasStd = typeof el.requestFullscreen === 'function';
  const hasWebkit = typeof el.webkitRequestFullscreen === 'function';
  const stdOk = hasStd && document.fullscreenEnabled !== false;
  const webkitOk = hasWebkit && document.webkitFullscreenEnabled !== false;
  return stdOk || webkitOk;
}

export function isFullscreenActive() {
  if (typeof document === 'undefined') return false;
  return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
}

export async function requestAppFullscreen() {
  if (typeof document === 'undefined') return false;
  if (isFullscreenActive()) return true;
  const el = document.documentElement;
  try {
    if (typeof el.requestFullscreen === 'function') {
      try {
        await el.requestFullscreen({ navigationUI: 'hide' });
      } catch {
        await el.requestFullscreen();
      }
      return true;
    }
    if (typeof el.webkitRequestFullscreen === 'function') {
      await el.webkitRequestFullscreen();
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

export async function exitAppFullscreen() {
  if (typeof document === 'undefined') return false;
  if (!isFullscreenActive()) return true;
  try {
    if (typeof document.exitFullscreen === 'function') {
      await document.exitFullscreen();
      return true;
    }
    if (typeof document.webkitExitFullscreen === 'function') {
      await document.webkitExitFullscreen();
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

export async function toggleAppFullscreen() {
  if (isFullscreenActive()) {
    return exitAppFullscreen();
  }
  return requestAppFullscreen();
}

export function subscribeFullscreenChange(callback) {
  if (typeof document === 'undefined') return () => {};
  document.addEventListener('fullscreenchange', callback);
  document.addEventListener('webkitfullscreenchange', callback);
  return () => {
    document.removeEventListener('fullscreenchange', callback);
    document.removeEventListener('webkitfullscreenchange', callback);
  };
}