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
  const totalSeconds = Math.ceil(total / 1000);
  const seconds = totalSeconds % 60;
  const minutes = Math.floor(totalSeconds / 60) % 60;
  const hours = Math.floor(totalSeconds / 3600) % 24;
  const days = Math.floor(totalSeconds / 86400);
  return { total, days, hours, minutes, seconds };
}

export function getCountdownStage(totalMs) {
  if (totalMs > 0 && totalMs <= 10 * 1000) return 'critical';
  if (totalMs > 0 && totalMs <= 30 * 1000) return 'focus';
  return 'normal';
}
