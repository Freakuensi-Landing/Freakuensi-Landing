/* ==========================================================
   Halaman Akun (akun.html): masuk dengan Google, pencapaian membaca, pesanan.

   • Token sesi akun disimpan di localStorage dan juga dipasang sebagai token pembaca
     (freakuensi:pembaca), jadi baca.js memakainya tanpa perubahan: progres tersimpan ke akun.
   • Progres anonim di perangkat ini otomatis digabung ke akun saat pertama masuk.
   ========================================================== */
(function () {
  'use strict';
  var App, $, esc;
  function ambilApp() { App = window.FreakuensiApp; $ = App.$; esc = App.esc; }
  window.FreakuensiPages = window.FreakuensiPages || {};

  var KUNCI_AKUN = 'freakuensi:akun:token', KUNCI_PEMBACA = 'freakuensi:pembaca', KUNCI_VID = 'freakuensi:vid';
  var rupiah = function (n) { return 'Rp' + Number(n).toLocaleString('id-ID'); };
  var S = null;

  function ls(k, v) {
    try {
      if (v === undefined) return localStorage.getItem(k);
      if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v);
    } catch (e) { /* diblokir */ }
    return null;
  }

  async function api(metode, path, body) {
    var h = {}, t = ls(KUNCI_AKUN);
    if (t) h.Authorization = 'Bearer ' + t;
    if (body) h['Content-Type'] = 'application/json';
    var res = await fetch(App.apiBase() + path, { method: metode, headers: h, body: body ? JSON.stringify(body) : undefined });
    var j = await res.json().catch(function () { return null; });
    if (res.ok && j && j.ok) return j.data;
    var e = new Error((j && j.error && j.error.message) || 'Permintaan gagal (' + res.status + ')');
    e.status = res.status; e.code = j && j.error && j.error.code; e.fields = j && j.error && j.error.fields;
    throw e;
  }

  function bersihkanSesi() {
    var t = ls(KUNCI_AKUN);
    ls(KUNCI_AKUN, null);
    if (t && ls(KUNCI_PEMBACA) === t) ls(KUNCI_PEMBACA, null); // pembaca membuat token anonim baru bila perlu
  }

  /* ---------- mount ---------- */
  async function mount() {
    ambilApp();
    unmount();
    S = { diPasang: true, tab: 'pencapaian', data: {} };
    var saya = S;
    var root = $('#akun-root');
    if (!ls(KUNCI_AKUN)) return tampilMasuk();
    try {
      S.pengguna = await api('GET', '/api/akun/me');
      if (!saya.diPasang) return;
      tampilAkun();
    } catch (err) {
      if (!saya.diPasang) return;
      if (err.status === 401) { bersihkanSesi(); return tampilMasuk(); }
      root.innerHTML = '<p class="card lede still">Akun belum bisa dimuat. Periksa koneksi, lalu muat ulang halaman.</p>';
    }
  }
  function unmount() { if (S) S.diPasang = false; S = null; }

  /* ---------- masuk dengan Google ---------- */
  var janjiGsi = null;
  function muatGsi() {
    if (window.google && window.google.accounts && window.google.accounts.id) return Promise.resolve(window.google);
    if (!janjiGsi) {
      janjiGsi = new Promise(function (ok, gagal) {
        var t = document.createElement('script');
        t.src = 'https://accounts.google.com/gsi/client'; t.async = true; t.defer = true;
        t.onload = function () { window.google ? ok(window.google) : gagal(new Error('GSI')); };
        t.onerror = function () { janjiGsi = null; gagal(new Error('GSI')); };
        document.head.appendChild(t);
      });
    }
    return janjiGsi;
  }

  async function tampilMasuk() {
    var saya = S, root = $('#akun-root');
    root.innerHTML =
      '<div class="card ak-masuk still"><h2>Masuk atau daftar akun</h2>' +
      '<ul class="ak-manfaat">' +
        '<li>📖 Progres, penanda, dan catatan bacaan tersimpan dan ikut ke perangkat lain</li>' +
        '<li>🏆 Pencapaian: seberapa sering kamu membaca dan berapa buku yang sudah tamat</li>' +
        '<li>📦 Lacak pesanan dan status pembayaran di Store</li></ul>' +
      '<div class="chips ak-tab" role="tablist" aria-label="Pilih cara masuk">' +
        '<button class="chip" type="button" role="tab" data-tab="google" aria-pressed="true">Masuk dengan Google</button>' +
        '<button class="chip" type="button" role="tab" data-tab="sandi">Masuk dengan sandi</button>' +
        '<button class="chip" type="button" role="tab" data-tab="daftar">Daftar akun baru</button>' +
      '</div>' +
      '<div id="ak-isi" role="tabpanel"></div>' +
      '<p class="form-galat" id="ak-galat" role="alert"></p></div>';

    root.querySelector('.ak-tab').addEventListener('click', function (e) {
      var b = e.target.closest('.chip'); if (!b) return;
      [].forEach.call(root.querySelectorAll('.ak-tab .chip'), function (c) { c.setAttribute('aria-pressed', String(c === b)); });
      tampilTab(b.dataset.tab);
    });
    tampilTab('google');
  }

  function tampilTab(tab) {
    var saya = S, el = $('#ak-isi'), galat = $('#ak-galat'); if (galat) galat.textContent = '';
    if (tab === 'google') {
      el.innerHTML = '<div id="ak-gbtn" class="ak-gbtn" aria-live="polite">Menyiapkan tombol masuk…</div>' +
        '<p class="ak-kecil">Kami hanya menyimpan nama, email, dan foto profil dari akun Google-mu.</p>';
      muatGoogleTombol();
    } else if (tab === 'sandi') {
      el.innerHTML =
        '<form id="ak-form-sandi" class="ak-form still">' +
        '<label>Username atau email<input name="iden" type="text" autocomplete="username" required /></label>' +
        '<label>Sandi<input name="sandi" type="password" autocomplete="current-password" required /></label>' +
        '<button class="btn pink" type="submit">Masuk</button>' +
        '</form>';
      $('#ak-form-sandi').addEventListener('submit', function (e) {
        e.preventDefault();
        masukSandi($('#ak-form-sandi').iden.value, $('#ak-form-sandi').sandi.value);
      });
    } else if (tab === 'daftar') {
      el.innerHTML =
        '<form id="ak-form-daftar" class="ak-form still">' +
        '<label>Username<input name="username" type="text" autocomplete="username" required /></label>' +
        '<label>Email<input name="email" type="email" autocomplete="email" required /></label>' +
        '<label>Nama<input name="nama" type="text" autocomplete="name" /></label>' +
        '<label>Sandi<input name="sandi" type="password" autocomplete="new-password" required /></label>' +
        '<button class="btn pink" type="submit">Daftar</button>' +
        '</form><p class="ak-kecil">Sudah punya akun? Pilih tab "Masuk dengan sandi".</p>';
      $('#ak-form-daftar').addEventListener('submit', function (e) {
        e.preventDefault();
        daftar($('#ak-form-daftar').username.value, $('#ak-form-daftar').email.value, $('#ak-form-daftar').nama.value, $('#ak-form-daftar').sandi.value);
      });
    }
  }

  async function muatGoogleTombol() {
    var saya = S, btn = $('#ak-gbtn');
    try {
      var cfg = await api('GET', '/api/akun/config');
      if (!saya || !saya.diPasang) return;
      if (!cfg.aktif) { btn.textContent = 'Login Google belum diaktifkan. Coba lagi nanti.'; return; }
      var g = await muatGsi();
      if (!saya.diPasang) return;
      g.accounts.id.initialize({ client_id: cfg.googleClientId, callback: saatMasuk, ux_mode: 'popup', auto_select: false, cancel_on_tap_outside: true });
      btn.textContent = '';
      g.accounts.id.renderButton(btn, { theme: 'filled_blue', size: 'large', shape: 'pill', text: 'continue_with', locale: 'id', width: 300 });
    } catch (err) {
      btn.textContent = 'Tombol masuk Google gagal dimuat. Matikan pemblokir iklan lalu muat ulang halaman.';
    }
  }

  async function masukSandi(iden, sandi) {
    var saya = S, galat = $('#ak-galat'); if (galat) galat.textContent = '';
    try {
      var d = await api('POST', '/api/akun/login', { username: iden || undefined, email: iden || undefined, sandi: sandi });
      ls(KUNCI_AKUN, d.token);
      ls(KUNCI_PEMBACA, d.token);
      if (saya && saya.diPasang) { S.pengguna = d.pengguna; S.tab = 'pencapaian'; S.data = {}; tampilAkun(); }
      else mount();
    } catch (err) { if (galat) galat.textContent = err.message; }
  }

  async function daftar(username, email, nama, sandi) {
    var saya = S, galat = $('#ak-galat'); if (galat) galat.textContent = '';
    try {
      var d = await api('POST', '/api/akun/register', { username: username, email: email, nama: nama, sandi: sandi });
      ls(KUNCI_AKUN, d.token);
      ls(KUNCI_PEMBACA, d.token);
      if (saya && saya.diPasang) { S.pengguna = d.pengguna; S.tab = 'pencapaian'; S.data = {}; tampilAkun(); }
      else mount();
    } catch (err) { if (galat) galat.textContent = err.message; }
  }

  async function saatMasuk(resp) {
    var saya = S, galat = $('#ak-galat');
    if (galat) galat.textContent = '';
    try {
      var anonim = ls(KUNCI_PEMBACA);
      var d = await api('POST', '/api/akun/google', { credential: resp.credential, tokenPembaca: anonim || undefined, vid: ls(KUNCI_VID) || undefined });
      ls(KUNCI_AKUN, d.token);
      ls(KUNCI_PEMBACA, d.token); // baca.js memakai token ini → progres masuk ke akun
      if (saya && saya.diPasang) { S.pengguna = d.pengguna; S.tab = 'pencapaian'; S.data = {}; tampilAkun(); }
      else mount();
    } catch (err) {
      var g = $('#ak-galat'); if (g) g.textContent = err.message;
    }
  }

  /* ---------- halaman akun ---------- */
  function tampilAkun() {
    var p = S.pengguna, root = $('#akun-root');
    var foto = App.aman(p.foto);
    root.innerHTML =
      '<div class="card ak-profil still">' +
        (foto ? '<img class="ak-foto" src="' + esc(foto) + '" alt="" referrerpolicy="no-referrer" width="64" height="64">' : '<span class="ak-foto ak-inisial" aria-hidden="true">' + esc((p.nama || p.email || '?').charAt(0).toUpperCase()) + '</span>') +
        '<div class="ak-id"><h2>' + esc(p.nama || 'Pembaca Freakuensi') + '</h2><p>' + esc(p.email) + '</p></div>' +
        '<button class="btn small" type="button" id="ak-keluar">Keluar</button></div>' +
      '<div class="chips ak-tab" role="tablist" aria-label="Menu akun">' +
        [['pencapaian', 'Pencapaian'], ['pesanan', 'Pesanan'], ['pengaturan', 'Pengaturan']].map(function (t) {
          return '<button class="chip" type="button" role="tab" data-tab="' + t[0] + '" aria-pressed="' + (S.tab === t[0]) + '">' + t[1] + '</button>';
        }).join('') + '</div>' +
      '<div id="ak-isi" role="tabpanel"></div>';

    $('#ak-keluar').addEventListener('click', keluar);
    root.querySelector('.ak-tab').addEventListener('click', function (e) {
      var b = e.target.closest('.chip'); if (!b) return;
      S.tab = b.dataset.tab;
      [].forEach.call(root.querySelectorAll('.ak-tab .chip'), function (c) { c.setAttribute('aria-pressed', String(c === b)); });
      isiTab();
    });
    isiTab();
  }

  async function keluar() {
    try { await api('POST', '/api/akun/logout'); } catch (e) { /* tetap keluar di perangkat ini */ }
    try { if (window.google && window.google.accounts) window.google.accounts.id.disableAutoSelect(); } catch (e) { /* abaikan */ }
    bersihkanSesi();
    tampilMasuk();
  }

  function sesiHabis(err) {
    if (err && err.status === 401) { bersihkanSesi(); tampilMasuk(); return true; }
    return false;
  }

  async function isiTab() {
    var saya = S, el = $('#ak-isi');
    if (!el) return;
    if (S.tab === 'pengaturan') return tabPengaturan(el);
    el.innerHTML = '<p class="card lede still">Memuat…</p>';
    try {
      if (S.tab === 'pencapaian') {
        S.data.p = S.data.p || await api('GET', '/api/akun/pencapaian');
        if (!saya.diPasang || S.tab !== 'pencapaian') return;
        tabPencapaian(el, S.data.p);
      } else {
        S.data.o = await api('GET', '/api/akun/pesanan');
        if (!saya.diPasang || S.tab !== 'pesanan') return;
        tabPesanan(el, S.data.o);
      }
    } catch (err) {
      if (!saya.diPasang || sesiHabis(err)) return;
      el.innerHTML = '<p class="card lede still">Data belum bisa dimuat. Coba lagi sebentar.</p>';
    }
  }

  /* ---------- tab Pencapaian ---------- */
  function jam(menit) { return menit >= 60 ? Math.floor(menit / 60) + ' jam ' + (menit % 60) + ' mnt' : menit + ' mnt'; }
  function tabPencapaian(el, d) {
    var r = d.ringkasan;
    var tile = function (n, label, ket) { return '<div class="ak-tile"><b>' + esc(n) + '</b><span>' + esc(label) + '</span>' + (ket ? '<small>' + esc(ket) + '</small>' : '') + '</div>'; };
    var maks = Math.max.apply(null, d.aktivitas.map(function (a) { return a.menit; }).concat([1]));
    var hariIni = new Date();
    var hari30 = [];
    for (var i = 29; i >= 0; i--) {
      var t = new Date(hariIni.getTime() - i * 86400000);
      var iso = new Date(t.getTime() - t.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
      hari30.push(iso);
    }
    var peta = {}; d.aktivitas.forEach(function (a) { peta[a.tanggal] = a.menit; });

    el.innerHTML =
      '<section class="ak-grid" aria-label="Ringkasan membaca">' +
        tile(r.bukuSelesai, 'buku tamat', r.bukuSedangDibaca ? r.bukuSedangDibaca + ' sedang dibaca' : '') +
        tile(r.hariMembaca, 'hari membaca', r.hariMembaca30 + ' hari dalam 30 hari terakhir') +
        tile(r.rentetanSaatIni, 'hari berturut-turut', 'terpanjang ' + r.rentetanTerpanjang + ' hari') +
        tile(jam(r.menitMembaca), 'waktu membaca', 'perkiraan') +
      '</section>' +
      '<section class="card ak-kartu still"><h3>Aktivitas 30 hari terakhir</h3>' +
        '<div class="ak-bar" role="img" aria-label="Grafik menit membaca per hari, 30 hari terakhir">' +
        hari30.map(function (iso) {
          var m = peta[iso] || 0;
          return '<i style="--h:' + Math.max(m ? 12 : 4, Math.round(m / maks * 100)) + '%" class="' + (m ? 'ada' : '') + '" title="' + esc(App.tgl(iso)) + ': ' + m + ' menit"></i>';
        }).join('') + '</div></section>' +
      '<section class="card ak-kartu still"><h3>Lencana</h3><ul class="ak-lencana">' +
        d.lencana.map(function (l) {
          return '<li class="' + (l.diraih ? 'raih' : '') + '"><span class="ik" aria-hidden="true">' + (l.diraih ? '🏅' : '🔒') + '</span><div><b>' + esc(l.nama) + '</b><small>' + esc(l.deskripsi) + '</small>' +
            (l.diraih ? '' : '<progress max="' + l.target + '" value="' + l.progres + '" aria-label="Kemajuan ' + esc(l.nama) + '"></progress>') + '</div></li>';
        }).join('') + '</ul></section>' +
      '<section class="card ak-kartu still"><h3>Bukumu</h3>' +
        (d.buku.length ? '<ul class="ak-buku">' + d.buku.map(function (b) {
          return '<li><div class="ak-bk-info"><b>' + esc(b.judul) + '</b><small>' + (b.penulis ? esc(b.penulis) + ' · ' : '') + (b.selesai ? 'Tamat ✔' : Math.round(b.persen) + '%') + '</small>' +
            '<progress max="100" value="' + Math.round(b.persen) + '" aria-label="Progres membaca ' + esc(b.judul) + '"></progress></div>' +
            '<a class="btn small" href="baca.html?slug=' + encodeURIComponent(b.slug) + '">' + (b.selesai ? 'Baca lagi' : 'Lanjutkan') + '</a></li>';
        }).join('') + '</ul>' : '<p>Belum ada buku yang dibaca. <a href="buku.html">Pilih buku pertamamu →</a></p>') + '</section>';
  }

  /* ---------- tab Pesanan ---------- */
  var LANGKAH = [['menunggu_pembayaran', 'Dipesan'], ['dibayar', 'Dibayar'], ['diproses', 'Diproses'], ['dikirim', 'Dikirim'], ['selesai', 'Selesai']];
  function lini(p) {
    if (p.status === 'batal' || p.status === 'kedaluwarsa') return '<p class="ak-batal">' + esc(p.statusNama) + '</p>';
    var idx = LANGKAH.map(function (l) { return l[0]; }).indexOf(p.status);
    return '<ol class="ak-lini" aria-label="Tahap pesanan">' + LANGKAH.map(function (l, i) {
      return '<li class="' + (i < idx ? 'lalu' : i === idx ? 'kini' : '') + '"' + (i === idx ? ' aria-current="step"' : '') + '>' + l[1] + '</li>';
    }).join('') + '</ol>';
  }
  function tabPesanan(el, daftar) {
    var klaim =
      '<details class="card ak-kartu still ak-klaim"><summary>Pesanan tidak muncul?</summary>' +
      '<p>Pesanan yang dibuat dengan email sama seperti akun Google-mu muncul otomatis. Untuk pesanan dengan email lain, tempel tautan status pesanan (dari halaman Store atau email bukti).</p>' +
      '<form id="ak-klaim"><input name="tautan" type="text" placeholder="store.html?order=FRK-…&t=…" aria-label="Tautan status pesanan" required />' +
      '<button class="btn small" type="submit">Hubungkan</button></form><p class="form-galat" id="ak-klaim-galat" role="alert"></p></details>';
    if (!daftar.length) {
      el.innerHTML = '<div class="card ak-kartu still"><h3>Belum ada pesanan</h3><p>Pesanan di Store akan muncul di sini lengkap dengan status pembayaran dan nomor resi.</p><a class="btn" href="store.html">Lihat Store →</a></div>' + klaim;
    } else {
      el.innerHTML = '<div class="ak-pesanan">' + daftar.map(function (p) {
        var bayar = p.pembayaran;
        return '<article class="card ak-kartu still">' +
          '<div class="meta"><span class="pill ' + (p.status === 'selesai' ? 'mint' : p.status === 'batal' || p.status === 'kedaluwarsa' ? 'pink' : 'sun') + '">' + esc(p.statusNama) + '</span><span>' + esc(App.tgl(p.dibuatPada)) + '</span></div>' +
          '<h3>' + esc(p.kode) + '</h3>' + lini(p) +
          '<ul class="ak-item">' + p.items.map(function (i) { return '<li>' + esc(i.produk) + ' (' + esc(i.varian) + ') × ' + i.qty + '<b>' + rupiah(i.harga * i.qty) + '</b></li>'; }).join('') +
            '<li>Ongkir ' + esc(p.pengiriman.kurir) + ' ' + esc(p.pengiriman.layanan) + '<b>' + rupiah(p.rincian.ongkir) + '</b></li>' +
            '<li>Biaya layanan<b>' + rupiah(p.rincian.biayaLayanan) + '</b></li>' +
            '<li class="total">Total<b>' + rupiah(p.rincian.total) + '</b></li></ul>' +
          '<p class="ak-kecil">' +
            (bayar.dibayarPada ? 'Dibayar ' + esc(new Date(bayar.dibayarPada).toLocaleString('id-ID')) + (bayar.metode ? ' via ' + esc(bayar.metode.replace(/_/g, ' ')) : '') + '. ' : '') +
            (bayar.menunggu ? 'Selesaikan pembayaran sebelum ' + esc(new Date(bayar.kedaluwarsaPada).toLocaleString('id-ID')) + '. ' : '') +
            (p.pengiriman.resi ? 'Resi ' + esc(p.pengiriman.kurir) + ': <b>' + esc(p.pengiriman.resi) + '</b>. ' : (p.pengiriman.estimasi ? 'Estimasi tiba ' + esc(p.pengiriman.estimasi) + '. ' : '')) + '</p>' +
          '<a class="btn small ' + (bayar.menunggu ? 'pink' : '') + '" href="' + esc(p.tautanStatus) + '">' + (bayar.menunggu ? 'Lanjutkan pembayaran' : 'Lihat detail') + '</a></article>';
      }).join('') + '</div>' + klaim;
    }
    $('#ak-klaim').addEventListener('submit', async function (e) {
      e.preventDefault();
      var g = $('#ak-klaim-galat'); g.textContent = '';
      var teks = e.target.tautan.value.trim(), kode = null, token = null;
      try { var u = new URL(teks, location.href); kode = u.searchParams.get('order'); token = u.searchParams.get('t'); } catch (x) { /* bukan URL */ }
      if (!kode || !token) { g.textContent = 'Tempel tautan lengkap yang memuat order= dan t='; return; }
      try { await api('POST', '/api/akun/pesanan/klaim', { kode: kode, token: token }); isiTab(); }
      catch (err) { if (!sesiHabis(err)) g.textContent = err.message; }
    });
  }

  /* ---------- tab Pengaturan ---------- */
  function tabPengaturan(el) {
    el.innerHTML =
      '<div class="card ak-kartu still"><h3>Hapus akun</h3>' +
      '<p>Semua progres baca, penanda, catatan, dan pencapaianmu akan dihapus permanen. Riwayat pesanan di Store tetap disimpan untuk keperluan toko.</p>' +
      '<form id="ak-hapus"><label>Ketik <b>HAPUS</b> untuk mengonfirmasi<input name="k" autocomplete="off" /></label>' +
      '<button class="btn danger small" type="submit">Hapus akun saya</button></form><p class="form-galat" id="ak-hapus-galat" role="alert"></p></div>';
    $('#ak-hapus').addEventListener('submit', async function (e) {
      e.preventDefault();
      var g = $('#ak-hapus-galat'); g.textContent = '';
      try {
        await api('DELETE', '/api/akun/me', { konfirmasi: e.target.k.value.trim() });
        bersihkanSesi(); tampilMasuk();
      } catch (err) { if (!sesiHabis(err)) g.textContent = err.message; }
    });
  }

  window.FreakuensiPages.akun = { mount: mount, unmount: unmount };
  if (window.FreakuensiBooted && window.FreakuensiApp && window.FreakuensiApp.halaman() === 'akun') mount();
})();
