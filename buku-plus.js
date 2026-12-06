/* ==========================================================
   Tambahan halaman Buku: progres membaca di katalog + "Lanjutkan membaca".
   Tidak mengubah katalog bawaan (script.js): hanya menghias kartu yang sudah dirender.
   Tanpa login: tampil ajakan masuk agar progres ikut ke semua perangkat.
   ========================================================== */
(function () {
  'use strict';
  window.FreakuensiPages = window.FreakuensiPages || {};
  var KUNCI_AKUN = 'freakuensi:akun:token';
  var S = null;

  function token() { try { return localStorage.getItem(KUNCI_AKUN); } catch (e) { return null; } }

  function hias() {
    if (!S) return;
    var App = window.FreakuensiApp, D = App.D.buku || [];
    [].forEach.call(document.querySelectorAll('#rak .bk[data-i]'), function (kartu) {
      var b = D[Number(kartu.dataset.i)];
      var p = b && S.peta[b.slug];
      var lama = kartu.querySelector('.bk-prog');
      if (!p) { if (lama) lama.remove(); return; }
      if (!lama) {
        lama = document.createElement('div');
        lama.className = 'bk-prog';
        var info = kartu.querySelector('.bk-info');
        if (info) info.appendChild(lama);
      }
      lama.innerHTML = '<progress max="100" value="' + Math.round(p.persen) + '" aria-label="Progres membaca"></progress><small>' + (p.selesai ? 'Tamat ✔' : Math.round(p.persen) + '% dibaca') + '</small>';
      var tmb = kartu.querySelector('.bk-baca');
      if (tmb) tmb.textContent = p.selesai ? 'Baca lagi' : 'Lanjutkan';
    });
  }

  function banner(teks, href, label) {
    var lama = document.getElementById('bk-lanjut'); if (lama) lama.remove();
    var tools = document.querySelector('.bk-tools'); if (!tools) return;
    var el = document.createElement('div');
    el.id = 'bk-lanjut'; el.className = 'card bk-lanjut still';
    el.innerHTML = '<p>' + teks + '</p><a class="btn small pink" href="' + href + '">' + label + '</a>';
    tools.parentNode.insertBefore(el, tools);
  }

  async function mount() {
    unmount();
    var App = window.FreakuensiApp, esc = App.esc;
    S = { peta: {}, obs: null };
    var saya = S, t = token();
    if (!t) {
      banner('Masuk dengan Google supaya progres bacamu tersimpan dan ikut ke perangkat lain.', 'akun.html', 'Masuk');
      return;
    }
    try {
      var res = await fetch(App.apiBase() + '/api/akun/progres', { headers: { Authorization: 'Bearer ' + t } });
      if (res.status === 401) { try { localStorage.removeItem(KUNCI_AKUN); } catch (e) { /* abaikan */ } return; }
      var j = await res.json();
      if (!saya || S !== saya || !j.ok) return;
      j.data.forEach(function (x) { saya.peta[x.slug] = x; });
      var terakhir = j.data.filter(function (x) { return !x.selesai; })[0];
      var buku = terakhir && (App.D.buku || []).filter(function (b) { return b.slug === terakhir.slug; })[0];
      if (buku) banner('Lanjutkan membaca <b>' + esc(buku.judul) + '</b> (' + Math.round(terakhir.persen) + '%)', 'baca.html?slug=' + encodeURIComponent(buku.slug), 'Lanjutkan');
      var rak = document.getElementById('rak');
      if (rak && typeof MutationObserver === 'function') {
        saya.obs = new MutationObserver(function () { hias(); });
        saya.obs.observe(rak, { childList: true });
      }
      hias();
    } catch (e) { /* progres opsional: katalog tetap normal */ }
  }
  function unmount() { if (S && S.obs) S.obs.disconnect(); S = null; }

  window.FreakuensiPages.buku = { mount: mount, unmount: unmount };
  if (window.FreakuensiBooted && window.FreakuensiApp && window.FreakuensiApp.halaman() === 'buku') mount();
})();
