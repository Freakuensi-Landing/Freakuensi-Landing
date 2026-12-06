/* ==========================================================
   Store Freakuensi — store.html

   • Kalau CMS belum punya produk, halaman HANYA menampilkan pesan "sedang disiapkan".
   • Katalog per kategori → detail produk → tombol Beli → form pembelian
     → pilih kurir/layanan (ongkir diambil dari server, real-time) → rincian total → Bayar sekarang.
   • Pembayaran: Midtrans Snap. CLIENT KEY datang dari CMS (/api/store/config); SERVER KEY tidak
     pernah ada di sini — hanya ada di backend (CMS/.env).
   • Harga & total selalu dihitung ulang oleh server; angka di halaman ini hanya tampilan.
   ========================================================== */
(function () {
  'use strict';

  // FreakuensiApp baru ada setelah script.js selesai memulai halaman, jadi diambil saat mount()
  var App, $, esc;
  function ambilApp() { App = window.FreakuensiApp; $ = App.$; esc = App.esc; }
  window.FreakuensiPages = window.FreakuensiPages || {};

  var PESAN_KOSONG = 'Store Freakuensi sedang disiapkan. Cek Kembali nanti untuk karya fisik, merch, dan hal lain yang bisa lo bawa pulang';
  var rupiah = function (n) { return 'Rp' + Number(n).toLocaleString('id-ID'); };

  var S = null; // keadaan halaman aktif

  async function api(metode, path, body) {
    var res = await fetch(App.apiBase() + path, {
      method: metode,
      headers: (function () {
        var h = body ? { 'Content-Type': 'application/json' } : {};
        try { var t = path.indexOf('/checkout') > -1 && localStorage.getItem('freakuensi:akun:token'); if (t) h.Authorization = 'Bearer ' + t; } catch (e) { /* diblokir */ }
        return h; // bila login, pesanan otomatis terhubung ke akun
      })(),
      body: body ? JSON.stringify(body) : undefined
    });
    var j = await res.json().catch(function () { return null; });
    if (res.ok && j && j.ok) return j.data;
    var e = new Error((j && j.error && j.error.message) || 'Permintaan gagal (' + res.status + ')');
    e.status = res.status; e.code = j && j.error && j.error.code; e.fields = j && j.error && j.error.fields;
    throw e;
  }

  /* ---------- mount ---------- */
  async function mount() {
    ambilApp();
    unmount();
    S = { cfg: null, produk: [], kategori: 'semua', timers: [], diPasang: true };
    var saya = S;
    var root = $('#store-root');
    var q = new URLSearchParams(location.search);
    try {
      S.cfg = await api('GET', '/api/store/config');
      if (!saya.diPasang) return;
      if (q.get('order') && q.get('t')) return tampilStatus(q.get('order'), q.get('t'));
      if (!S.cfg.adaProduk) return pesanKosong();
      S.produk = await api('GET', '/api/store/products');
      if (!saya.diPasang) return;
      if (!S.produk.length) return pesanKosong();
      tampilKatalog();
    } catch (err) {
      if (!saya.diPasang) return;
      console.warn('[store]', err);
      root.innerHTML = '<p class="card lede still">Store belum bisa dimuat. Periksa koneksi, lalu muat ulang halaman.</p>';
    }
  }
  function unmount() {
    if (!S) return;
    S.diPasang = false;
    S.timers.forEach(clearTimeout);
    S = null;
  }

  // Toko kosong: hanya pesan ini, tanpa filter atau elemen lain
  function pesanKosong() {
    $('#store-root').innerHTML = '<p class="card lede still store-kosong">' + esc(PESAN_KOSONG) + '</p>';
  }

  /* ---------- katalog ---------- */
  function tampilKatalog() {
    var root = $('#store-root');
    var ada = {};
    S.produk.forEach(function (p) { ada[p.kategori] = p.kategoriNama; });
    var kat = Object.keys(ada);
    root.innerHTML =
      '<p class="card lede still">Karya fisik dan barang dari Freakuensi.</p>' +
      '<div class="chips store-kat" id="st-kat" role="group" aria-label="Kategori">' +
        '<button class="chip" type="button" aria-pressed="true" data-k="semua">Semua</button>' +
        kat.map(function (k) { return '<button class="chip" type="button" aria-pressed="false" data-k="' + esc(k) + '">' + esc(ada[k]) + '</button>'; }).join('') +
      '</div>' +
      '<div class="grid store-grid" id="st-grid"></div>' +
      '<dialog class="bk-dlg st-dlg" id="st-dlg" aria-labelledby="st-judul"><div id="st-dlg-body"></div></dialog>';
    gambarGrid();
    $('#st-kat').addEventListener('click', function (e) {
      var b = e.target.closest('.chip'); if (!b) return;
      S.kategori = b.dataset.k;
      [].forEach.call($('#st-kat').children, function (c) { c.setAttribute('aria-pressed', String(c === b)); });
      gambarGrid();
    });
    var dlg = $('#st-dlg');
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
  }

  function gambarGrid() {
    var daftar = S.produk.filter(function (p) { return S.kategori === 'semua' || p.kategori === S.kategori; });
    $('#st-grid').innerHTML = daftar.map(function (p, i) {
      var habis = p.stokTotal <= 0;
      var img = p.gambar[0] ? '<img src="' + esc(App.apiUrl(p.gambar[0].mini)) + '" alt="' + esc(p.nama) + '" loading="lazy" decoding="async">' : '<span class="no-img" aria-hidden="true">' + esc(p.nama.charAt(0)) + '</span>';
      return '<article class="card st-kartu pop" style="--i:' + (i % 12) + '">' +
        '<button class="st-buka" type="button" data-id="' + p.id + '" aria-label="Lihat ' + esc(p.nama) + '">' +
          '<div class="st-foto">' + img + (habis ? '<span class="pill st-habis">Habis</span>' : '') + '</div>' +
          '<h3>' + esc(p.nama) + '</h3>' +
          '<p class="st-meta"><span class="pill">' + esc(p.kategoriNama) + '</span>' + (p.subkategori ? '<span class="pill sun">' + esc(p.subkategori) + '</span>' : '') + '</p>' +
          '<p class="st-harga">' + (p.varian.length > 1 ? 'Mulai ' : '') + rupiah(p.hargaMulai) + '</p>' +
        '</button></article>';
    }).join('');
    [].forEach.call($('#st-grid').querySelectorAll('.st-buka'), function (b) {
      b.addEventListener('click', function () { bukaDetail(Number(b.dataset.id), b); });
    });
  }

  /* ---------- detail produk ---------- */
  function bukaDetail(id, pemicu) {
    var p = S.produk.filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    var dlg = $('#st-dlg'), body = $('#st-dlg-body');
    var pilih = p.varian.filter(function (v) { return v.stok > 0; })[0] || p.varian[0];
    var qty = 1;
    var fotoIdx = 0;

    function gambar() {
      var g = p.gambar[fotoIdx];
      body.innerHTML =
        '<div class="st-detail">' +
          '<div class="st-galeri">' +
            (g ? '<img class="st-besar" src="' + esc(App.apiUrl(g.penuh)) + '" alt="' + esc(p.nama) + '">' : '<div class="st-besar no-img" aria-hidden="true">' + esc(p.nama.charAt(0)) + '</div>') +
            (p.gambar.length > 1 ? '<div class="st-thumbs">' + p.gambar.map(function (x, i) {
              return '<button type="button" data-f="' + i + '" aria-label="Gambar ' + (i + 1) + '" aria-pressed="' + (i === fotoIdx) + '"><img src="' + esc(App.apiUrl(x.mini)) + '" alt=""></button>';
            }).join('') + '</div>' : '') +
          '</div>' +
          '<div class="st-info">' +
            '<p class="meta"><span class="pill">' + esc(p.kategoriNama) + '</span>' + (p.subkategori ? '<span class="pill sun">' + esc(p.subkategori) + '</span>' : '') + '</p>' +
            '<h2 id="st-judul">' + esc(p.nama) + '</h2>' +
            (p.artisMerek ? '<p class="bk-by">' + esc(p.artisMerek) + '</p>' : '') +
            (p.deskripsi ? '<p class="st-desk">' + esc(p.deskripsi) + '</p>' : '') +
            '<fieldset class="st-varian"><legend>Pilih ' + (p.kategori === 'apparel' ? 'ukuran' : 'varian') + '</legend>' +
              p.varian.map(function (v) {
                return '<label class="st-opsi' + (v.stok <= 0 ? ' habis' : '') + '"><input type="radio" name="varian" value="' + v.id + '"' + (v.id === pilih.id ? ' checked' : '') + (v.stok <= 0 ? ' disabled' : '') + '>' +
                  '<span>' + esc(v.nama) + '</span><small>' + rupiah(v.harga) + (v.stok <= 0 ? ' · habis' : v.stok <= 5 ? ' · sisa ' + v.stok : '') + '</small></label>';
              }).join('') + '</fieldset>' +
            '<div class="st-qty"><label>Jumlah <input type="number" id="st-qty" min="1" max="' + Math.min(20, Math.max(1, pilih.stok)) + '" value="' + qty + '"></label></div>' +
            '<p class="st-total" id="st-sub"></p>' +
            '<div class="bk-dlg-aksi"><button class="btn pink" type="button" id="st-beli"' + (pilih.stok <= 0 ? ' disabled' : '') + '>Beli</button><button class="btn" type="button" data-tutup>Tutup</button></div>' +
          '</div>' +
        '</div>';
      segarkan();
      body.querySelector('[data-tutup]').addEventListener('click', function () { dlg.close(); });
      [].forEach.call(body.querySelectorAll('[data-f]'), function (b) { b.addEventListener('click', function () { fotoIdx = Number(b.dataset.f); qty = Number($('#st-qty').value) || 1; gambar(); }); });
      [].forEach.call(body.querySelectorAll('input[name="varian"]'), function (r) {
        r.addEventListener('change', function () {
          pilih = p.varian.filter(function (v) { return v.id === Number(r.value); })[0];
          var q = $('#st-qty'); q.max = Math.min(20, Math.max(1, pilih.stok)); if (Number(q.value) > Number(q.max)) q.value = q.max;
          segarkan();
        });
      });
      $('#st-qty').addEventListener('input', segarkan);
      $('#st-beli').addEventListener('click', function () {
        var n = Math.max(1, Math.min(Number($('#st-qty').max), Math.floor(Number($('#st-qty').value) || 1)));
        bukaCheckout(p, pilih, n);
      });
    }
    function segarkan() {
      var q = Math.max(1, Math.floor(Number($('#st-qty').value) || 1));
      $('#st-sub').textContent = q + ' × ' + rupiah(pilih.harga) + ' = ' + rupiah(pilih.harga * q);
      $('#st-beli').disabled = pilih.stok <= 0;
    }
    gambar();
    dlg.addEventListener('close', function f() { dlg.removeEventListener('close', f); if (pemicu && document.contains(pemicu)) pemicu.focus(); });
    if (!dlg.open) dlg.showModal();
  }

  /* ---------- checkout ---------- */
  var NAMA_TIPE = { reguler: 'Reguler', ekspres: 'Ekspres / Sameday', kargo: 'Kargo (barang berat)', hemat: 'Hemat / Ekonomis' };

  function bukaCheckout(p, v, qty) {
    var dlg = $('#st-dlg'), body = $('#st-dlg-body');
    var token = localStorage.getItem('freakuensi:akun:token');
    if (!token) {
      body.innerHTML =
        '<div class="card ak-kartu still"><h3>Masuk dulu untuk belanja</h3>' +
        '<p>Pembelian di Store hanya bisa dilakukan setelah login. Silakan masuk atau daftar akun terlebih dahulu.</p>' +
        '<a class="btn pink" href="akun.html">Masuk atau Daftar Akun</a></div>';
      if (!dlg.open) dlg.showModal();
      return;
    }
    var subtotal = v.harga * qty;
    var biayaLayanan = S.cfg.biayaLayanan;
    var opsiOngkir = [], pilihan = null, timerPos = null, sedangBayar = false;
    var pembayaranSiap = S.cfg.pembayaran && S.cfg.pembayaran.siap;

    body.innerHTML =
      '<form id="st-form" novalidate>' +
        '<h2 id="st-judul">Form pembelian</h2>' +
        '<p class="muted">' + esc(p.nama) + ' — ' + esc(v.nama) + ' × ' + qty + '</p>' +
        '<div class="st-field"><label for="f-nama">Nama penerima</label><input id="f-nama" name="nama" type="text" autocomplete="name" maxlength="100" required><span class="galat" data-g="nama"></span></div>' +
        '<div class="st-field"><label for="f-alamat">Alamat lengkap</label><textarea id="f-alamat" name="alamat" rows="3" autocomplete="street-address" maxlength="400" placeholder="Jalan, nomor, RT/RW, kelurahan, kecamatan, kota/kabupaten, provinsi" required></textarea><span class="galat" data-g="alamat"></span></div>' +
        '<div class="st-baris">' +
          '<div class="st-field"><label for="f-pos">Kode pos</label><input id="f-pos" name="kodePos" type="text" inputmode="numeric" maxlength="5" autocomplete="postal-code" required><span class="galat" data-g="kodePos"></span></div>' +
          '<div class="st-field"><label for="f-wa">Nomor telepon (WhatsApp)</label><input id="f-wa" name="telepon" type="tel" autocomplete="tel" maxlength="20" placeholder="08xxxxxxxxxx" required><span class="galat" data-g="telepon"></span></div>' +
        '</div>' +
        '<div class="st-field"><label for="f-email">Email (bukti pembelian dikirim ke sini)</label><input id="f-email" name="email" type="email" autocomplete="email" maxlength="254" required><span class="galat" data-g="email"></span></div>' +
        '<div class="st-field"><label for="f-catatan">Catatan untuk penjual (opsional)</label><input id="f-catatan" name="catatan" type="text" maxlength="200"></div>' +
        '<fieldset class="st-kirim"><legend>Metode pengiriman</legend>' +
          '<div id="st-ongkir"><p class="muted">Isi kode pos 5 digit untuk melihat pilihan kurir dan ongkir.</p></div>' +
          '<span class="galat" data-g="pengiriman"></span>' +
        '</fieldset>' +
        '<div class="st-rincian" id="st-rincian" aria-live="polite"></div>' +
        (pembayaranSiap ? '' : '<p class="galat">Pembayaran belum aktif. Coba lagi nanti.</p>') +
        '<p class="galat" id="st-galat" role="alert"></p>' +
        '<div class="bk-dlg-aksi"><button class="btn" type="button" id="st-kembali">← Kembali</button><button class="btn pink" type="submit" id="st-bayar" disabled>Bayar sekarang</button></div>' +
      '</form>';

    var form = $('#st-form');
    segarkanRincian();

    $('#st-kembali').addEventListener('click', function () { bukaDetail(p.id); });

    $('#f-pos').addEventListener('input', function (e) {
      e.target.value = e.target.value.replace(/\D/g, '').slice(0, 5);
      clearTimeout(timerPos);
      pilihan = null;
      if (e.target.value.length < 5) {
        $('#st-ongkir').innerHTML = '<p class="muted">Isi kode pos 5 digit untuk melihat pilihan kurir dan ongkir.</p>';
        return segarkanRincian();
      }
      timerPos = setTimeout(cekOngkir, 350);
      S.timers.push(timerPos);
    });

    async function cekOngkir() {
      var pos = $('#f-pos').value;
      if (!/^\d{5}$/.test(pos)) return;
      $('#st-ongkir').innerHTML = '<p class="muted">Menghitung ongkir…</p>';
      try {
        var d = await api('POST', '/api/store/shipping/rates', { kodePos: pos, items: [{ varianId: v.id, qty: qty }] });
        if (pos !== $('#f-pos').value) return; // kode pos berubah saat menunggu
        opsiOngkir = d.opsi;
        if (!opsiOngkir.length) { $('#st-ongkir').innerHTML = '<p class="galat">Belum ada layanan pengiriman ke kode pos ini.</p>'; return segarkanRincian(); }
        var kelompok = {};
        opsiOngkir.forEach(function (o) { (kelompok[o.tipe] = kelompok[o.tipe] || []).push(o); });
        $('#st-ongkir').innerHTML =
          (d.mode === 'perkiraan' ? '<p class="muted">Tarif perkiraan (mode uji).</p>' : '') +
          '<p class="muted">Berat paket ±' + (d.beratGram >= 1000 ? (d.beratGram / 1000).toFixed(1).replace('.', ',') + ' kg' : d.beratGram + ' g') + '</p>' +
          ['reguler', 'hemat', 'ekspres', 'kargo'].filter(function (t) { return kelompok[t]; }).map(function (t) {
            return '<div class="st-grup"><h3>' + NAMA_TIPE[t] + '</h3>' + kelompok[t].map(function (o) {
              var kode = o.kurirKode + '|' + o.layananKode;
              return '<label class="st-kurir"><input type="radio" name="kurir" value="' + esc(kode) + '"><span class="nm"><b>' + esc(o.kurirNama) + '</b> ' + esc(o.layananNama) + '</span>' +
                '<span class="es">' + (o.estimasi ? 'Estimasi ' + esc(o.estimasi) : '') + '</span><span class="hg">' + rupiah(o.harga) + '</span></label>';
            }).join('') + '</div>';
          }).join('');
        [].forEach.call($('#st-ongkir').querySelectorAll('input[name="kurir"]'), function (r) {
          r.addEventListener('change', function () {
            var p2 = r.value.split('|');
            pilihan = opsiOngkir.filter(function (o) { return o.kurirKode === p2[0] && o.layananKode === p2[1]; })[0] || null;
            segarkanRincian();
          });
        });
        segarkanRincian();
      } catch (err) {
        $('#st-ongkir').innerHTML = '<p class="galat">' + esc(err.message) + '</p>';
        segarkanRincian();
      }
    }

    function segarkanRincian() {
      var ongkir = pilihan ? pilihan.harga : null;
      $('#st-rincian').innerHTML =
        '<table><tbody>' +
          '<tr><td>Harga barang (' + qty + ' × ' + rupiah(v.harga) + ')</td><td>' + rupiah(subtotal) + '</td></tr>' +
          '<tr><td>Ongkos kirim' + (pilihan ? ' (' + esc(pilihan.kurirNama) + ' ' + esc(pilihan.layananNama) + (pilihan.estimasi ? ', ' + esc(pilihan.estimasi) : '') + ')' : '') + '</td><td>' + (ongkir === null ? '—' : rupiah(ongkir)) + '</td></tr>' +
          '<tr><td>Biaya layanan aplikasi</td><td>' + rupiah(biayaLayanan) + '</td></tr>' +
          '<tr class="total"><td>Total bayar</td><td>' + (ongkir === null ? '—' : rupiah(subtotal + ongkir + biayaLayanan)) + '</td></tr>' +
        '</tbody></table>';
      $('#st-bayar').disabled = !pilihan || !pembayaranSiap || sedangBayar;
    }

    function tampilGalat(fields) {
      [].forEach.call(form.querySelectorAll('.galat[data-g]'), function (n) { n.textContent = ''; });
      Object.keys(fields || {}).forEach(function (k) { var n = form.querySelector('.galat[data-g="' + k + '"]'); if (n) n.textContent = fields[k]; });
    }

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (!pilihan || sedangBayar) return;
      sedangBayar = true; segarkanRincian();
      $('#st-galat').textContent = ''; tampilGalat({});
      var tombol = $('#st-bayar'); tombol.textContent = 'Memproses…';
      try {
        var f = form.elements;
        var h = await api('POST', '/api/store/checkout', {
          items: [{ varianId: v.id, qty: qty }],
          pembeli: { nama: f.nama.value, alamat: f.alamat.value, kodePos: f.kodePos.value, telepon: f.telepon.value, email: f.email.value, catatan: f.catatan.value },
          pengiriman: { kurirKode: pilihan.kurirKode, layananKode: pilihan.layananKode }
        });
        dlg.close();
        var tujuan = 'store.html?order=' + encodeURIComponent(h.kode) + '&t=' + encodeURIComponent(h.statusToken);
        await bukaSnap(h.snapToken, function () { App.navigate(tujuan); });
      } catch (err) {
        tampilGalat(err.fields);
        $('#st-galat').textContent = err.fields ? 'Periksa isian yang ditandai.' : err.message;
        if (err.code === 'STOK_HABIS') { /* stok berubah: muat ulang katalog di belakang */ api('GET', '/api/store/products').then(function (d) { if (S) S.produk = d; }).catch(function () {}); }
      } finally {
        sedangBayar = false; tombol.textContent = 'Bayar sekarang'; segarkanRincian();
      }
    });
    if (!dlg.open) dlg.showModal();
  }

  /* ---------- Midtrans Snap ---------- */
  var janjiSnap = null;
  function muatSnap() {
    var p = S.cfg.pembayaran;
    if (!p || !p.siap) return Promise.reject(new Error('Pembayaran belum aktif'));
    if (window.snap) return Promise.resolve(window.snap);
    if (!janjiSnap) {
      janjiSnap = new Promise(function (ok, gagal) {
        var t = document.createElement('script');
        t.src = p.snapJsUrl;
        t.setAttribute('data-client-key', p.clientKey); // CLIENT KEY (boleh publik) dari CMS
        t.onload = function () { window.snap ? ok(window.snap) : gagal(new Error('Snap tidak termuat')); };
        t.onerror = function () { janjiSnap = null; gagal(new Error('Jendela pembayaran gagal dimuat')); };
        document.head.appendChild(t);
      });
    }
    return janjiSnap;
  }
  async function bukaSnap(token, setelah) {
    var snap = await muatSnap();
    snap.pay(token, { onSuccess: setelah, onPending: setelah, onError: setelah, onClose: setelah });
  }

  /* ---------- status pesanan ---------- */
  var IKON_STATUS = { menunggu_pembayaran: '⏳', dibayar: '✅', diproses: '📦', dikirim: '🚚', selesai: '🎉', batal: '✖', kedaluwarsa: '⌛' };
  async function tampilStatus(kode, token, percobaan) {
    var saya = S, root = $('#store-root');
    try {
      var d = await api('GET', '/api/store/orders/' + encodeURIComponent(kode) + '?token=' + encodeURIComponent(token));
      if (!saya || !saya.diPasang) return;
      root.innerHTML =
        '<div class="card st-status still"><h2>' + (IKON_STATUS[d.status] || '') + ' ' + esc(d.statusNama) + '</h2>' +
        '<p>Kode pesanan: <b>' + esc(d.kode) + '</b></p>' +
        (d.status === 'dibayar' ? '<p>Terima kasih! Pembayaranmu sudah kami terima. Bukti pembelian dikirim ke emailmu.</p>' : '') +
        (d.status === 'menunggu_pembayaran' ? '<p>Pembayaran belum selesai. Selesaikan sebelum ' + esc(new Date(d.kedaluwarsaPada).toLocaleString('id-ID')) + '.</p>' : '') +
        (d.pengiriman.resi ? '<p>Nomor resi ' + esc(d.pengiriman.kurir) + ': <b>' + esc(d.pengiriman.resi) + '</b></p>' : '') +
        '<table class="st-tabel"><tbody>' + d.items.map(function (i) { return '<tr><td>' + esc(i.produk) + ' (' + esc(i.varian) + ') × ' + i.qty + '</td><td>' + rupiah(i.harga * i.qty) + '</td></tr>'; }).join('') +
          '<tr><td>Subtotal</td><td>' + rupiah(d.rincian.subtotal) + '</td></tr>' +
          '<tr><td>Ongkir (' + esc(d.pengiriman.kurir) + ' ' + esc(d.pengiriman.layanan) + (d.pengiriman.estimasi ? ', ' + esc(d.pengiriman.estimasi) : '') + ')</td><td>' + rupiah(d.rincian.ongkir) + '</td></tr>' +
          '<tr><td>Biaya layanan aplikasi</td><td>' + rupiah(d.rincian.biayaLayanan) + '</td></tr>' +
          '<tr class="total"><td>Total</td><td>' + rupiah(d.rincian.total) + '</td></tr></tbody></table>' +
        '<div class="bk-dlg-aksi">' + (d.snapToken ? '<button class="btn pink" type="button" id="st-lanjut">Lanjutkan pembayaran</button>' : '') +
          '<a class="btn" href="store.html">← Kembali ke Store</a></div></div>';
      var lanjut = $('#st-lanjut');
      if (lanjut) lanjut.addEventListener('click', function () { bukaSnap(d.snapToken, function () { tampilStatus(kode, token, 0); }).catch(function (e) { alert(e.message); }); });
      // status "menunggu": cek berkala sebentar (webhook Midtrans butuh beberapa detik)
      if (d.status === 'menunggu_pembayaran' && (percobaan || 0) < 24) {
        var t = setTimeout(function () { tampilStatus(kode, token, (percobaan || 0) + 1); }, 5000);
        saya.timers.push(t);
      }
    } catch (err) {
      if (!saya || !saya.diPasang) return;
      root.innerHTML = '<div class="card st-status still"><h2>Pesanan tidak ditemukan</h2><p>Tautan pesanan tidak valid atau sudah tidak berlaku.</p><a class="btn" href="store.html">← Kembali ke Store</a></div>';
    }
  }

  window.FreakuensiPages.store = { mount: mount, unmount: unmount };
  if (window.FreakuensiBooted && window.FreakuensiApp && window.FreakuensiApp.halaman() === 'store') mount();
})();
