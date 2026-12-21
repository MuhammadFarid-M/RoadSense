// RoadSense service worker: lets alerts surface as system notifications while the tab is open or backgrounded.
// NOTE: browsers do not run page JavaScript (and so cannot track GPS) once the tab/app is closed.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window" }).then((cs) => (cs[0] ? cs[0].focus() : self.clients.openWindow(e.notification.data?.url || "/map"))));
});
