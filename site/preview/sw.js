// Push, and the app itself for members who keep the plan on their device.
// Without that choice nothing is stored and every request goes to the network.
// The API is outside this scope and is never answered or stored here.
const KEEP = "jakarta-offline";
const home = self.registration.scope;
const PATIENCE = 4000; // weak signal: open the kept app instead of waiting

self.addEventListener("install", (event) =>
  event.waitUntil(self.skipWaiting()),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim()),
);

// Looking a file up by cache name never creates the cache.
const kept = (url) =>
  caches.match(url, {
    cacheName: KEEP,
    ignoreSearch: true,
    ignoreVary: true,
  });

/** Store this release: its files first, the page last, then drop old files. */
async function keep() {
  const page = await fetch(home, { cache: "no-store" });
  if (!page.ok) throw Error("page " + page.status);
  const html = await page.clone().text();
  const files = [...html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)].map(
    (m) => new URL(m[1], home).href,
  );
  if (!files.length) throw Error("no bundle");
  const cache = await caches.open(KEEP);
  for (const url of files) if (!(await cache.match(url))) await cache.add(url);
  await cache.put(home, page);
  for (const request of await cache.keys())
    if (request.url !== home && !files.includes(request.url))
      await cache.delete(request);
}
// One at a time, so turning it off can't be overtaken by a save in progress.
let queue = Promise.resolve();
self.addEventListener("message", (event) => {
  const job = { keep, forget: () => caches.delete(KEEP) }[event.data];
  if (!job) return;
  queue = queue.then(job).then(
    () => event.ports[0]?.postMessage(true),
    () => event.ports[0]?.postMessage(false),
  );
  event.waitUntil(queue);
});

async function open(request) {
  const copy = await kept(home);
  if (!copy) return fetch(request);
  const late = new Promise((done) => setTimeout(done, PATIENCE, copy));
  const live = fetch(request).then((r) => (r.status >= 500 ? copy : r));
  return Promise.race([live.catch(() => copy), late]);
}
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || !url.href.startsWith(home)) return;
  if (request.mode === "navigate") {
    if (url.pathname === new URL(home).pathname)
      event.respondWith(open(request));
  } else if (url.pathname.includes("/assets/"))
    // Hashed names never change content, so a kept file is always right.
    event.respondWith(kept(request.url).then((r) => r || fetch(request)));
});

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
