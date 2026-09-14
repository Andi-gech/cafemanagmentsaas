// CaféOS Progressive Web App Service Worker
const CACHE_VERSION = "cafeos-pwa-v1";
const PRECACHE_ASSETS = [
  "/offline",
  "/favicon.svg",
  "/icons/icon-192x192.png",
  "/icons/icon-512x512.png",
  "/icons/apple-touch-icon.png",
  "/manifest.json"
];

// 1. Install Event: Cache Core Offline Shell
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) => {
        return cache.addAll(PRECACHE_ASSETS).catch((err) => {
          console.warn("[SW] Some precache assets failed to load:", err);
        });
      })
      .then(() => self.skipWaiting())
  );
});

// 2. Activate Event: Clean up legacy caches & take immediate control
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => {
            if (cacheName !== CACHE_VERSION) {
              return caches.delete(cacheName);
            }
          })
        );
      })
      .then(() => self.clients.claim())
  );
});

// 3. Fetch Event: Intelligent Strategy Routing
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Only handle HTTP/HTTPS GET requests
  if (request.method !== "GET" || !url.protocol.startsWith("http")) {
    return;
  }

  // A. API Requests: Network Only with JSON Offline Fallback
  if (url.pathname.startsWith("/api/")) {
    event.respondWith(
      fetch(request).catch(() => {
        return new Response(
          JSON.stringify({
            offline: true,
            error: "You are currently offline. Local changes will sync when reconnected.",
          }),
          {
            status: 503,
            headers: { "Content-Type": "application/json" },
          }
        );
      })
    );
    return;
  }

  // B. Page Navigation Requests (HTML documents)
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseToCache = networkResponse.clone();
            caches.open(CACHE_VERSION).then((cache) => {
              cache.put(request, responseToCache);
            });
          }
          return networkResponse;
        })
        .catch(async () => {
          // Attempt to retrieve cached version of the requested page
          const cachedResponse = await caches.match(request);
          if (cachedResponse) {
            return cachedResponse;
          }
          // Fallback to offline page
          const offlinePage = await caches.match("/offline");
          return offlinePage || new Response("Offline", { status: 503 });
        })
    );
    return;
  }

  // C. Static Assets & Next.js Chunks: Stale-While-Revalidate
  const isStaticAsset =
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname.endsWith(".css") ||
    url.pathname.endsWith(".js") ||
    url.pathname.endsWith(".woff2") ||
    url.pathname.endsWith(".png") ||
    url.pathname.endsWith(".svg");

  if (isStaticAsset) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        const fetchPromise = fetch(request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              const responseToCache = networkResponse.clone();
              caches.open(CACHE_VERSION).then((cache) => {
                cache.put(request, responseToCache);
              });
            }
            return networkResponse;
          })
          .catch(() => cachedResponse);

        return cachedResponse || fetchPromise;
      })
    );
    return;
  }

  // Default: Network with Cache Fallback
  event.respondWith(
    fetch(request).catch(() => caches.match(request))
  );
});

// 4. Message Event: Support manual skip waiting trigger
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

// 5. Web Push Event: Receive and display native system push notifications
self.addEventListener("push", (event) => {
  let data = {
    title: "CaféOS Alert",
    message: "New operational alert in your café workspace",
    actionUrl: "/dashboard",
    priority: "NORMAL",
  };

  if (event.data) {
    try {
      data = event.data.json();
    } catch {
      data.message = event.data.text() || data.message;
    }
  }

  const priority = data.priority || "NORMAL";
  let vibrate = [100, 50, 100];
  if (priority === "URGENT") {
    vibrate = [200, 100, 200, 100, 400]; // Loud double-buzz for waiter service call & urgent kitchen orders
  } else if (priority === "HIGH") {
    vibrate = [150, 80, 150]; // Inventory low-stock warning
  }

  const title = data.title || "CaféOS Notification";
  const options = {
    body: data.message || data.body || "",
    icon: data.icon || "/icons/icon-192x192.png",
    badge: "/icons/favicon-32x32.png",
    data: {
      url: data.actionUrl || data.url || "/dashboard",
      timestamp: Date.now(),
      priority,
    },
    vibrate,
    tag: data.tag || `cafeos-${Date.now()}`,
    renotify: true,
    requireInteraction: priority === "URGENT",
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

// 6. Notification Click Event: Focus existing window or open action URL
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || "/dashboard";

  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) {
          client.focus();
          if ("navigate" in client && targetUrl) {
            return client.navigate(targetUrl);
          }
          return;
        }
      }
      if (clients.openWindow && targetUrl) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});

// 7. Push Subscription Change: Handle browser token auto-refresh
self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(
    self.registration.pushManager
      .subscribe(event.oldSubscription.options)
      .then((newSubscription) => {
        return fetch("/api/notifications/push/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(newSubscription),
        });
      })
      .catch((err) => {
        console.warn("[SW] pushsubscriptionchange failed:", err);
      })
  );
});

