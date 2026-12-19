// Offline service worker for Lucky Sanchez Mobile PWA (relative URLs for GitHub Pages)
const CACHE_NAME = 'lucky-sanchez-v4';
const PRECACHE_URLS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/style.css",
  "./js/levels.js",
  "./js/i18n.js",
  "./js/storage.js",
  "./js/assets.js",
  "./js/game.js",
  "./js/app.js",
  "./assets/icons/apple-touch-icon.png",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/icons/icon-maskable-512.png",
  "./assets/images/button.png",
  "./assets/images/button_hover.png",
  "./assets/images/door_blue_h.png",
  "./assets/images/door_blue_h_open.png",
  "./assets/images/door_blue_v.png",
  "./assets/images/door_blue_v_open.png",
  "./assets/images/door_red_h.png",
  "./assets/images/door_red_h_open.png",
  "./assets/images/door_red_v.png",
  "./assets/images/door_red_v_open.png",
  "./assets/images/ending_bg.png",
  "./assets/images/ending_finale_bg.png",
  "./assets/images/floor.png",
  "./assets/images/goal_closed.png",
  "./assets/images/goal_open.png",
  "./assets/images/hud_bar.png",
  "./assets/images/key.png",
  "./assets/images/laser.png",
  "./assets/images/loading_bg.png",
  "./assets/images/lock.png",
  "./assets/images/logo.png",
  "./assets/images/menu_bg.png",
  "./assets/images/menu_panel.png",
  "./assets/images/nachos.png",
  "./assets/images/palm.png",
  "./assets/images/palm_small.png",
  "./assets/images/player_1.png",
  "./assets/images/player_2.png",
  "./assets/images/player_3.png",
  "./assets/images/player_4.png",
  "./assets/images/player_5.png",
  "./assets/images/player_usa.png",
  "./assets/images/sanchez_portrait.png",
  "./assets/images/speech_bubble.png",
  "./assets/images/speech_bubble_border.png",
  "./assets/images/speech_bubble_center.png",
  "./assets/images/stone.png",
  "./assets/images/stone_on_blue_switch.png",
  "./assets/images/stone_on_red_switch.png",
  "./assets/images/stone_pushable.png",
  "./assets/images/switch_blue_off.png",
  "./assets/images/switch_on.png",
  "./assets/images/switch_red_off.png",
  "./assets/images/tequila.png",
  "./assets/images/wall.png",
  "./assets/images/wall_alt.png"
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // HTML / CSS / JS / manifest: network-first with cached fallback so updates arrive promptly
  const isCode = event.request.mode === 'navigate' || /\.(html|css|js|json)$/i.test(url.pathname);
  if (isCode) {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            const key = event.request.mode === 'navigate' ? './index.html' : event.request;
            caches.open(CACHE_NAME).then((cache) => cache.put(key, copy));
          }
          return res;
        })
        .catch(() => caches.match(event.request.mode === 'navigate' ? './index.html' : event.request))
    );
    return;
  }

  // Images & icons: cache-first for fast offline play
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((res) => {
        if (!res || res.status !== 200 || res.type !== 'basic') return res;
        const copy = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        return res;
      });
    })
  );
});
