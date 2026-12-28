export const TARGET_TIMESTAMP = new Date('2027-01-01T00:00:00').getTime();

export function getInitialPhase() {
  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.get('preview') === '2027') {
    return 'celebration';
  }
  if (Date.now() >= TARGET_TIMESTAMP) {
    return 'celebration';
  }
  return 'countdown';
}

export function getTimeLeft(targetMs) {
  const now = Date.now();
  const total = Math.max(targetMs - now, 0);
  const seconds = Math.floor((total / 1000) % 60);
  const minutes = Math.floor((total / 1000 / 60) % 60);
  const hours = Math.floor((total / (1000 * 60 * 60)) % 24);
  const days = Math.floor(total / (1000 * 60 * 60 * 24));
  return { total, days, hours, minutes, seconds };
}
