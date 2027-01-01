// True inside the SquadUp Android app (Capacitor) or an installed PWA.
export function isInstalledApp() {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.Capacitor?.isNativePlatform?.()
      || window.matchMedia?.('(display-mode: standalone)').matches
      || window.navigator.standalone === true
  );
}

export function isLoggedIn() {
  try {
    return Boolean(localStorage.getItem('squadup_token'));
  } catch {
    return false;
  }
}
