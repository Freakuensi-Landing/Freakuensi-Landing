/* ==========================================================
   Pembaca buku (EPUB) — halaman baca.html?slug=<slug-buku>

   Alur:  GET /api/books/:slug  →  epub.js mengunduh fileUrl  →  render per halaman
          →  progres, penanda, anotasi dimuat dan dikirim lewat /api/reader/...

   • Pembaca anonim: identitas = token acak di localStorage (tanpa akun).
   • Progres dikirim 2 detik setelah pindah halaman berhenti (debounce), dan dikirim paksa
     saat tab disembunyikan/ditutup atau pembaca ditinggalkan.
   • book.locations di-cache (book.locations.save()) di localStorage supaya tidak dihitung ulang.
   • Skrip ini dimuat oleh router SPA di script.js, jadi pemutar Track tetap berjalan selama membaca.
   ========================================================== */
(function () {
  'use strict';

  // FreakuensiApp baru ada setelah script.js selesai memulai halaman, jadi diambil saat mount()
  var App, $, esc;
  function ambilApp() { App = window.FreakuensiApp; $ = App.$; esc = App.esc; }
  window.FreakuensiPages = window.FreakuensiPages || {};
  var KUNCI_TOKEN = 'freakuensi:pembaca';
  var KUNCI_SET = 'freakuensi:baca:tampilan';
  var JEDA_PROGRES = 2000;
  var WARNA = { kuning: '#ffd23f', hijau: '#5fd39a', biru: '#5cc5e8', pink: '#ee5a9c' };
  var MIN_SPREAD_WIDTH = 740;
  // Warna tema dipaksa (!important) supaya menang atas CSS bawaan buku yang mewarnai teks sendiri
  var TEKS = 'p, div, span, li, blockquote, h1, h2, h3, h4, h5, h6, td, th, em, strong, i, b';
  function tema(latar, teks, tautan) {
    var r = {
      body: {
        background: latar + ' !important',
        color: teks + ' !important',
        '-webkit-font-smoothing': 'antialiased',
        'text-rendering': 'optimizeLegibility'
      },
      'a, a *': { color: tautan + ' !important' },
      'img, svg, figure': { 'max-width': '100% !important', height: 'auto !important' }
    };
    r[TEKS] = { color: teks + ' !important' };
    return r;
  }
  var TEMA = {
    terang: tema('#fdfaf2', '#1b2228', '#a3154f'),
    sepia: tema('#f6ebd3', '#3b2f1e', '#8a3b12'),
    gelap: tema('#1e262d', '#e4dfd2', '#ffc83d')
  };

  // Pilihan huruf: 'buku' = ikuti gaya bawaan EPUB. Yang lain memaksa keluarga huruf untuk kenyamanan membaca.
  var HURUF = {
    buku: '',
    serif: 'Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", "Times New Roman", serif',
    sans: 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif'
  };

  var S = null; // keadaan pembaca yang sedang aktif (null = belum/tidak dipasang)

  /* ---------- penyimpanan lokal ---------- */
  function ls(k, v) {
    try {
      if (v === undefined) return localStorage.getItem(k);
      if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v);
    } catch (e) { /* penyimpanan dimatikan/penuh */ }
    return null;
  }
  function tampilanTersimpan() {
    var d = { font: 110, tema: 'terang', mode: 'paginated', tata: 'auto', huruf: 'buku', jarak: 0 };
    try { Object.assign(d, JSON.parse(ls(KUNCI_SET) || '{}')); } catch (e) { /* pakai bawaan */ }
    d.font = Math.min(220, Math.max(70, Number(d.font) || 110));
    if (!TEMA[d.tema]) d.tema = 'terang';
    if (d.mode !== 'scrolled-doc') d.mode = 'paginated';
    if (d.tata !== 'satu') d.tata = 'auto';
    if (!HURUF[d.huruf]) d.huruf = 'buku';
    if ([0, 1.5, 1.8, 2.1].indexOf(Number(d.jarak)) < 0) d.jarak = 0;
    d.jarak = Number(d.jarak);
    return d;
  }

  /* ---------- klien API (format seragam { ok, data } / { ok:false, error }) ---------- */
  async function api(metode, path, opsi) {
    opsi = opsi || {};
    var headers = {};
    if (opsi.auth) headers.Authorization = 'Bearer ' + (await pastikanToken());
    if (opsi.body) headers['Content-Type'] = 'application/json';
    var res = await fetch(App.apiBase() + path, {
      method: metode, headers: headers, keepalive: !!opsi.keepalive,
      body: opsi.body ? JSON.stringify(opsi.body) : undefined
    });
    var j = await res.json().catch(function () { return null; });
    if (res.ok && j && j.ok) return j.data;
    var err = new Error((j && j.error && j.error.message) || 'Permintaan gagal (' + res.status + ')');
    err.status = res.status;
    err.code = j && j.error && j.error.code;
    if (opsi.auth && res.status === 401 && err.code === 'TOKEN_PEMBACA' && !opsi.ulang) {
      ls(KUNCI_TOKEN, null); // token tidak dikenal server: buat yang baru lalu coba sekali lagi
      return api(metode, path, Object.assign({}, opsi, { ulang: true }));
    }
    throw err;
  }
  var janjiToken = null;
  async function pastikanToken() {
    var t = ls(KUNCI_TOKEN);
    if (t) return t;
    if (!janjiToken) {
      janjiToken = api('POST', '/api/reader/session').then(function (d) { ls(KUNCI_TOKEN, d.token); return d.token; })
        .finally(function () { janjiToken = null; });
    }
    return janjiToken;
  }

  /* ---------- pembantu UI ---------- */
  function status(teks, galat) {
    var el = $('#baca-status');
    if (!el) return;
    el.textContent = teks || '';
    el.hidden = !teks;
    el.classList.toggle('galat', !!galat);
  }
  function simpanInfo(teks) { var el = $('#b-simpan'); if (el) el.textContent = teks || ''; }
  function bukaDialog(d) { if (!d.open) d.showModal(); }

  /* ---------- mount / unmount ---------- */
async function mount() {
    ambilApp();
    unmount();
    var slug = new URLSearchParams(location.search).get('slug');
    S = {
      slug: slug, book: null, rendition: null, meta: null, cfi: null, persen: 0, ada: false,
      penanda: [], anotasi: [], sorotan: {}, timer: null, kotor: false, tampilan: tampilanTersimpan(),
      pendengar: [], diPasang: true, kunciLokasi: null, selTerakhir: null,
      diAwal: false, diAkhir: false, tertutup: false, sampulUrl: ''
    };
    var saya = S;
    if (!slug || !/^[a-z0-9-]{1,80}$/.test(slug)) return status('Buku tidak ditentukan. Pilih buku dari katalog.', true);

    document.body.classList.add('baca-penuh'); // header/footer situs disembunyikan; pembaca memenuhi layar
    if (window.FreakuensiPlayer) window.FreakuensiPlayer.mini(true, true); // pemutar Track mengecil selama membaca
    terapkanTemaDom();
    pasangKontrol();

    try {
      var meta = await api('GET', '/api/books/' + encodeURIComponent(slug));
      if (!saya.diPasang) return;
      S.meta = meta;
      $('#baca-judul').textContent = meta.judul;
      $('#baca-penulis').textContent = meta.penulis ? 'oleh ' + meta.penulis : '';
      var halJudul = $('#b-hal-judul');
      if (halJudul) halJudul.textContent = meta.judul;
      $('#baca-kembali').href = 'buku.html?b=' + encodeURIComponent(meta.slug);
      document.title = meta.judul + ' — Baca — Freakuensi';
      siapkanSampul(meta);
      if (!meta.bisaDibaca || !meta.fileUrl) return status('Buku ini belum tersedia untuk dibaca di sini.', true);
      if (typeof window.ePub !== 'function') return status('Pembaca buku (epub.js) tidak termuat. Muat ulang halaman.', true);

      // progres, penanda, anotasi (kalau gagal, tetap bisa membaca)
      var state = { progres: null, penanda: [], anotasi: [] };
      var janjiState = api('GET', '/api/reader/books/' + encodeURIComponent(slug) + '/state', { auth: true })
        .then(function (d) { state = d; }).catch(function () { simpanInfo('Progres tidak bisa dimuat'); });

      status('Mengunduh buku…');
      var book = window.ePub(meta.fileUrl, { openAs: 'epub' });
      S.book = book;
      var spreadOpsi = (S.tampilan.mode === 'paginated' && S.tampilan.tata !== 'satu') ? 'auto' : 'none';
      var rendition = book.renderTo('viewer', {
        width: '100%',
        height: '100%',
        flow: S.tampilan.mode,
        spread: spreadOpsi,
        minSpreadWidth: MIN_SPREAD_WIDTH,
        allowScriptedContent: false
      });
      S.rendition = rendition;
      Object.keys(TEMA).forEach(function (n) { rendition.themes.register(n, TEMA[n]); });
      rendition.themes.select(S.tampilan.tema);
      rendition.themes.fontSize(S.tampilan.font + '%');
      aturTipografi();

      await janjiState;
      if (!saya.diPasang) return;
      S.penanda = state.penanda || [];
      S.anotasi = state.anotasi || [];
      if (state.progres) { S.persen = state.progres.persen; S.cfi = state.progres.cfi; perbaruiPosisi(); }

      rendition.hooks.content.register(function (contents) { pasangDiDalamIframe(contents); });
      rendition.on('layout', perbaruiSpread);
      rendition.on('relocated', saatPindah);
      rendition.on('selected', saatTeksDipilih);
      rendition.on('keyup', saatTombol);
      S.anotasi.forEach(tambahSorotan);
      try { await rendition.display(S.cfi || undefined); }
      catch (e) { console.warn('[baca] display CFI gagal, coba tanpa CFI:', e); await rendition.display(); }
      if (!saya.diPasang) return;
      if (rendition._layout) perbaruiSpread(rendition._layout);
      status('');
      muatSampulEpub(book);
      segarkanPanel();
      muatDaftarIsi();
      hitungLokasi();
    } catch (err) {
      if (!saya.diPasang) return;
      console.warn('[baca]', err);
      status(err && err.status === 404 ? 'Buku tidak ditemukan.' : 'Buku gagal dibuka. Periksa koneksi, lalu muat ulang halaman.', true);
    }
  }

  function unmount() {
    if (!S) return;
    document.body.classList.remove('baca-penuh');
    var kertas = $('#baca-kertas'), sw = $('#baca-sampul-wrap');
    if (kertas) delete kertas.dataset.tertutup;
    if (sw) sw.hidden = true;
    if (layarPenuhAktif()) keluarLayarPenuh();
    if (window.FreakuensiPlayer) window.FreakuensiPlayer.pulihMini();
    kirimProgres(true);
    S.diPasang = false;
    clearTimeout(S.timer);
    S.pendengar.forEach(function (p) { p[0].removeEventListener(p[1], p[2], p[3]); });
    try { if (S.rendition) S.rendition.destroy(); } catch (e) { /* abaikan */ }
    try { if (S.book) S.book.destroy(); } catch (e) { /* abaikan */ }
    S = null;
  }

  function dengar(target, ev, fn, opsi) { target.addEventListener(ev, fn, opsi); S.pendengar.push([target, ev, fn, opsi]); }

  /* ---------- lokasi & posisi ---------- */
  function hitungLokasi() {
    var saya = S, book = S.book;
    saya.kunciLokasi = 'freakuensi:loc:' + saya.meta.id + ':' + saya.meta.versi; // berubah kalau berkas EPUB diganti
    var simpanan = ls(saya.kunciLokasi);
    book.ready.then(function () {
      if (simpanan) { book.locations.load(simpanan); return null; }
      return book.locations.generate(1024).then(function () { ls(saya.kunciLokasi, book.locations.save()); });
    }).then(function () {
      if (!saya.diPasang) return;
      saya.ada = book.locations.length() > 0;
      $('#b-slider').disabled = !saya.ada;
      if (saya.cfi) saya.persen = persenDari(saya.cfi, saya.persen);
      perbaruiPosisi();
    }).catch(function (e) { console.warn('[baca] locations', e); });
  }
  function persenDari(cfi, cadangan) {
    try { if (S.ada) { var p = S.book.locations.percentageFromCfi(cfi); if (typeof p === 'number' && !isNaN(p)) return Math.round(p * 1000) / 10; } } catch (e) { /* pakai cadangan */ }
    return cadangan;
  }
  function perbaruiPosisi() {
    var pct = Math.min(100, Math.max(0, Math.round(S.persen)));
    $('#b-persen').textContent = pct + '%';
    var slider = $('#b-slider');
    slider.value = String(Math.round(S.persen * 10));
    slider.style.setProperty('--p', pct + '%');

    var bagian = [];
    var folio = '';
    if (S.ada && S.cfi) {
      try {
        var total = S.book.locations.length();
        var no = S.book.locations.locationFromCfi(S.cfi);
        if (typeof no === 'number' && no >= 0) {
          bagian.push('hal. ' + (no + 1) + ' / ' + total);
          folio = (no + 1) + ' / ' + total;
        }
      } catch (e) { /* abaikan */ }
    } else if (S.halTampil && S.halTampil.page && S.halTampil.total) {
      folio = S.halTampil.page + ' / ' + S.halTampil.total;
    }

    // perkiraan sisa waktu baca (±200 kata/menit, dari jumlah kata buku)
    var m = S.meta && S.meta.estimasiMenitBaca;
    if (m) {
      var sisa = Math.max(0, Math.round(m * (1 - S.persen / 100)));
      bagian.push(S.persen >= 99 ? 'tamat' : '±' + (sisa >= 60 ? Math.floor(sisa / 60) + ' jam ' + (sisa % 60) + ' mnt' : Math.max(1, sisa) + ' mnt') + ' lagi');
    }
    $('#b-halaman').textContent = bagian.join(' · ');

    var halNo = $('#b-hal-no');
    if (halNo) halNo.textContent = folio || (pct + '%');
    perbaruiHeaderBuku();
    segarkanTombolPenanda();
  }

  function perbaruiHeaderBuku() {
    if (!S) return;
    var bab = judulBab();
    var elBab = $('#b-hal-bab');
    if (elBab) elBab.textContent = bab || (S.meta ? S.meta.judul : '');
    tandaiBabAktif();
  }

  function saatPindah(lokasi) {
    if (!S) return;
    S.cfi = lokasi.start.cfi;
    S.cfiAkhir = lokasi.end && lokasi.end.cfi;
    S.href = lokasi.start.href;
    S.halTampil = lokasi.start.displayed || null;
    S.diAwal = !!lokasi.atStart;
    S.diAkhir = !!lokasi.atEnd;
    S.persen = persenDari(S.cfi, lokasi.start.percentage ? Math.round(lokasi.start.percentage * 1000) / 10 : S.persen);
    segarkanNav();
    perbaruiPosisi();
    antreProgres();
  }

  /* ---------- progres: dikirim setiap pindah halaman, ditunda 2 detik (debounce) ---------- */
  function antreProgres() {
    S.kotor = true;
    simpanInfo('');
    clearTimeout(S.timer);
    S.timer = setTimeout(function () { kirimProgres(false); }, JEDA_PROGRES);
  }
  function kirimProgres(paksa) {
    if (!S || !S.kotor || !S.cfi || !S.meta) return;
    clearTimeout(S.timer);
    S.kotor = false;
    var saya = S;
    api('PUT', '/api/reader/books/' + encodeURIComponent(S.meta.slug) + '/progress', {
      auth: true, keepalive: !!paksa, body: { cfi: S.cfi, persen: Math.min(100, Math.max(0, S.persen)) }
    }).then(function () { if (saya === S) simpanInfo('Tersimpan'); })
      .catch(function () { if (saya === S) { saya.kotor = true; simpanInfo('Belum tersimpan, akan dicoba lagi'); } });
  }

  /* ---------- sampul & buka/tutup buku ---------- */
  function cariDataKatalog(slug) {
    var daftar = (App && App.D && App.D.buku) || [];
    for (var i = 0; i < daftar.length; i++) {
      if (daftar[i] && daftar[i].slug === slug) return daftar[i];
    }
    return null;
  }
  function urlSampulAman(u) {
    if (typeof u !== 'string' || !u) return '';
    if (/^(https?:\/\/|blob:|data:image\/)/i.test(u)) return u;
    if (u.charAt(0) === '/') return App.apiBase() + u;
    return '';
  }
  function renderSampulDoodle(meta, kat) {
    var warna = (meta && meta.warna) || (kat && kat.warna) || 'teal';
    var kategori = (meta && meta.kategori) || (kat && kat.kategori) || '';
    var penulis = (meta && meta.penulis) || (kat && kat.penulis) || '';
    return '<span class="baca-sampul-doodle" data-w="' + esc(warna) + '">' +
      (kategori ? '<span class="baca-sampul-kat">' + esc(kategori) + '</span>' : '<span class="baca-sampul-kat">Freakuensi</span>') +
      '<strong class="baca-sampul-judul">' + esc((meta && meta.judul) || '') + '</strong>' +
      '<span class="baca-sampul-garis" aria-hidden="true"></span>' +
      '<small class="baca-sampul-penulis">' + esc(penulis) + '</small>' +
    '</span>';
  }
  function aturRasioSampul(img) {
    var btn = $('#baca-sampul');
    if (!btn) return;
    if (img && img.naturalWidth && img.naturalHeight) {
      var r = img.naturalWidth / img.naturalHeight;
      if (r >= 0.45 && r <= 1.5) btn.style.setProperty('--rasio-sampul', String(r));
    } else {
      btn.style.removeProperty('--rasio-sampul');
    }
  }
  function gambarSampul(url) {
    if (!S) return;
    var wadah = $('#baca-sampul-depan');
    if (!wadah) return;
    var kat = cariDataKatalog(S.slug);
    var amanUrl = urlSampulAman(url);
    if (amanUrl) {
      S.sampulUrl = amanUrl;
      wadah.innerHTML = '<img src="' + esc(amanUrl) + '" alt="Sampul ' + esc((S.meta && S.meta.judul) || 'buku') + '" referrerpolicy="no-referrer">';
      var img = wadah.querySelector('img');
      if (img) {
        if (img.complete && img.naturalWidth) aturRasioSampul(img);
        else img.addEventListener('load', function () { if (S) aturRasioSampul(img); }, { once: true });
        img.addEventListener('error', function () {
          if (!S) return;
          S.sampulUrl = '';
          aturRasioSampul(null);
          wadah.innerHTML = renderSampulDoodle(S.meta, kat);
        }, { once: true });
      }
    } else {
      aturRasioSampul(null);
      wadah.innerHTML = renderSampulDoodle(S.meta, kat);
    }
  }
  function siapkanSampul(meta) {
    var kat = cariDataKatalog(S.slug);
    var awal = (meta && (meta.sampul || meta.coverUrl || meta.cover)) || (kat && kat.sampul) || '';
    gambarSampul(awal);
  }
  function muatSampulEpub(book) {
    if (!S || S.sampulUrl || !book || typeof book.coverUrl !== 'function') return;
    var saya = S;
    book.coverUrl().then(function (u) {
      if (!saya.diPasang || S !== saya || saya.sampulUrl || !u) return;
      gambarSampul(u);
    }).catch(function () { /* tetap pakai sampul bawaan */ });
  }
  function tutupBuku() {
    if (!S || S.tertutup) return;
    sembunyikanPopup();
    S.tertutup = true;
    var kertas = $('#baca-kertas'), sw = $('#baca-sampul-wrap'), btnSampul = $('#baca-sampul');
    if (kertas) kertas.dataset.tertutup = 'true';
    if (sw) sw.hidden = false;
    segarkanNav();
    segarkanTombolPenanda();
    if (btnSampul) btnSampul.focus();
  }
  function bukaBuku() {
    if (!S || !S.tertutup) return;
    var fokusSampul = document.activeElement === $('#baca-sampul');
    S.tertutup = false;
    var kertas = $('#baca-kertas'), sw = $('#baca-sampul-wrap'), viewer = $('#viewer');
    if (kertas) delete kertas.dataset.tertutup;
    if (sw) sw.hidden = true;
    segarkanNav();
    segarkanTombolPenanda();
    animasiBalik('maju');
    if (fokusSampul && viewer) { try { viewer.focus({ preventScroll: true }); } catch (e) { /* abaikan */ } }
  }

  /* ---------- navigasi ---------- */
  function segarkanNav() {
    if (!S) return;
    var gulir = S.tampilan.mode === 'scrolled-doc';
    var prev = $('#b-prev'), next = $('#b-next');
    if (prev) {
      prev.disabled = !!S.tertutup;
      prev.classList.toggle('ujung', !!S.tertutup);
      if (S.tertutup) {
        prev.setAttribute('aria-label', 'Sampul depan buku');
        prev.title = 'Sampul depan buku';
      } else if (S.diAwal) {
        prev.setAttribute('aria-label', 'Tutup buku dan lihat sampul');
        prev.title = 'Tutup buku dan lihat sampul (←)';
      } else {
        prev.setAttribute('aria-label', gulir ? 'Bab sebelumnya' : 'Halaman sebelumnya');
        prev.title = gulir ? 'Bab sebelumnya' : 'Halaman sebelumnya (←)';
      }
    }
    if (next) {
      var kunciKanan = !S.tertutup && !!S.diAkhir;
      next.disabled = kunciKanan;
      next.classList.toggle('ujung', kunciKanan);
      if (S.tertutup) {
        next.setAttribute('aria-label', 'Buka buku');
        next.title = 'Buka buku (→)';
      } else if (kunciKanan) {
        next.setAttribute('aria-label', 'Sudah di halaman terakhir');
        next.title = 'Sudah di halaman terakhir';
      } else {
        next.setAttribute('aria-label', gulir ? 'Bab berikutnya' : 'Halaman berikutnya');
        next.title = gulir ? 'Bab berikutnya' : 'Halaman berikutnya (→)';
      }
    }
  }
  function animasiBalik(arah) {
    if (!S || S.tampilan.mode !== 'paginated') return;
    var el = $('#b-balik');
    if (!el) return;
    el.classList.remove('maju', 'mundur');
    void el.offsetWidth;
    el.classList.add(arah);
  }
  function sebelum() {
    if (!S || !S.rendition || !S.rendition.manager) return;
    if (S.tertutup) return;
    if (S.diAwal) return tutupBuku();
    animasiBalik('mundur');
    S.rendition.prev();
  }
  function sesudah() {
    if (!S || !S.rendition || !S.rendition.manager) return;
    if (S.tertutup) return bukaBuku();
    if (S.diAkhir) return;
    animasiBalik('maju');
    S.rendition.next();
  }
  function saatTombol(e) {
    var k = e.key || e.keyCode;
    if (k === 'ArrowRight' || k === 'PageDown' || k === 39 || k === 34) sesudah();
    else if (k === 'ArrowLeft' || k === 'PageUp' || k === 37 || k === 33) sebelum();
    else if (S && S.tertutup && e.target === document.body && (k === 'Enter' || k === ' ' || k === 13 || k === 32)) { e.preventDefault(); bukaBuku(); }
    else if ((k === 'f' || k === 'F') && bisaLayarPenuh()) { if (layarPenuhAktif()) keluarLayarPenuh(); else masukLayarPenuh(); }
  }
  function pasangDiDalamIframe(contents) {
    // geser jari kiri/kanan untuk pindah halaman (mode per halaman)
    var x0 = null, y0 = null;
    contents.document.addEventListener('touchstart', function (e) { x0 = e.changedTouches[0].screenX; y0 = e.changedTouches[0].screenY; }, { passive: true });
    contents.document.addEventListener('touchend', function (e) {
      if (x0 === null || !S || S.tampilan.mode !== 'paginated') return;
      var dx = e.changedTouches[0].screenX - x0, dy = e.changedTouches[0].screenY - y0;
      x0 = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) { if (dx < 0) sesudah(); else sebelum(); }
    }, { passive: true });
    // klik pada area kosong menutup popup pilihan
    contents.document.addEventListener('mousedown', function () { sembunyikanPopup(); });
  }

  function pasangKontrol() {
    dengar($('#b-prev'), 'click', sebelum);
    dengar($('#b-next'), 'click', sesudah);
    dengar(window, 'keydown', function (e) {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target.tagName || '')) || e.target.isContentEditable) return;
      if (document.querySelector('dialog[open]')) return;
      saatTombol(e);
    });
    dengar(document, 'visibilitychange', function () { if (document.visibilityState === 'hidden') kirimProgres(true); });
    dengar(window, 'pagehide', function () { kirimProgres(true); });

    var slider = $('#b-slider');
    dengar(slider, 'input', function () {
      var pct = Math.round(slider.value / 10);
      $('#b-persen').textContent = pct + '%';
      slider.style.setProperty('--p', pct + '%');
    });
    dengar(slider, 'change', function () {
      if (!S || !S.ada) return;
      if (S.tertutup) bukaBuku();
      var cfi = S.book.locations.cfiFromPercentage(slider.value / 1000);
      if (cfi) S.rendition.display(cfi);
    });
    var balik = $('#b-balik');
    if (balik) dengar(balik, 'animationend', function () { balik.classList.remove('maju', 'mundur'); });
    var pita = $('#b-pita');
    if (pita) dengar(pita, 'click', alihkanPenanda);
    var sampulBtn = $('#baca-sampul');
    if (sampulBtn) dengar(sampulBtn, 'click', bukaBuku);
    var sampulWrap = $('#baca-sampul-wrap');
    if (sampulWrap) {
      var sx0 = null, sy0 = null;
      dengar(sampulWrap, 'touchstart', function (e) { sx0 = e.changedTouches[0].screenX; sy0 = e.changedTouches[0].screenY; }, { passive: true });
      dengar(sampulWrap, 'touchend', function (e) {
        if (sx0 === null || !S || !S.tertutup) return;
        var dx = e.changedTouches[0].screenX - sx0, dy = e.changedTouches[0].screenY - sy0;
        sx0 = null;
        if (dx < -45 && Math.abs(dx) > Math.abs(dy) * 1.4) bukaBuku();
      }, { passive: true });
    }

    // panel samping: tombol di bilah atas membuka/menutup; tab di dalam panel hanya berpindah isi
    function pilihTab(tab) {
      var panel = $('#baca-panel');
      panel.dataset.tab = tab;
      ['toc', 'penanda', 'catatan'].forEach(function (t) {
        $('#tab-' + t).hidden = t !== tab;
        var tb = panel.querySelector('[data-tab="' + t + '"]'); if (tb) tb.setAttribute('aria-selected', String(t === tab));
      });
    }
    function bukaPanel(tab) {
      var panel = $('#baca-panel');
      if (!panel.hidden && panel.dataset.tab === tab) panel.hidden = true;
      else { panel.hidden = false; pilihTab(tab); }
      segarkanAria();
    }
    dengar($('#b-toc'), 'click', function () { bukaPanel('toc'); });
    dengar($('#b-catatan'), 'click', function () { bukaPanel('catatan'); });
    dengar($('#baca-panel'), 'click', function (e) {
      var tb = e.target.closest('[data-tab]'); if (tb) { pilihTab(tb.dataset.tab); segarkanAria(); }
      if (e.target.closest('#b-panel-tutup')) tutupPanel();
    });
    dengar($('#b-tanda'), 'click', alihkanPenanda);

    // layar penuh (maximize / minimize)
    pasangLayarPenuh();
    dengar($('#b-tirai'), 'click', tutupPanel);
    dengar(window, 'resize', sesuaikanUkuran);
    dengar(window, 'orientationchange', function () { setTimeout(sesuaikanUkuran, 250); });

    // tampilan
    var dlgSet = $('#b-set');
    dengar($('#b-tampil'), 'click', function () { segarkanTampilan(); bukaDialog(dlgSet); });
    dengar(dlgSet, 'click', function (e) {
      if (e.target === dlgSet || e.target.closest('[data-tutup]')) return dlgSet.close();
      var f = e.target.closest('[data-font]'), t = e.target.closest('[data-tema]'), m = e.target.closest('[data-mode]');
      var tt = e.target.closest('[data-tata]');
      if (f) ubahTampilan({ font: Math.min(220, Math.max(70, S.tampilan.font + Number(f.dataset.font))) });
      if (t) ubahTampilan({ tema: t.dataset.tema });
      if (m) ubahTampilan({ mode: m.dataset.mode });
      if (tt) ubahTampilan({ tata: tt.dataset.tata });
      var hf = e.target.closest('[data-huruf]'), jr = e.target.closest('[data-jarak]');
      if (hf) ubahTampilan({ huruf: hf.dataset.huruf });
      if (jr) ubahTampilan({ jarak: Number(jr.dataset.jarak) });
    });

    // popup pilihan teks & dialog catatan
    dengar($('#b-popup'), 'click', saatPopup);
    var dlgNote = $('#b-note');
    dengar(dlgNote, 'click', function (e) {
      if (e.target === dlgNote || e.target.closest('[data-tutup]')) dlgNote.close();
      var w = e.target.closest('.wr'); if (w) { dlgNote.dataset.warna = w.dataset.warna; tandaiWarna(); }
    });
    dengar($('#b-note-simpan'), 'click', simpanCatatan);
    dengar($('#b-note-hapus'), 'click', hapusAnotasi);
  }

  /* ---------- panel (laci) ---------- */
  function segarkanAria() {
    var panel = $('#baca-panel'), tab = panel.dataset.tab;
    $('#b-toc').setAttribute('aria-expanded', String(!panel.hidden && tab === 'toc'));
    $('#b-catatan').setAttribute('aria-expanded', String(!panel.hidden && tab === 'catatan'));
    var tr = $('#b-tirai'); if (tr) tr.hidden = panel.hidden;
  }
  function tutupPanel() { var p = $('#baca-panel'); if (p) { p.hidden = true; segarkanAria(); } }

  /* ---------- layar penuh & ukuran ---------- */
  var elDok = document.documentElement;
  function bisaLayarPenuh() { return !!(elDok.requestFullscreen || elDok.webkitRequestFullscreen); }
  function layarPenuhAktif() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function masukLayarPenuh() {
    try { var r = (elDok.requestFullscreen || elDok.webkitRequestFullscreen).call(elDok); if (r && r.catch) r.catch(function () {}); } catch (e) { /* tidak didukung/diblokir */ }
  }
  function keluarLayarPenuh() {
    try { var r = (document.exitFullscreen || document.webkitExitFullscreen).call(document); if (r && r.catch) r.catch(function () {}); } catch (e) { /* abaikan */ }
  }
  function sesuaikanUkuran() {
    clearTimeout(sesuaikanUkuran.t);
    sesuaikanUkuran.t = setTimeout(function () {
      if (S && S.rendition) {
        try { S.rendition.resize(); } catch (e) { /* abaikan */ }
        if (S.rendition._layout) perbaruiSpread(S.rendition._layout);
      }
    }, 120);
  }
  function segarkanTombolLayar() {
    var b = $('#b-layar'); if (!b) return;
    var aktif = layarPenuhAktif();
    b.setAttribute('aria-pressed', String(aktif));
    b.setAttribute('aria-label', aktif ? 'Perkecil (keluar dari layar penuh)' : 'Layar penuh');
    var l = b.querySelector('.lbl'); if (l) l.textContent = aktif ? 'Perkecil' : 'Layar penuh';
  }
  function pasangLayarPenuh() {
    var b = $('#b-layar');
    if (!bisaLayarPenuh()) { if (b) b.hidden = true; return; } // mis. iPhone: tata letak tetap memenuhi layar
    dengar(b, 'click', function () { if (layarPenuhAktif()) keluarLayarPenuh(); else masukLayarPenuh(); });
    var saatUbah = function () { segarkanTombolLayar(); sesuaikanUkuran(); };
    dengar(document, 'fullscreenchange', saatUbah);
    dengar(document, 'webkitfullscreenchange', saatUbah);
    segarkanTombolLayar();
  }

  /* ---------- tampilan ---------- */
  function terapkanTemaDom() {
    if (!S) return;
    var wrap = $('#baca-wrap'), kertas = $('#baca-kertas'), buku = $('#baca-buku');
    if (wrap) wrap.dataset.tema = S.tampilan.tema;
    if (kertas) {
      kertas.dataset.tema = S.tampilan.tema;
      kertas.dataset.mode = S.tampilan.mode;
    }
    if (buku) {
      buku.dataset.tata = S.tampilan.mode === 'scrolled-doc' ? 'satu' : S.tampilan.tata;
      if (S.tampilan.mode === 'scrolled-doc' || S.tampilan.tata === 'satu') buku.dataset.spread = '1';
    }
    segarkanNav();
  }
  function perbaruiSpread(l) {
    var buku = $('#baca-buku');
    if (!buku || !S) return;
    var dua = S.tampilan.mode === 'paginated' && S.tampilan.tata !== 'satu' && l && l.divisor === 2;
    buku.dataset.spread = dua ? '2' : '1';
  }
  function segarkanTampilan() {
    $('#b-font-nilai').textContent = S.tampilan.font + '%';
    [].forEach.call($('#b-set').querySelectorAll('[data-tema]'), function (b) { b.setAttribute('aria-pressed', String(b.dataset.tema === S.tampilan.tema)); });
    [].forEach.call($('#b-set').querySelectorAll('[data-mode]'), function (b) { b.setAttribute('aria-pressed', String(b.dataset.mode === S.tampilan.mode)); });
    [].forEach.call($('#b-set').querySelectorAll('[data-tata]'), function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.tata === S.tampilan.tata));
      b.disabled = S.tampilan.mode === 'scrolled-doc';
    });
    [].forEach.call($('#b-set').querySelectorAll('[data-huruf]'), function (b) { b.setAttribute('aria-pressed', String(b.dataset.huruf === S.tampilan.huruf)); });
    [].forEach.call($('#b-set').querySelectorAll('[data-jarak]'), function (b) { b.setAttribute('aria-pressed', String(Number(b.dataset.jarak) === S.tampilan.jarak)); });
  }
  function aturTipografi() {
    try {
      S.rendition.themes.override('font-family', HURUF[S.tampilan.huruf] || '', true);
      S.rendition.themes.override('line-height', S.tampilan.jarak ? String(S.tampilan.jarak) : '', true);
    } catch (e) { console.warn('[baca] tipografi', e); }
  }
  function ubahTampilan(o) {
    var lama = S.tampilan;
    S.tampilan = Object.assign({}, lama, o);
    ls(KUNCI_SET, JSON.stringify(S.tampilan));
    terapkanTemaDom();
    if (o.tema) S.rendition.themes.select(o.tema);
    if (o.font) S.rendition.themes.fontSize(S.tampilan.font + '%');
    if (o.huruf !== undefined || o.jarak !== undefined) aturTipografi();
    var ubahMode = o.mode && o.mode !== lama.mode;
    var ubahTata = o.tata && o.tata !== lama.tata;
    if (ubahMode || ubahTata) {
      var spreadBaru = (S.tampilan.mode === 'paginated' && S.tampilan.tata !== 'satu') ? 'auto' : 'none';
      if (ubahMode) S.rendition.flow(S.tampilan.mode);
      S.rendition.spread(spreadBaru, MIN_SPREAD_WIDTH);
      requestAnimationFrame(function () {
        if (!S || !S.rendition) return;
        try { S.rendition.resize(); } catch (e) { /* abaikan */ }
        if (S.rendition._layout) perbaruiSpread(S.rendition._layout);
        if (S.cfi) S.rendition.display(S.cfi);
      });
    }
    segarkanTampilan();
  }

  /* ---------- daftar isi ---------- */
  function muatDaftarIsi() {
    var saya = S;
    S.book.loaded.navigation.then(function (nav) {
      if (!saya.diPasang) return;
      saya.toc = nav.toc || [];
      function buat(daftar) {
        return '<ul>' + daftar.map(function (it) {
          return '<li><a href="#" data-href="' + esc(it.href) + '">' + esc((it.label || '').trim() || '(tanpa judul)') + '</a>' + (it.subitems && it.subitems.length ? buat(it.subitems) : '') + '</li>';
        }).join('') + '</ul>';
      }
      var wadah = $('#tab-toc');
      wadah.innerHTML = saya.toc.length ? buat(saya.toc) : '<p class="muted">Buku ini tidak punya daftar isi.</p>';
      wadah.addEventListener('click', function (e) {
        var a = e.target.closest('a[data-href]'); if (!a) return;
        e.preventDefault();
        if (saya.tertutup) bukaBuku();
        saya.rendition.display(a.dataset.href);
        tutupPanel();
      });
      perbaruiHeaderBuku();
    }).catch(function () { $('#tab-toc').innerHTML = '<p class="muted">Daftar isi tidak bisa dimuat.</p>'; });
  }
  function tandaiBabAktif() {
    var wadah = $('#tab-toc');
    if (!wadah || !S || !S.href) return;
    var target = S.href.split('#')[0];
    [].forEach.call(wadah.querySelectorAll('a[data-href]'), function (a) {
      a.classList.toggle('aktif', (a.dataset.href || '').split('#')[0] === target);
    });
  }
  function judulBab() {
    if (!S || !S.toc || !S.href) return '';
    var cari = function (d) {
      for (var i = 0; i < d.length; i++) {
        if ((d[i].href || '').split('#')[0] === S.href.split('#')[0]) return (d[i].label || '').trim();
        var s = d[i].subitems && cari(d[i].subitems); if (s) return s;
      }
      return '';
    };
    return cari(S.toc);
  }

  /* ---------- penanda ---------- */
  function adaDiHalaman(p) {
    try {
      var C = new window.ePub.CFI();
      return S.cfiAkhir ? C.compare(p.cfi, S.cfi) >= 0 && C.compare(p.cfi, S.cfiAkhir) <= 0 : p.cfi === S.cfi;
    } catch (e) { return p.cfi === S.cfi; }
  }
  function segarkanTombolPenanda() {
    var b = $('#b-tanda'); if (!b || !S) return;
    var ada = !S.tertutup && S.penanda.some(adaDiHalaman);
    b.disabled = !!S.tertutup;
    b.setAttribute('aria-pressed', String(ada));
    var pita = $('#b-pita');
    if (pita) {
      pita.classList.toggle('aktif', ada);
      pita.setAttribute('aria-label', ada ? 'Hapus penanda halaman ini' : 'Tandai halaman ini');
    }
  }
  async function alihkanPenanda() {
    if (!S || !S.cfi || S.tertutup) return;
    var slug = encodeURIComponent(S.meta.slug), disini = S.penanda.filter(adaDiHalaman);
    try {
      if (disini.length) {
        await Promise.all(disini.map(function (p) { return api('DELETE', '/api/reader/books/' + slug + '/bookmarks/' + p.id, { auth: true }); }));
        S.penanda = S.penanda.filter(function (p) { return disini.indexOf(p) < 0; });
      } else {
        var p = await api('POST', '/api/reader/books/' + slug + '/bookmarks', { auth: true, body: { cfi: S.cfi, label: judulBab() || ('Halaman ' + Math.round(S.persen) + '%'), persen: S.persen } });
        S.penanda.push(p);
      }
      segarkanPanel(); segarkanTombolPenanda();
    } catch (e) { simpanInfo(e.message); }
  }
  function segarkanPanel() {
    if (!S) return;
    var wp = $('#tab-penanda'), wc = $('#tab-catatan');
    wp.innerHTML = S.penanda.length
      ? '<ul class="baca-daftar">' + S.penanda.slice().sort(function (a, b) { return (a.persen || 0) - (b.persen || 0); }).map(function (p) {
        return '<li><a href="#" data-cfi="' + esc(p.cfi) + '">' + esc(p.label || 'Penanda') + '<small>' + Math.round(p.persen || 0) + '%</small></a><button type="button" class="hapus" data-hapus-penanda="' + p.id + '" aria-label="Hapus penanda">✕</button></li>';
      }).join('') + '</ul>'
      : '<p class="muted">Belum ada penanda. Tekan ☆ Penanda untuk menandai halaman ini.</p>';
    wc.innerHTML = S.anotasi.length
      ? '<ul class="baca-daftar">' + S.anotasi.map(function (a) {
        return '<li class="cat"><a href="#" data-cfi="' + esc(a.cfiRange) + '"><span class="titik" style="background:' + WARNA[a.warna] + '"></span>' + esc((a.teks || '').slice(0, 140)) + (a.catatan ? '<em>' + esc(a.catatan) + '</em>' : '') + '</a><button type="button" class="hapus" data-ubah-anotasi="' + a.id + '" aria-label="Ubah catatan">✎</button></li>';
      }).join('') + '</ul>'
      : '<p class="muted">Belum ada highlight. Blok teks di buku untuk menandai atau menambah catatan.</p>';
  }
  document.addEventListener('click', function (e) {
    if (!S) return;
    var panel = e.target.closest && e.target.closest('#baca-panel');
    if (!panel) return;
    var a = e.target.closest('a[data-cfi]');
    if (a) { e.preventDefault(); if (S.tertutup) bukaBuku(); S.rendition.display(a.dataset.cfi); tutupPanel(); return; }
    var hp = e.target.closest('[data-hapus-penanda]');
    if (hp) {
      var id = Number(hp.dataset.hapusPenanda);
      api('DELETE', '/api/reader/books/' + encodeURIComponent(S.meta.slug) + '/bookmarks/' + id, { auth: true })
        .then(function () { S.penanda = S.penanda.filter(function (p) { return p.id !== id; }); segarkanPanel(); segarkanTombolPenanda(); })
        .catch(function (er) { simpanInfo(er.message); });
      return;
    }
    var ua = e.target.closest('[data-ubah-anotasi]');
    if (ua) bukaCatatan(Number(ua.dataset.ubahAnotasi));
  });

  /* ---------- highlight & catatan ---------- */
  function posisiPopup(contents) {
    var sel = contents.window.getSelection();
    if (!sel || !sel.rangeCount) return null;
    var r = sel.getRangeAt(0).getBoundingClientRect();
    var fr = contents.document.defaultView.frameElement.getBoundingClientRect();
    return { x: fr.left + r.left + r.width / 2, y: fr.top + r.top, bawah: fr.top + r.bottom };
  }
  function saatTeksDipilih(cfiRange, contents) {
    if (!S) return;
    var teks = '';
    try { teks = S.rendition.getRange(cfiRange).toString().trim(); } catch (e) { teks = ''; }
    if (!teks) return;
    S.selTerakhir = { cfiRange: cfiRange, teks: teks.slice(0, 1500), contents: contents };
    var pos = posisiPopup(contents);
    if (!pos) return;
    var pop = $('#b-popup');
    pop.hidden = false;
    var lebar = pop.offsetWidth || 260;
    var kiri = Math.max(8, Math.min(window.innerWidth - lebar - 8, pos.x - lebar / 2));
    var atas = pos.y - (pop.offsetHeight || 44) - 10;
    pop.style.left = kiri + 'px';
    pop.style.top = (atas < 8 ? pos.bawah + 10 : atas) + 'px';
  }
  function sembunyikanPopup() { var p = $('#b-popup'); if (p) p.hidden = true; }
  function bersihkanSeleksi() {
    try { S.selTerakhir.contents.window.getSelection().removeAllRanges(); } catch (e) { /* abaikan */ }
    sembunyikanPopup();
  }

  function tambahSorotan(a) {
    S.rendition.annotations.highlight(a.cfiRange, { id: a.id }, function () { bukaCatatan(a.id); }, 'hl-' + a.warna,
      { fill: WARNA[a.warna] || WARNA.kuning, 'fill-opacity': '0.4', 'mix-blend-mode': 'multiply' });
    S.sorotan[a.id] = a;
  }
  function buangSorotan(a) { try { S.rendition.annotations.remove(a.cfiRange, 'highlight'); } catch (e) { /* abaikan */ } delete S.sorotan[a.id]; }

  async function buatAnotasi(warna, catatan) {
    var sel = S.selTerakhir; if (!sel) return null;
    try {
      var a = await api('POST', '/api/reader/books/' + encodeURIComponent(S.meta.slug) + '/annotations', {
        auth: true, body: { cfiRange: sel.cfiRange, teks: sel.teks, catatan: catatan || '', warna: warna }
      });
      S.anotasi.push(a); tambahSorotan(a); segarkanPanel();
      bersihkanSeleksi();
      return a;
    } catch (e) { simpanInfo(e.message); return null; }
  }

  function saatPopup(e) {
    var w = e.target.closest('.wr'), t = e.target.closest('.txt');
    if (w) buatAnotasi(w.dataset.warna);
    else if (t && t.dataset.aksi === 'salin') {
      var teks = S.selTerakhir && S.selTerakhir.teks;
      if (teks && navigator.clipboard) navigator.clipboard.writeText(teks).catch(function () {});
      bersihkanSeleksi();
    } else if (t && t.dataset.aksi === 'catatan') {
      var dlg = $('#b-note');
      dlg.dataset.id = ''; dlg.dataset.warna = 'kuning';
      $('#b-note-kutip').textContent = S.selTerakhir ? S.selTerakhir.teks : '';
      $('#b-note-teks').value = '';
      $('#b-note-hapus').hidden = true;
      $('#b-note-galat').textContent = '';
      tandaiWarna();
      sembunyikanPopup();
      bukaDialog(dlg);
      $('#b-note-teks').focus();
    }
  }
  function tandaiWarna() {
    var dlg = $('#b-note');
    [].forEach.call(dlg.querySelectorAll('.wr'), function (b) { b.setAttribute('aria-pressed', String(b.dataset.warna === dlg.dataset.warna)); });
  }
  function bukaCatatan(id) {
    var a = S.anotasi.filter(function (x) { return x.id === id; })[0];
    if (!a) return;
    var dlg = $('#b-note');
    dlg.dataset.id = String(id); dlg.dataset.warna = a.warna;
    $('#b-note-kutip').textContent = a.teks;
    $('#b-note-teks').value = a.catatan || '';
    $('#b-note-hapus').hidden = false;
    $('#b-note-galat').textContent = '';
    tandaiWarna();
    bukaDialog(dlg);
  }
  async function simpanCatatan() {
    var dlg = $('#b-note'), id = dlg.dataset.id ? Number(dlg.dataset.id) : null, catatan = $('#b-note-teks').value.trim();
    $('#b-note-galat').textContent = '';
    try {
      if (id) {
        var a = await api('PATCH', '/api/reader/books/' + encodeURIComponent(S.meta.slug) + '/annotations/' + id, { auth: true, body: { catatan: catatan, warna: dlg.dataset.warna } });
        var i = S.anotasi.findIndex(function (x) { return x.id === id; });
        buangSorotan(S.anotasi[i]); S.anotasi[i] = a; tambahSorotan(a);
      } else {
        await buatAnotasi(dlg.dataset.warna, catatan);
      }
      segarkanPanel(); dlg.close();
    } catch (e) { $('#b-note-galat').textContent = e.message; }
  }
  async function hapusAnotasi() {
    var dlg = $('#b-note'), id = Number(dlg.dataset.id);
    try {
      await api('DELETE', '/api/reader/books/' + encodeURIComponent(S.meta.slug) + '/annotations/' + id, { auth: true });
      var a = S.anotasi.filter(function (x) { return x.id === id; })[0];
      if (a) buangSorotan(a);
      S.anotasi = S.anotasi.filter(function (x) { return x.id !== id; });
      segarkanPanel(); dlg.close();
    } catch (e) { $('#b-note-galat').textContent = e.message; }
  }

  // Posisi baca saat ini (bab dan halaman di dalam bab). Dipakai untuk pengujian dan integrasi lain.
  function posisi() {
    if (!S || !S.rendition || !S.rendition.location) return null;
    var l = S.rendition.location.start;
    return { bab: l.index, halaman: l.displayed && l.displayed.page, dariHalaman: l.displayed && l.displayed.total, cfi: l.cfi, persen: S.persen };
  }

  window.FreakuensiPages.baca = { mount: mount, unmount: unmount, posisi: posisi };
  // Jika skrip ini baru selesai dimuat setelah halaman diatur oleh script.js, pasang sekarang
  if (window.FreakuensiBooted && window.FreakuensiApp && window.FreakuensiApp.halaman() === 'baca') mount();
})();
