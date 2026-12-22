// generado por game/pwa-plugin.ts: no editar a mano
// SHELL, ASSETS, RELEASE y PRECACHE se rellenan al servir o publicar el juego (scripts/precache.py): no guardes aquí sus valores
const SHELL = 'ro-shell-f59ef6dda374';
const ASSETS = 'ro-assets-d4ee0f53f2aa';
const FONTS = 'ro-fonts';
// versión de release.json: la página solo avisa al jugador cuando cambia
const RELEASE = "1.6.0";
const PRECACHE = JSON.parse(atob('W1siYXBwLWljb25zL2FwcC1yby0xOTIucG5nIiwzMDk5NF0sWyJhcHAtaWNvbnMvYXBwLXJvLTUxMi5wbmciLDEzNzY1NF0sWyJhcHAtaWNvbnMvYXBwLXJvLWFwcGxlLTE4MC5wbmciLDI0NTkxXSxbImFwcC1pY29ucy9hcHAtcm8tbWFza2FibGUtNTEyLnBuZyIsMTA4MDc3XSxbImFwcC1pY29ucy9mYXZpY29uLXJvLTY0LnBuZyIsNTAwOV0sWyJhcHAtbWFuaWZlc3QuanNvbiIsNjY1XSxbImJ1aWxkL0JpdG1hcEZvbnQtQjJNSXE1Nk4uanMiLDEzMzY0XSxbImJ1aWxkL0NhbnZhc1Bvb2wtYkxxRFdiVXEuanMiLDc4NjJdLFsiYnVpbGQvQ2FudmFzUmVuZGVyZXItQ1Z0SG1pNlkuanMiLDE4ODI3XSxbImJ1aWxkL0ZpbHRlci1DZGdIWVUwei5qcyIsMTEzMV0sWyJidWlsZC9SZW5kZXJUYXJnZXRTeXN0ZW0tREZ2aHA1ZHQuanMiLDU0MjI0XSxbImJ1aWxkL1RleHRTdHlsZS1DSzlNSzd2Ty5qcyIsMjIxNTJdLFsiYnVpbGQvV2ViR0xSZW5kZXJlci1EamFaVlBqTS5qcyIsNzQxODldLFsiYnVpbGQvV2ViR1BVUmVuZGVyZXItRGt3d2tWX1MuanMiLDU2Nzc2XSxbImJ1aWxkL2Jyb3dzZXJBbGwtMVFRc2lBekcuanMiLDQ0NDU1XSxbImJ1aWxkL2dldFBvMlRleHR1cmVGcm9tU291cmNlLUJpSHcwNWJrLmpzIiw3MDBdLFsiYnVpbGQvZ2V0VGV4ZWxSYW5nZVJlY3RzLUQ2NEZmVGVULmpzIiwxMDU2Ml0sWyJidWlsZC9tYWluLUI1ZlBaSDFNLmpzIiwxOTQ5MjQ5XSxbImJ1aWxkL21haW4taE9jTzZwenUuY3NzIiwyNTQ1ODFdLFsiYnVpbGQvc291bF9saW5rZXItSkk3X1p6RncuanMiLDMzMTQ3OTVdLFsiYnVpbGQvdGFsZW50cy1DM3FnZWEwMy5qcyIsOTYxNl0sWyJidWlsZC93ZWJ3b3JrZXJBbGwtQ0tPUE5OblYuanMiLDE1NTAyXSxbImluZGV4Lmh0bWwiLDUyNTkwXSxbInJlbGVhc2UuanNvbiIsODE2Nl0sWyJzYXZlLXRyYW5zZmVyLmpzIiwxNjE3N10sWyJzdGFuZGFsb25lLWFkdmFuY2VkLW91dGZpdHMuanMiLDU3OV0sWyJzdGFuZGFsb25lLWFkdmFuY2VkLXByb2dyZXNzaW9uLmpzIiw1NTVdLFsic3RhbmRhbG9uZS1hZHZhbmNlZC1za2lsbC1uYW1lcy5qcyIsMjg0Nl0sWyJzdGFuZGFsb25lLWFkdmFuY2VkLXNraWxscy5qcyIsNTU1NzddLFsic3RhbmRhbG9uZS1hd2FrZW5pbmcuanMiLDIwMDRdLFsic3RhbmRhbG9uZS1iYXR0bGUtY29udHJvbHMuanMiLDEzOTQxXSxbInN0YW5kYWxvbmUtYm9zcy1zdW1tb25zLmpzIiwxNjQwXSxbInN0YW5kYWxvbmUtY2hhdC1rZXlib2FyZC5qcyIsMjM1N10sWyJzdGFuZGFsb25lLWNvbnRlbnQuY3NzIiw4NTE1XSxbInN0YW5kYWxvbmUtY29udGVudC5qcyIsMTc4MTRdLFsic3RhbmRhbG9uZS1mYWxjb24uanMiLDY4MTBdLFsic3RhbmRhbG9uZS1nbGFzdC1oZWltLXN0b3J5LmpzIiwyMTU3MF0sWyJzdGFuZGFsb25lLWdsYXN0LWhlaW0uanMiLDE4MjJdLFsic3RhbmRhbG9uZS1qZXdlbGVyLmpzIiw1ODY0XSxbInN0YW5kYWxvbmUtbGFieXJpbnRoLmpzIiwzMTI5XSxbInN0YW5kYWxvbmUtbWlycm9yLWltYWdlLmpzIiw3NjQ1XSxbInN0YW5kYWxvbmUtbmV3cy5qcyIsNDM0OF0sWyJzdGFuZGFsb25lLW9yYy12aWxsYWdlLmpzIiwyNzA5XSxbInN0YW5kYWxvbmUtcGFydHktY2hhdC5qcyIsMTAxMTVdLFsic3RhbmRhbG9uZS1wYXJ0eS1jbGllbnQuanMiLDE0MDEyXSxbInN0YW5kYWxvbmUtcGFydHktY29tYmF0LmpzIiwyODEzXSxbInN0YW5kYWxvbmUtcGFydHktY29uZmlnLmpzb24iLDE4XSxbInN0YW5kYWxvbmUtcGFydHktaGVhbGluZy5qcyIsMzU4Ml0sWyJzdGFuZGFsb25lLXBhcnR5LWludml0ZS5qcyIsMTc3NF0sWyJzdGFuZGFsb25lLXBhcnR5LWxvb3QtZmVlZC5qcyIsMTUzNF0sWyJzdGFuZGFsb25lLXBhcnR5LXBpY2tlci10YXBzLmpzIiwyMjI4XSxbInN0YW5kYWxvbmUtcGFydHktcHJvdG9jb2wuanMiLDkwNjRdLFsic3RhbmRhbG9uZS1wYXJ0eS11aS5qcyIsMTgyMDNdLFsic3RhbmRhbG9uZS1wYXJ0eS13aW5kb3cuanMiLDEwMTY1XSxbInN0YW5kYWxvbmUtcGFydHkuY3NzIiwzMDYzNV0sWyJzdGFuZGFsb25lLXB5cmFtaWQtcGxheWVyLmpzIiw0MjkzXSxbInN0YW5kYWxvbmUtcHlyYW1pZC1zdGF0dXMuanMiLDYzNDBdLFsic3RhbmRhbG9uZS1weXJhbWlkLmpzIiwxMTIyM10sWyJzdGFuZGFsb25lLXNwbGFzaC5jc3MiLDUxMjZdLFsic3RhbmRhbG9uZS1zdGFnZS1zdGF0ZS5qcyIsNjAyOV0sWyJzdGFuZGFsb25lLXRvd2VyLXJ1bnRpbWUuanMiLDQxNDFdLFsic3RhbmRhbG9uZS10b3dlci5qcyIsMTIyOTddLFsic3RhbmRhbG9uZS10b3duLWNhbWVyYS5qcyIsNjE4OF0sWyJzdGFuZGFsb25lLXRvd24tY2FwdGFpbi5qcyIsMzY1NF0sWyJzdGFuZGFsb25lLXRvd24tY2hhdC1mZWVkLmpzIiw2OTUzXSxbInN0YW5kYWxvbmUtdG93bi1jaGF0LXByb3RvY29sLmpzIiw1MjMxXSxbInN0YW5kYWxvbmUtdG93bi1jaGF0LmpzIiw4MzQ3XSxbInN0YW5kYWxvbmUtdG93bi1jb25maWcuanNvbiIsM10sWyJzdGFuZGFsb25lLXRvd24taW5zcGVjdC1wcm90b2NvbC5qcyIsNTMxMV0sWyJzdGFuZGFsb25lLXRvd24taW5zcGVjdC5qcyIsNDY4Ml0sWyJzdGFuZGFsb25lLXRvd24tbW90aW9uLmpzIiwzNDg0XSxbInN0YW5kYWxvbmUtdG93bi1uZXR3b3JrLmpzIiwxNDIxNV0sWyJzdGFuZGFsb25lLXRvd24tcGFydHktcHJvdG9jb2wuanMiLDEyNzddLFsic3RhbmRhbG9uZS10b3duLXBhcnR5LmpzIiw5NTAwXSxbInN0YW5kYWxvbmUtdG93bi1wcm90b2NvbC5qcyIsOTIwNF0sWyJzdGFuZGFsb25lLXRvd24tcXVpY2stcGFydHkuanMiLDEzMTgyXSxbInN0YW5kYWxvbmUtdG93bi1yb29tcy1jbGllbnQuanMiLDc1NzVdLFsic3RhbmRhbG9uZS10b3duLXJvb21zLmNzcyIsNTg5OV0sWyJzdGFuZGFsb25lLXRvd24tcm9vbXMuanMiLDE3MjE5XSxbInN0YW5kYWxvbmUtdG93bi1zZXJ2aWNlcy5qcyIsNjczNV0sWyJzdGFuZGFsb25lLXRvd24td2hpc3Blci5qcyIsODQyMV0sWyJzdGFuZGFsb25lLXRvd24uY3NzIiw3NDc1XSxbInN0YW5kYWxvbmUtdG93bi5qcyIsMjAxNzBdLFsic3RhbmRhbG9uZS13ZWFwb24tZHJvcHMuanMiLDE2ODVdLFsidmVuZG9yL3N1cGFiYXNlLWNsaWVudC5qcyIsMjI3NjIyXSxbImN1c3RvbS9xdWFsaXR5LW9mLWxpZmUtY29yZS5tanMiLDgyMDhdLFsiY3VzdG9tL3F1YWxpdHktb2YtbGlmZS5tanMiLDEzMjEzXSxbImN1c3RvbS9xdWFsaXR5LW9mLWxpZmUuY3NzIiw3NTg1XSxbImN1c3RvbS9mbG9hdGluZy1jaGF0Lm1qcyIsMjY0NF0sWyJjdXN0b20vcHJvZ3Jlc3Npb24tY29yZS5tanMiLDEyNzE0XSxbImN1c3RvbS9wcm9ncmVzc2lvbi5tanMiLDMxMDEzXSxbImN1c3RvbS9wcm9ncmVzc2lvbi5jc3MiLDUyMjVdLFsiY3VzdG9tL3NldHMtbmctY29yZS5tanMiLDEwODY4XSxbImN1c3RvbS9zZXRzLW5nLm1qcyIsODAwMl0sWyJjdXN0b20vc3RhdHMtYmFsYW5jZS1jb3JlLm1qcyIsMTQ5OTRdLFsiY3VzdG9tL3N0YXRzLWJhbGFuY2UubWpzIiw0MjA2XSxbImN1c3RvbS9jbG91ZC1jb25maWcubWpzIiw0MDldLFsiY3VzdG9tL2Nsb3VkLXN5bmMtY29yZS5tanMiLDEyMTM2XSxbImN1c3RvbS9jbG91ZC1zeW5jLm1qcyIsMjYyNDRdLFsiY3VzdG9tL3dhcmRyb2JlLm1qcyIsMzY0MV0sWyJjdXN0b20vdHJpYWwtdG93ZXIubWpzIiwzMDkzXSxbImN1c3RvbS9hZHZhbmNlZC10cmlhbHMubWpzIiwyNDgyXSxbImN1c3RvbS9mZXN0aXZhbC1tYWlsLWNvcmUubWpzIiwxMDI4NF0sWyJjdXN0b20vZmVzdGl2YWwtbWFpbC5tanMiLDEwODc4XSxbImN1c3RvbS9vbmxpbmUtY29yZS5tanMiLDE5MDUxXSxbImN1c3RvbS9vbmxpbmUtc29jaWFsLm1qcyIsNDI4NDBdLFsiY3VzdG9tL2hkLWdyYXBoaWNzLm1qcyIsMTQ0NzJdLFsiY3VzdG9tL3N0ZXAwLWZpeGVzLm1qcyIsMTU2NjVdLFsiY3VzdG9tL3NlZWQtY2hhbGxlbmdlLWNvcmUubWpzIiwxMzg0NV0sWyJjdXN0b20vc2VlZC1jaGFsbGVuZ2UubWpzIiwyODIxMl0sWyJjdXN0b20vdGFibGV0LXJlc3BvbnNpdmUuY3NzIiwxNDA0N11d'));
const SCOPE = new URL(self.registration.scope);
const INDEX = new URL('index.html', SCOPE).href;

const TOTAL = PRECACHE.reduce((n, [, size]) => n + size, 0) || 1;

// lo que lleva bajado, a las páginas abiertas (como mucho cada 100 ms): la portada enseña «Actualizando… X%» (pwa.ts)
let loaded = 0;
let lastReport = 0;
async function report(force) {
  const now = Date.now();
  if (!force && now - lastReport < 100) return;
  lastReport = now;
  const p = Math.min(1, loaded / TOTAL);
  for (const c of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) c.postMessage({ t: 'sw-progress', p });
}

// cada archivo se cuenta mientras llega (leyendo una copia) y se guarda entero; si falla uno, falla la instalación
// (como addAll) y se queda la versión de antes
async function precache() {
  const cache = await caches.open(SHELL);
  let cursor = 0;
  const worker = async () => {
    while (cursor < PRECACHE.length) {
      const [u] = PRECACHE[cursor++];
      // cache: 'reload' para no meter en la caché nueva una copia vieja de la caché HTTP
      const res = await fetch(new Request(u, { cache: 'reload' }));
      if (!res.ok) throw new Error(u + ': ' + res.status);
      const body = res.clone().body;
      if (body) {
        const reader = body.getReader();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          loaded += value.length;
          void report(false);
        }
      }
      await cache.put(u, res);
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, PRECACHE.length) }, worker));
  await report(true);
}

self.addEventListener('install', (e) => {
  e.waitUntil(precache());
});

self.addEventListener('activate', (e) => {
  const keep = [SHELL, ASSETS, FONTS];
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('ro-') && !keep.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// precarga desde la plaza (prefetch.ts): la página manda los archivos de los mapas de sus stages y aquí se bajan y
// guardan de uno en uno, sin pasar por la página (en el iPhone, la memoria de la página es la que cierra Safari).
// 'warm-stop' (al salir de la plaza) la corta para dejar la red a la partida.
let warmGen = 0;
let warmAbort = null;
async function warm(gen, urls) {
  const cache = await openCache(ASSETS);
  if (!cache) return;
  const abort = (warmAbort = new AbortController());
  for (const u of urls) {
    if (gen !== warmGen) return;
    try {
      if (await cached(cache, u, { ignoreVary: true })) continue;
      const net = new URL(u);
      net.searchParams.set('v', ASSETS);
      const res = await fetch(net.href, { signal: abort.signal, priority: 'low' });
      if (res.ok && res.status === 200 && gen === warmGen) await cache.put(u, res).catch(() => {});
    } catch {
      // cortada o sin red: lo que falte se bajará al jugar
    }
  }
}

// la página manda 'skip-waiting' cuando el jugador acepta la versión nueva
self.addEventListener('message', (e) => {
  const d = e.data;
  if (d === 'skip-waiting') self.skipWaiting();
  else if (d && d.t === 'release?') e.ports[0]?.postMessage({ t: 'release', release: RELEASE });
  else if (d && (d.t === 'warm' || d.t === 'warm-stop')) {
    warmGen++;
    warmAbort?.abort();
    warmAbort = null;
    if (d.t !== 'warm' || !Array.isArray(d.urls)) return;
    const urls = d.urls.filter((u) => typeof u === 'string' && u.startsWith(SCOPE.origin + SCOPE.pathname + 'assets/'));
    e.waitUntil(warm(warmGen, urls));
  }
});

// ignoreVary: el servidor puede mandar "Vary: Origin" y los módulos JS/CSS se piden con cabecera Origin
// version: se añade a la URL al bajarlo (?v=) para que la CDN (Cloudflare) no devuelva la copia de antes del despliegue
// la caché puede fallar (borrados los datos del sitio con el worker aún vivo, almacenamiento lleno o bloqueado): entonces
// se va a la red como sin worker, en vez de dejar la página sin sus archivos
const openCache = (name) => caches.open(name).catch(() => null);
const cached = (cache, req, opts) => (cache ? cache.match(req, opts).catch(() => undefined) : undefined);
const store = (cache, req, res) => void cache?.put(req, res).catch(() => {});

async function cacheFirst(req, cacheName, version) {
  const cache = await openCache(cacheName);
  const hit = await cached(cache, req, { ignoreVary: true });
  if (hit) return hit;
  let net = req;
  if (version) {
    const u = new URL(req.url);
    u.searchParams.set('v', version);
    net = u.href;
  }
  const res = await fetch(net);
  if (res.ok && res.status === 200) store(cache, req, res.clone());
  return res;
}

// el índice de los assets va siempre a la red (la caché solo sin conexión): si se pidió mientras se subía un
// despliegue y se guardó uno viejo, con cacheFirst se quedaría atascado y el código nuevo no encontraría lo nuevo
async function networkFirst(req, cacheName) {
  const cache = await openCache(cacheName);
  try {
    const res = await fetch(req, { cache: 'no-store' });
    if (res.ok && res.status === 200) store(cache, req, res.clone());
    return res;
  } catch (err) {
    const hit = await cached(cache, req, { ignoreVary: true });
    if (hit) return hit;
    throw err;
  }
}

async function staleWhileRevalidate(req, cacheName) {
  const cache = await openCache(cacheName);
  const hit = await cached(cache, req, { ignoreVary: true });
  const net = fetch(req).then((res) => {
    if (res.ok || res.type === 'opaque') store(cache, req, res.clone());
    return res;
  });
  return hit || net;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  // la música va por <audio>, que pide trozos (Range): esa la sirve la red tal cual
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);

  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(staleWhileRevalidate(req, FONTS));
    return;
  }
  if (url.origin !== SCOPE.origin || !url.pathname.startsWith(SCOPE.pathname)) return;

  // solo la portada es el juego; otras páginas (legal.html) van a la red como cualquier web
  if (req.mode === 'navigate' && (url.pathname === SCOPE.pathname || url.pathname === SCOPE.pathname + 'index.html')) {
    e.respondWith(caches.match(INDEX, { cacheName: SHELL, ignoreVary: true }).catch(() => undefined).then((r) => r || fetch(req)));
    return;
  }
  if (url.pathname === SCOPE.pathname + 'assets/manifest.json') {
    e.respondWith(networkFirst(req, ASSETS));
    return;
  }
  if (url.pathname.startsWith(SCOPE.pathname + 'assets/')) {
    e.respondWith(cacheFirst(req, ASSETS, ASSETS));
    return;
  }
  e.respondWith(caches.match(req, { cacheName: SHELL, ignoreSearch: true, ignoreVary: true }).catch(() => undefined).then((r) => r || fetch(req)));
});
