/* ==========================================================
   Statistik pengunjung (beranda) + denyut "sedang online".

   • Pengunjung dikenali lewat ID acak di browser (localStorage); server hanya menyimpan hash-nya.
   • Denyut dikirim saat halaman dibuka lalu tiap ±60 detik selama tab terlihat.
   • Browser dengan Do Not Track / Global Privacy Control TIDAK dihitung dan tidak mengirim denyut.
   • Angka di beranda berasal dari server apa adanya. Admin hanya bisa menyembunyikannya, bukan mengubahnya.
   ========================================================== */
(function () {
  'use strict';
  window.FreakuensiPages = window.FreakuensiPages || {};
  var KUNCI_VID = 'freakuensi:vid', KUNCI_AKUN = 'freakuensi:akun:token';
  var DENYUT_MS = 60000, SEGAR_MS = 30000;
  var timerDenyut = null, timerAngka = null, mulaiSudah = false;

  function base() { return (window.FREAKUENSI_API_BASE || '').replace(/\/+$/, ''); }
  function ls(k, v) {
    try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { /* diblokir */ }
    return null;
  }
  function tanpaLacak() { return navigator.doNotTrack === '1' || navigator.globalPrivacyControl === true; }
  function acak() {
    var b = new Uint8Array(16);
    (window.crypto || window.msCrypto).getRandomValues(b);
    return btoa(String.fromCharCode.apply(null, b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function vid() {
    var v = ls(KUNCI_VID);
    if (!v || !/^[A-Za-z0-9_-]{22,64}$/.test(v)) { v = acak(); ls(KUNCI_VID, v); }
    return v;
  }

  function denyut() {
    if (tanpaLacak() || document.visibilityState !== 'visible') return;
    var h = { 'Content-Type': 'application/json' }, t = ls(KUNCI_AKUN);
    if (t) h.Authorization = 'Bearer ' + t;
    fetch(base() + '/api/stats/ping', { method: 'POST', headers: h, body: JSON.stringify({ vid: vid() }), keepalive: true })
      .catch(function () { /* abaikan: statistik tidak boleh mengganggu situs */ });
  }

  function mulaiDenyut() {
    if (mulaiSudah) return;
    mulaiSudah = true;
    denyut();
    timerDenyut = setInterval(denyut, DENYUT_MS);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') denyut(); });
  }

  /* ---------- tampilan di beranda ---------- */
  function angka(n) { return Number(n).toLocaleString('id-ID'); }
  function tglSejak(iso) {
    var d = new Date(iso);
    return isNaN(d) ? '' : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  }
  function isi() {
    var wadah = document.getElementById('stat-wrap');
    if (!wadah) return;
    fetch(base() + '/api/stats', { headers: { Accept: 'application/json' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        var d = j && j.ok && j.data;
        if (!d || !d.tampil) { wadah.hidden = true; return; }
        wadah.querySelector('[data-stat="total"]').textContent = angka(d.pengunjung);
        wadah.querySelector('[data-stat="online"]').textContent = angka(d.online);
        var s = wadah.querySelector('[data-stat="sejak"]');
        if (s) s.textContent = d.sejak ? 'sejak ' + tglSejak(d.sejak) : '';
        wadah.hidden = false;
      })
      .catch(function () { wadah.hidden = true; });
  }
  function mount() {
    unmount();
    isi();
    timerAngka = setInterval(function () { if (document.visibilityState === 'visible') isi(); }, SEGAR_MS);
  }
  function unmount() { if (timerAngka) { clearInterval(timerAngka); timerAngka = null; } }

  window.FreakuensiStats = { vid: vid, denyut: denyut };
  window.FreakuensiPages.home = { mount: mount, unmount: unmount };
  mulaiDenyut();
  if (window.FreakuensiBooted && window.FreakuensiApp && window.FreakuensiApp.halaman() === 'home') mount();
})();
