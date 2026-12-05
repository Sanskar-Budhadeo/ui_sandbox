/** Alert staff that a long import finished, even if they switched to another tab. */
export function requestImportNotifyPermission() {
  try {
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') void Notification.requestPermission();
  } catch { /* unsupported */ }
}

export function notifyImportFinished(title: string, body: string) {
  try {
    if (typeof document !== 'undefined' && document.hidden && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      new Notification(title, { body });
    }
  } catch { /* unsupported */ }
  if (typeof document !== 'undefined' && document.hidden) {
    const original = document.title;
    const timer = window.setInterval(() => { document.title = document.title === title ? original : title; }, 1200);
    const stop = () => { if (!document.hidden) { window.clearInterval(timer); document.title = original; document.removeEventListener('visibilitychange', stop); } };
    document.addEventListener('visibilitychange', stop);
  }
}
