const APP_CACHE = 'islamic-secondary-shell-v1.5.0';
const MEDIA_CACHE = 'islamic-secondary-media-v4';
const DATA_CACHE = 'islamic-secondary-data-v2';

const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/logos/app-icon-192.png',
  '/logos/app-icon-512.png',
  '/logos/splash-screen.png',
  '/patterns/islamic-star.svg',
  // البوابات الإسلامية
  '/images/portals/welcome-hero.webp',
  '/images/portals/islamic-makkah.webp',
  '/images/portals/challenges-hub.webp',
  '/images/portals/lessons-islamic-library.webp',
  '/images/portals/pdfs-hub.webp',
  '/images/portals/bac-annals.webp',
  '/images/portals/audio-reels.webp',
  '/images/portals/duel-arena.webp',
  '/images/portals/traps-hunter.webp',
  '/images/portals/mistakes-bank.webp',
  '/images/portals/leaderboard-medals.webp',
  '/images/portals/certificates-hub.webp',
  '/images/portals/mindmaps-hub.webp',
  // أغلفة الكتب الإسلامية الـ 7 الملونة والمُذهّبة
  '/images/books/book-cover-emerald.webp',
  '/images/books/book-cover-navy.webp',
  '/images/books/book-cover-burgundy.webp',
  '/images/books/book-cover-teal.webp',
  '/images/books/book-cover-brown.webp',
  '/images/books/book-cover-olive.webp',
  '/images/books/book-cover-plum.webp',
  // خلفيات المساجد الفريدة الـ 23 للتحديات (0% تكرار)
  '/images/challenges/mosques/mosque-01.webp',
  '/images/challenges/mosques/mosque-02.webp',
  '/images/challenges/mosques/mosque-03.webp',
  '/images/challenges/mosques/mosque-04.webp',
  '/images/challenges/mosques/mosque-05.webp',
  '/images/challenges/mosques/mosque-06.webp',
  '/images/challenges/mosques/mosque-07.webp',
  '/images/challenges/mosques/mosque-08.webp',
  '/images/challenges/mosques/mosque-09.webp',
  '/images/challenges/mosques/mosque-10.webp',
  '/images/challenges/mosques/mosque-11.webp',
  '/images/challenges/mosques/mosque-12.webp',
  '/images/challenges/mosques/mosque-13.webp',
  '/images/challenges/mosques/mosque-14.webp',
  '/images/challenges/mosques/mosque-15.webp',
  '/images/challenges/mosques/mosque-16.webp',
  '/images/challenges/mosques/mosque-17.webp',
  '/images/challenges/mosques/mosque-18.webp',
  '/images/challenges/mosques/mosque-19.webp',
  '/images/challenges/mosques/mosque-20.webp',
  '/images/challenges/mosques/mosque-21.webp',
  '/images/challenges/mosques/mosque-22.webp',
  '/images/challenges/mosques/mosque-23.webp',
  // الملخص الشامل الجاهز للطباعة (18 وحدة • 3 فصول)
  '/assets/islamic/docs/summary-3as-charef.pdf',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(APP_CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS).catch(() => {}))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== APP_CACHE && k !== MEDIA_CACHE && k !== DATA_CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // استثناء فيديوهات يوتيوب فقط من التخزين المؤقت أوفلاين (تتطلب إنترنت)
  if (
    url.hostname.includes('youtube.com') ||
    url.hostname.includes('youtube-nocookie.com') ||
    url.hostname.includes('ytimg.com') ||
    url.hostname.includes('googlevideo.com')
  ) {
    return;
  }

  // 1) بيانات Supabase القرائية: StaleWhileRevalidate
  if (url.hostname.includes('supabase.co')) {
    event.respondWith(
      caches.open(DATA_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        const networkPromise = fetch(req)
          .then((res) => {
            if (res && res.ok) cache.put(req, res.clone());
            return res;
          })
          .catch(() => cached);
        return cached || networkPromise;
      }),
    );
    return;
  }

  // 2) الصور والخطوط والملفات الثابتة (assets/js/css/webp/png/jpg/pdf): CacheFirst
  const isStaticAsset =
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/images/') ||
    url.pathname.startsWith('/logos/') ||
    url.pathname.startsWith('/patterns/') ||
    url.hostname.includes('fonts.googleapis.com') ||
    url.hostname.includes('fonts.gstatic.com') ||
    /\.(?:js|css|webp|png|jpg|jpeg|svg|woff2|pdf)$/i.test(url.pathname);

  if (isStaticAsset) {
    event.respondWith(
      caches.open(MEDIA_CACHE).then(async (cache) => {
        const cached = (await cache.match(req)) || (await caches.match(req));
        if (cached) return cached;
        try {
          const res = await fetch(req);
          if (res && (res.ok || res.type === 'opaque')) {
            cache.put(req, res.clone());
          }
          return res;
        } catch {
          return cached || Response.error();
        }
      }),
    );
    return;
  }

  // 3) تنقّل الصفحات (Navigation HTML): NetworkFirst مع سقوط فوري إلى index.html المخزن أوفلاين
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(APP_CACHE).then((c) => c.put('/index.html', copy));
          }
          return res;
        })
        .catch(async () => {
          const cache = await caches.open(APP_CACHE);
          return (await cache.match('/index.html')) || (await cache.match('/'));
        }),
    );
  }
});
