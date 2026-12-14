// Only handle push. Navigations, API and hashed bundles stay on the network.
self.addEventListener("install", (event) =>
  event.waitUntil(self.skipWaiting()),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim()),
);
self.addEventListener("push", (event) => {
  event.waitUntil(
    self.registration.showNotification("Jakarta", {
      body: "There’s new trip activity. Open Jakarta to catch up.",
      tag: "jakarta-activity",
      icon: new URL("icon-192.png", self.registration.scope).href,
    }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const home = self.registration.scope;
      const tabs = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      const tab = tabs.find(
        (t) => new URL(t.url).pathname === new URL(home).pathname,
      );
      if (tab) {
        await tab.focus();
        tab.postMessage("activity");
        return;
      }
      await self.clients.openWindow(home + "#activity");
    })(),
  );
});
