// generado por game/pwa-plugin.ts: no editar a mano
// SHELL, ASSETS, RELEASE y PRECACHE se rellenan al servir o publicar el juego (scripts/precache.py): no guardes aquí sus valores
const SHELL = 'ro-shell-ba085bfe2614';
const ASSETS = 'ro-assets-d4ee0f53f2aa';
const FONTS = 'ro-fonts';
// versión de release.json: la página solo avisa al jugador cuando cambia
const RELEASE = "1.6.0";
const PRECACHE = JSON.parse(atob('W1siYXBwLWljb25zL2FwcC1yby0xOTIucG5nIiwzMDk5NF0sWyJhcHAtaWNvbnMvYXBwLXJvLTUxMi5wbmciLDEzNzY1NF0sWyJhcHAtaWNvbnMvYXBwLXJvLWFwcGxlLTE4MC5wbmciLDI0NTkxXSxbImFwcC1pY29ucy9hcHAtcm8tbWFza2FibGUtNTEyLnBuZyIsMTA4MDc3XSxbImFwcC1pY29ucy9mYXZpY29uLXJvLTY0LnBuZyIsNTAwOV0sWyJhcHAtbWFuaWZlc3QuanNvbiIsNjY1XSxbImJ1aWxkL0JpdG1hcEZvbnQtQjJNSXE1Nk4uanMiLDEzMzY0XSxbImJ1aWxkL0NhbnZhc1Bvb2wtYkxxRFdiVXEuanMiLDc4NjJdLFsiYnVpbGQvQ2FudmFzUmVuZGVyZXItQ1Z0SG1pNlkuanMiLDE4ODI3XSxbImJ1aWxkL0ZpbHRlci1DZGdIWVUwei5qcyIsMTEzMV0sWyJidWlsZC9SZW5kZXJUYXJnZXRTeXN0ZW0tREZ2aHA1ZHQuanMiLDU0MjI0XSxbImJ1aWxkL1RleHRTdHlsZS1DSzlNSzd2Ty5qcyIsMjIxNTJdLFsiYnVpbGQvV2ViR0xSZW5kZXJlci1EamFaVlBqTS5qcyIsNzQxODldLFsiYnVpbGQvV2ViR1BVUmVuZGVyZXItRGt3d2tWX1MuanMiLDU2Nzc2XSxbImJ1aWxkL2Jyb3dzZXJBbGwtMVFRc2lBekcuanMiLDQ0NDU1XSxbImJ1aWxkL2dldFBvMlRleHR1cmVGcm9tU291cmNlLUJpSHcwNWJrLmpzIiw3MDBdLFsiYnVpbGQvZ2V0VGV4ZWxSYW5nZVJlY3RzLUQ2NEZmVGVULmpzIiwxMDU2Ml0sWyJidWlsZC9tYWluLUI1ZlBaSDFNLmpzIiwxOTkwNTIyXSxbImJ1aWxkL21haW4taE9jTzZwenUuY3NzIiwyNTQ1ODFdLFsiYnVpbGQvc291bF9saW5rZXItSkk3X1p6RncuanMiLDMzMjg0NzBdLFsiYnVpbGQvdGFsZW50cy1DM3FnZWEwMy5qcyIsOTYxNl0sWyJidWlsZC93ZWJ3b3JrZXJBbGwtQ0tPUE5OblYuanMiLDE1NTAyXSxbImluZGV4Lmh0bWwiLDUyNzk1XSxbInJlbGVhc2UuanNvbiIsODE2Nl0sWyJzYXZlLXRyYW5zZmVyLmpzIiwxNjE3N10sWyJzdGFuZGFsb25lLWFkdmFuY2VkLW91dGZpdHMuanMiLDU3OV0sWyJzdGFuZGFsb25lLWFkdmFuY2VkLXByb2dyZXNzaW9uLmpzIiw1NTVdLFsic3RhbmRhbG9uZS1hZHZhbmNlZC1za2lsbC1uYW1lcy5qcyIsMjg0Nl0sWyJzdGFuZGFsb25lLWFkdmFuY2VkLXNraWxscy5qcyIsNTU1NzddLFsic3RhbmRhbG9uZS1hd2FrZW5pbmcuanMiLDIwMDRdLFsic3RhbmRhbG9uZS1iYXR0bGUtY29udHJvbHMuanMiLDEzOTQxXSxbInN0YW5kYWxvbmUtYm9zcy1zdW1tb25zLmpzIiwxNjQwXSxbInN0YW5kYWxvbmUtY2hhdC1rZXlib2FyZC5qcyIsMjM1N10sWyJzdGFuZGFsb25lLWNvbnRlbnQuY3NzIiw4NTE1XSxbInN0YW5kYWxvbmUtY29udGVudC5qcyIsMTc5MjRdLFsic3RhbmRhbG9uZS1mYWxjb24uanMiLDY4MTBdLFsic3RhbmRhbG9uZS1nbGFzdC1oZWltLXN0b3J5LmpzIiwyMTU3MF0sWyJzdGFuZGFsb25lLWdsYXN0LWhlaW0uanMiLDMwNTY2XSxbInN0YW5kYWxvbmUtamV3ZWxlci5qcyIsNTg2NF0sWyJzdGFuZGFsb25lLWxhYnlyaW50aC5qcyIsMzEyOV0sWyJzdGFuZGFsb25lLW1pcnJvci1pbWFnZS5qcyIsODUwN10sWyJzdGFuZGFsb25lLW5ld3MuanMiLDQzNDhdLFsic3RhbmRhbG9uZS1vcmMtdmlsbGFnZS5qcyIsMjcwOV0sWyJzdGFuZGFsb25lLXBhcnR5LWNoYXQuanMiLDEwMTE1XSxbInN0YW5kYWxvbmUtcGFydHktY2xpZW50LmpzIiwxNDAxMl0sWyJzdGFuZGFsb25lLXBhcnR5LWNvbWJhdC5qcyIsMjgxM10sWyJzdGFuZGFsb25lLXBhcnR5LWNvbmZpZy5qc29uIiwxOF0sWyJzdGFuZGFsb25lLXBhcnR5LWhlYWxpbmcuanMiLDQyMTldLFsic3RhbmRhbG9uZS1wYXJ0eS1pbnZpdGUuanMiLDE3NzRdLFsic3RhbmRhbG9uZS1wYXJ0eS1sb290LWZlZWQuanMiLDE1MzRdLFsic3RhbmRhbG9uZS1wYXJ0eS1waWNrZXItdGFwcy5qcyIsMjIyOF0sWyJzdGFuZGFsb25lLXBhcnR5LXByb3RvY29sLmpzIiw5MDY0XSxbInN0YW5kYWxvbmUtcGFydHktdWkuanMiLDE4MjAzXSxbInN0YW5kYWxvbmUtcGFydHktd2luZG93LmpzIiwxMDE2NV0sWyJzdGFuZGFsb25lLXBhcnR5LmNzcyIsMzA2MzVdLFsic3RhbmRhbG9uZS1weXJhbWlkLXBsYXllci5qcyIsNDI5M10sWyJzdGFuZGFsb25lLXB5cmFtaWQtc3RhdHVzLmpzIiw2MzQwXSxbInN0YW5kYWxvbmUtcHlyYW1pZC5qcyIsMTEzOTVdLFsic3RhbmRhbG9uZS1zcGxhc2guY3NzIiw1MTI2XSxbInN0YW5kYWxvbmUtc3RhZ2Utc3RhdGUuanMiLDYwMjldLFsic3RhbmRhbG9uZS10b3dlci1ydW50aW1lLmpzIiw0MTQxXSxbInN0YW5kYWxvbmUtdG93ZXIuanMiLDEyMjk3XSxbInN0YW5kYWxvbmUtdG93bi1jYW1lcmEuanMiLDYxODhdLFsic3RhbmRhbG9uZS10b3duLWNhcHRhaW4uanMiLDM2NTRdLFsic3RhbmRhbG9uZS10b3duLWNoYXQtZmVlZC5qcyIsNjk1M10sWyJzdGFuZGFsb25lLXRvd24tY2hhdC1wcm90b2NvbC5qcyIsNTIzMV0sWyJzdGFuZGFsb25lLXRvd24tY2hhdC5qcyIsODM0N10sWyJzdGFuZGFsb25lLXRvd24tY29uZmlnLmpzb24iLDNdLFsic3RhbmRhbG9uZS10b3duLWluc3BlY3QtcHJvdG9jb2wuanMiLDUzMTFdLFsic3RhbmRhbG9uZS10b3duLWluc3BlY3QuanMiLDQ2ODJdLFsic3RhbmRhbG9uZS10b3duLW1vdGlvbi5qcyIsMzQ4NF0sWyJzdGFuZGFsb25lLXRvd24tbmV0d29yay5qcyIsMTQyMTVdLFsic3RhbmRhbG9uZS10b3duLXBhcnR5LXByb3RvY29sLmpzIiwxMjc3XSxbInN0YW5kYWxvbmUtdG93bi1wYXJ0eS5qcyIsOTUwMF0sWyJzdGFuZGFsb25lLXRvd24tcHJvdG9jb2wuanMiLDkyMDRdLFsic3RhbmRhbG9uZS10b3duLXF1aWNrLXBhcnR5LmpzIiwxMzE4Ml0sWyJzdGFuZGFsb25lLXRvd24tcm9vbXMtY2xpZW50LmpzIiw3NTc1XSxbInN0YW5kYWxvbmUtdG93bi1yb29tcy5jc3MiLDU4OTldLFsic3RhbmRhbG9uZS10b3duLXJvb21zLmpzIiwxNzIxOV0sWyJzdGFuZGFsb25lLXRvd24tc2VydmljZXMuanMiLDY3NzRdLFsic3RhbmRhbG9uZS10b3duLXdoaXNwZXIuanMiLDg0MjFdLFsic3RhbmRhbG9uZS10b3duLmNzcyIsNzQ3NV0sWyJzdGFuZGFsb25lLXRvd24uanMiLDIwMTcwXSxbInN0YW5kYWxvbmUtd2VhcG9uLWRyb3BzLmpzIiwxNjg1XSxbInZlbmRvci9zdXBhYmFzZS1jbGllbnQuanMiLDIyNzYyMl0sWyJjdXN0b20vcXVhbGl0eS1vZi1saWZlLWNvcmUubWpzIiw4MjA4XSxbImN1c3RvbS9xdWFsaXR5LW9mLWxpZmUubWpzIiwxMzYwM10sWyJjdXN0b20vcXVhbGl0eS1vZi1saWZlLmNzcyIsODc0M10sWyJjdXN0b20vZmxvYXRpbmctY2hhdC5tanMiLDI2NDRdLFsiY3VzdG9tL3Byb2dyZXNzaW9uLWNvcmUubWpzIiwxMjcxNF0sWyJjdXN0b20vcHJvZ3Jlc3Npb24ubWpzIiwzMTAxM10sWyJjdXN0b20vcHJvZ3Jlc3Npb24uY3NzIiw1MjI1XSxbImN1c3RvbS9zZXRzLW5nLWNvcmUubWpzIiwxMDg2OF0sWyJjdXN0b20vc2V0cy1uZy5tanMiLDgwMDJdLFsiY3VzdG9tL3N0YXRzLWJhbGFuY2UtY29yZS5tanMiLDE0OTk0XSxbImN1c3RvbS9zdGF0cy1iYWxhbmNlLm1qcyIsNDIwNl0sWyJjdXN0b20vY2xvdWQtY29uZmlnLm1qcyIsNDA5XSxbImN1c3RvbS9jbG91ZC1zeW5jLWNvcmUubWpzIiwxMjEzNl0sWyJjdXN0b20vY2xvdWQtc3luYy5tanMiLDI2NDM0XSxbImN1c3RvbS93YXJkcm9iZS5tanMiLDU3NzJdLFsiY3VzdG9tL3RyaWFsLXRvd2VyLm1qcyIsMzA5M10sWyJjdXN0b20vYWR2YW5jZWQtdHJpYWxzLm1qcyIsMjQ4Ml0sWyJjdXN0b20vZmVzdGl2YWwtbWFpbC1jb3JlLm1qcyIsMTAyODRdLFsiY3VzdG9tL2Zlc3RpdmFsLW1haWwubWpzIiwxMDg3OF0sWyJjdXN0b20vb25saW5lLWNvcmUubWpzIiwxOTA1MV0sWyJjdXN0b20vb25saW5lLXNvY2lhbC5tanMiLDQyODQwXSxbImN1c3RvbS9oZC1ncmFwaGljcy5tanMiLDE0NzUxXSxbImN1c3RvbS9zdGVwMC1maXhlcy5tanMiLDE1ODY0XSxbImN1c3RvbS9zZWVkLWNoYWxsZW5nZS1jb3JlLm1qcyIsMTM4NDVdLFsiY3VzdG9tL3NlZWQtY2hhbGxlbmdlLm1qcyIsMjgyMTJdLFsiY3VzdG9tL3RhYmxldC1yZXNwb25zaXZlLmNzcyIsMTQwNDhdLFsiZXh0ZW5zaW9ucy9nZWFyLmpzIiw3ODFdLFsic3RhbmRhbG9uZS1ib3NzLWZ1cnkuanMiLDQ2NTldLFsic3RhbmRhbG9uZS10aW1lLXN0b3AuanMiLDU1MDVdLFsic3RhbmRhbG9uZS1jYXJkLXRyaWdnZXJzLmpzIiw3NzBdLFsic3RhbmRhbG9uZS1nZWZmZW4tZHVuZ2Vvbi5qcyIsNjI5OF0sWyJzdGFuZGFsb25lLWNsb2NrLXRvd2VyLmpzIiw1MzM2XSxbInN0YW5kYWxvbmUtY2xvY2stdG93ZXItY2FyZHMuanMiLDcyMDVdLFsic3RhbmRhbG9uZS1zcGhpbnguanMiLDI5NzddLFsic3RhbmRhbG9uZS1iaW9sYWIuanMiLDI4OTJdLFsic3RhbmRhbG9uZS1hYnlzcy5qcyIsNTMwMV0sWyJjdXN0b20vd2ludGVyLWxhYi5tanMiLDgyMTJdLFsic3RhbmRhbG9uZS13aW50ZXIuanMiLDI0OTZdLFsiY3VzdG9tL2NhbXAtY29yZS5tanMiLDUyMDBdLFsiY3VzdG9tL2NhbXAubWpzIiw5NzQ3XSxbImN1c3RvbS9jYW1wLmNzcyIsMzMwNF0sWyJjdXN0b20vbWF5YS1jb3JlLm1qcyIsMTQ3N10sWyJjdXN0b20vbWF5YS5tanMiLDUxMzFdLFsiY3VzdG9tL21heWEuY3NzIiwxODgxXV0='));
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
