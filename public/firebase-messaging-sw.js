// Offline sandbox stub for Firebase Cloud Messaging Service Worker.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
});
