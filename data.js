/* ==========================================================
   Pengambil data karya dari backend (database).

   Cara kerja:
   1. Saat halaman dibuka, data diambil dari  <API_BASE>/api/public/karya
   2. Kalau backend lambat (> 1,8 detik), dipakai salinan terakhir di browser (localStorage).
   3. Pengunjung pertama (belum ada salinan) menunggu backend sampai 10 detik. Kalau tetap gagal,
      halaman tampil kosong dengan pemberitahuan. Tidak ada data tiruan yang bisa menyamarkan kegagalan.
   4. script.js menunggu window.KARYA_READY sebelum membangun halaman.

   Alamat backend diisi saat build dari variabel VITE_API_BASE (lihat vite.config.js).
   Saat `npm run dev` otomatis http://localhost:4000.
   ========================================================== */
(function () {
  var API_BASE = 'https://freakuensi-backend.vercel.app';
  var BATAS_TUNGGU_MS = 1800;             // lama menunggu backend sebelum memakai salinan lokal

  window.FREAKUENSI_API_BASE = API_BASE; // dipakai script.js untuk gambar, berkas EPUB, dan API pembaca/store
  var API_URL = API_BASE + '/api/public/karya';
  var CACHE_KEY = 'freakuensi:karya:v2';
  var KUNCI = ['profil', 'Narasi', 'buku', 'musik', 'project', 'partnership', 'kolaborasi'];


  function valid(d) {
    return d && typeof d === 'object' && d.profil && typeof d.profil === 'object' &&
      KUNCI.slice(1).every(function (k) { return Array.isArray(d[k]); });
  }
  function bacaCache() {
    try {
      var d = JSON.parse(localStorage.getItem(CACHE_KEY));
      return valid(d) ? d : null;
    } catch (e) { return null; }
  }
  function simpanCache(d) {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(d)); } catch (e) { /* penyimpanan penuh/dimatikan */ }
  }

  var cache = bacaCache();
  var cacheAwal = cache ? JSON.stringify(cache) : null;
  window.KARYA = cache || { profil: {}, Narasi: [], buku: [], musik: [], project: [], partnership: [], kolaborasi: [] };
  window.KARYA_SOURCE = cache ? 'cache' : 'kosong';

  function tampilkanGalat() {
    var b = document.createElement('div');
    b.setAttribute('role', 'alert');
    b.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:99;padding:10px 14px;background:#12191f;color:#fff;text-align:center;font:14px sans-serif';
    b.textContent = 'Data belum bisa dimuat. Coba muat ulang beberapa saat lagi.';
    document.body.insertBefore(b, document.body.firstChild);
  }

  var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
  var timeoutKeras = ctrl ? setTimeout(function () { ctrl.abort(); }, 10000) : null;

  var dariApi = fetch(API_URL, { headers: { Accept: 'application/json' }, signal: ctrl ? ctrl.signal : undefined })
    .then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    })
     .then(function (d) {
       if (!valid(d)) throw new Error('Format data dari backend tidak dikenali');
       simpanCache(d);
       // Cache lama dipakai untuk first paint; kalau data baru berbeda, muat ulang agar konten terbaru tampil.
       if (cacheAwal && JSON.stringify(d) !== cacheAwal) { window.location.reload(); }
       return d;
     })
    .then(function (d) { if (timeoutKeras) clearTimeout(timeoutKeras); return d; }, function (err) {
      if (timeoutKeras) clearTimeout(timeoutKeras);
      console.warn('[Freakuensi] Backend tidak terjangkau.', err && err.message);
      return null;
    });

  var sabar = new Promise(function (res) { setTimeout(function () { res(null); }, BATAS_TUNGGU_MS); });

  // Ada salinan: siapa cepat dialah yang dipakai (backend atau salinan). Tidak ada salinan: tunggu backend.
  window.KARYA_READY = (cache ? Promise.race([dariApi, sabar]) : dariApi).then(function (d) {
    if (d) { window.KARYA = d; window.KARYA_SOURCE = 'api'; } else if (!cache) tampilkanGalat();
  });
})();
