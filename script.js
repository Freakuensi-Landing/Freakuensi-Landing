(window.KARYA_READY || Promise.resolve()).then(function () {
  'use strict';

  var D = window.KARYA || {};
  var page = document.body.dataset.page || 'home';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var PAGES = [
    ['buku', 'Buku'],
    ['musik', 'Track'],
    ['artwork', 'Art Work'],
    ['store', 'Store'],
    ['Narasi', 'Narasi'],
    ['partnership', 'Partnership'],
    ['akun', 'Akun']
  ];

  /* ---------- util ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function html(str) {
    var t = document.createElement('template');
    t.innerHTML = str.trim();
    return t.content.firstChild;
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function tgl(iso) {
    var d = new Date(iso);
    return isNaN(d) ? '' : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  }
  // Hanya tautan http(s) yang boleh dipakai sebagai href/src (cegah javascript: dsb.)
  function aman(u) { return typeof u === 'string' && /^https?:\/\//i.test(u) ? u : ''; }
  var SC_HOSTS = { 'soundcloud.com': 1, 'www.soundcloud.com': 1, 'm.soundcloud.com': 1, 'on.soundcloud.com': 1 };
  function scEmbed(u, otomatis) {
    var x;
    try { x = new URL(u); } catch (e) { return ''; }
    if (x.protocol !== 'https:' || !SC_HOSTS[x.hostname]) return '';
    return 'https://w.soundcloud.com/player/?url=' + encodeURIComponent(u) +
      '&color=%23ee5a9c&hide_related=true&show_comments=false&show_reposts=false&show_teaser=false' +
      (otomatis ? '&auto_play=true&visual=false&show_user=false' : '&auto_play=false&visual=true&show_user=true');
  }
  // Alamat CMS (diatur di data.js). Gambar & berkas dari CMS dipanggil lewat alamat ini.
  var API_BASE = (window.FREAKUENSI_API_BASE || '').replace(/\/+$/, '');
  function apiUrl(path) { return typeof path === 'string' && path.charAt(0) === '/' ? API_BASE + path : aman(path); }
  function stiker(x) { return x && x.contoh ? '<span class="contoh">contoh</span>' : ''; }
  function tombol(x, label, cls) {
    return x && aman(x.tautan)
      ? '<a class="btn ' + (cls || '') + '" href="' + esc(aman(x.tautan)) + '" target="_blank" rel="noreferrer">' + label + '</a>'
      : '';
  }

  /* ---------- ikon doodle ---------- */
  var S = 'stroke="#12191f" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"';
  var ICONS = {
    Narasi:
      '<svg viewBox="0 0 100 100" aria-hidden="true"><g ' + S + '>' +
      '<path d="M20 80 L28 58 L66 20 L80 34 L42 72Z" fill="#ffc83d"/>' +
      '<path d="M20 80 L28 58 L42 72Z" fill="#fff4d6"/>' +
      '<path d="M66 20 L72 14 Q76 11 80 15 L86 21 Q89 26 85 29 L80 34Z" fill="#ee5a9c"/>' +
      '<path d="M12 91 q8 -9 16 0 t16 0 t16 0 t16 0" fill="none"/></g></svg>',
    buku:
      '<svg viewBox="0 0 100 100" aria-hidden="true"><g ' + S + '>' +
      '<path d="M8 28 Q29 18 50 30 L50 86 Q29 74 8 84Z" fill="#fff4d6"/>' +
      '<path d="M92 28 Q71 18 50 30 L50 86 Q71 74 92 84Z" fill="#ee5a9c"/>' +
      '<path d="M18 44 Q29 40 40 46 M18 58 Q29 54 40 60" fill="none"/>' +
      '<path d="M60 46 Q71 40 82 44" fill="none"/>' +
      '<path d="M72 6 l3 7 7 1 -5 5 1 7 -6 -4 -6 4 1 -7 -5 -5 7 -1z" fill="#ffc83d"/></g></svg>',
    musik:
      '<svg viewBox="0 0 100 100" aria-hidden="true"><g ' + S + '>' +
      '<path d="M38 70 V22 L82 12 V60" fill="none"/>' +
      '<path d="M38 22 L82 12 V30 L38 40Z" fill="#ffc83d"/>' +
      '<ellipse cx="28" cy="72" rx="13" ry="11" fill="#6cc9ea"/>' +
      '<ellipse cx="72" cy="62" rx="13" ry="11" fill="#6cc9ea"/>' +
      '<path d="M10 92 q8 -8 16 0 t16 0" fill="none"/></g></svg>',
    store:
      '<svg viewBox="0 0 100 100" aria-hidden="true"><g ' + S + '>' +
      '<path d="M26 30 L26 20 Q26 12 50 12 Q74 12 74 20 L74 30 M18 88 L82 88 L74 30 L26 30Z" fill="#ffc83d"/>' +
      '<circle cx="40" cy="46" r="5" fill="#ee5a9c"/>' +
      '<circle cx="60" cy="46" r="5" fill="#6cc9ea"/>' +
      '<path d="M34 54 L66 54 M38 60 L62 60" fill="none"/></g></svg>',
    project:
      '<svg viewBox="0 0 100 100" aria-hidden="true"><g ' + S + '>' +
      '<path d="M40 70 Q50 94 60 70Z" fill="#f58a2b"/>' +
      '<path d="M30 54 L14 74 L32 68Z" fill="#ee5a9c"/>' +
      '<path d="M70 54 L86 74 L68 68Z" fill="#ee5a9c"/>' +
      '<path d="M50 8 Q76 30 70 66 L30 66 Q24 30 50 8Z" fill="#fff4d6"/>' +
      '<circle cx="50" cy="38" r="9" fill="#6cc9ea"/></g></svg>',
    partnership:
      '<svg viewBox="0 0 100 100" aria-hidden="true"><g ' + S + '>' +
      '<path d="M6 92 Q6 52 32 52 Q58 52 58 92Z" fill="#ffc83d"/>' +
      '<circle cx="32" cy="33" r="14" fill="#fff4d6"/>' +
      '<path d="M42 94 Q42 58 68 58 Q94 58 94 94Z" fill="#ee5a9c"/>' +
      '<circle cx="68" cy="39" r="14" fill="#fff4d6"/>' +
      '<circle cx="27.5" cy="31.5" r="1.8" fill="#12191f" stroke="none"/><circle cx="36.5" cy="31.5" r="1.8" fill="#12191f" stroke="none"/>' +
      '<circle cx="63.5" cy="37.5" r="1.8" fill="#12191f" stroke="none"/><circle cx="72.5" cy="37.5" r="1.8" fill="#12191f" stroke="none"/>' +
      '<path d="M27 37 q5 5 10 0 M63 43 q5 5 10 0" fill="none" stroke-width="3"/></g></svg>',
    akun:
      '<svg viewBox="0 0 100 100" aria-hidden="true"><g ' + S + '>' +
      '<path d="M14 94 Q14 58 50 58 Q86 58 86 94Z" fill="#6cc9ea"/>' +
      '<circle cx="50" cy="32" r="20" fill="#ffc83d"/>' +
      '<circle cx="43" cy="30" r="2.4" fill="#12191f" stroke="none"/><circle cx="57" cy="30" r="2.4" fill="#12191f" stroke="none"/>' +
      '<path d="M42 40 q8 8 16 0" fill="none" stroke-width="3"/>' +
      '<path d="M78 12 l2.5 6 6 .8 -4.5 4.2 1.2 6 -5.2 -3 -5.2 3 1.2 -6 -4.5 -4.2 6 -.8z" fill="#ee5a9c"/></g></svg>',
    artwork:
      '<svg viewBox="0 0 100 100" aria-hidden="true"><g ' + S + '>' +
      '<rect x="10" y="16" width="80" height="66" rx="8" fill="#fff4d6"/>' +
      '<path d="M10 72 L34 46 L52 64 L66 52 L90 74 L90 74 Q90 82 82 82 L18 82 Q10 82 10 74Z" fill="#86dcae"/>' +
      '<circle cx="70" cy="34" r="9" fill="#ffc83d"/>' +
      '<path d="M22 92 q8 -8 16 0 t16 0 t16 0" fill="none"/></g></svg>'
  };
  var SPIRAL =
    '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17" fill="#ffc83d" stroke="#12191f" stroke-width="3"/>' +
    '<path d="M20 20 m0 0 a3 3 0 1 1 3 3 a6 6 0 1 1 -6 -6 a9 9 0 1 1 9 9" fill="none" stroke="#12191f" stroke-width="2.6" stroke-linecap="round"/></svg>';

  /* ---------- header & footer ---------- */
  function buildChrome() {
    var links = PAGES.map(function (p) {
      var cur = p[0] === page ? ' aria-current="page"' : '';
      var file = fileHalaman(p[0]) || (p[0] + '.html');
      return '<a href="' + file + '"' + cur + '>' + p[1] + '</a>';
    }).join('');

    document.body.prepend(html(
      '<header class="bar">' +
        '<a class="mark" href="index.html" aria-label="Freakuensi, ke beranda">' + SPIRAL + 'Freakuensi</a>' +
        '<button class="burger" aria-expanded="false" aria-controls="nav" aria-label="Buka menu"><span></span><span></span><span></span></button>' +
        '<nav class="nav" id="nav" aria-label="Navigasi utama">' + links + '</nav>' +
      '</header>'
    ));
    document.body.prepend(html('<a class="skip" href="#main">Lewati ke isi halaman</a>'));
    document.body.prepend(html('<div class="bg" aria-hidden="true"></div>'));

    var sc = aman(D.profil && D.profil.soundcloud);
    document.body.appendChild(html(
      '<footer class="foot">' +
        '<a class="mark" href="index.html">' + SPIRAL + 'Freakuensi</a>' +
        '<span>© ' + new Date().getFullYear() + ' Freakuensi</span>' +
        '<nav aria-label="Tautan bawah">' +
          (sc ? '<a href="' + esc(sc) + '" target="_blank" rel="noreferrer">SoundCloud ↗</a>' : '') +
          '<a href="#main">Kembali ke atas ↑</a>' +
        '</nav>' +
      '</footer>'
    ));

    var burger = $('.burger'), nav = $('#nav');
    burger.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? 'Tutup menu' : 'Buka menu');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('open')) { burger.click(); burger.focus(); }
    });
  }

  /* ---------- huruf judul "die-cut" ---------- */
  var DIE_COLORS = ['#ffc83d', '#ee5a9c', '#6cc9ea', '#86dcae', '#f58a2b'];
  var DIE_ROT = [-5, 3, -2, 6, -4, 2, -6, 4];
  function die(el) {
    var label = el.textContent.replace(/\s+/g, ' ').trim();
    el.setAttribute('aria-label', label);
    var n = 0, out = '';
    el.childNodes.forEach(function (node) {
      if (node.nodeType === 3) {
        node.textContent.split('').forEach(function (ch) {
          if (ch === ' ') { out += '<span class="gap" aria-hidden="true"></span>'; return; }
          if (!ch.trim()) return;
          out += '<span aria-hidden="true" style="--c:' + DIE_COLORS[n % DIE_COLORS.length] + ';--r:' + DIE_ROT[n % DIE_ROT.length] + 'deg">' + esc(ch) + '</span>';
          n++;
        });
      } else if (node.nodeName === 'BR') {
        out += '<br>';
      }
    });
    el.innerHTML = out;
    el.addEventListener('pointerover', function (e) {
      var s = e.target.closest('span:not(.gap)');
      if (!s || s.classList.contains('hop')) return;
      s.classList.add('hop');
      setTimeout(function () { s.classList.remove('hop'); }, 600);
    });
  }

  /* ---------- render per halaman ---------- */
  function renderHome() {
    var counts = {
      Narasi: (D.Narasi || []).length + ' Narasi',
      buku: (D.buku || []).length + ' buku',
      musik: (D.musik || []).length + ' rilisan',
      artwork: (D.artwork || []).length + ' karya',
      store: D.toko && D.toko.jumlah ? D.toko.jumlah + ' produk' : 'Coming soon',
      project: (D.project || []).length + ' project',
      partnership: (D.partnership || []).length + ' mitra'
    };
    var desc = {
      Narasi: 'Esai, berisi keresahan para penulis.',
      buku: 'Buku, zine, dan naskah rekomendasi atau karya para kolaborator!',
      musik: 'semua boleh mendengar!, kirim link mixing lagu soundclound lo ke email freakuensi@tutamail.com atau dm instagram @freakuensi.svg.',
      artwork: 'Gambar dan lukisan digital dari para kolaborator.',
      store: 'Store Freakuensi sedang disiapkan. Nanti ada karya fisik, merch, dan hal lain yang bisa lo bawa pulang.',
      project: 'Hal-hal yang sedang dibangun. baik secara mandiri atau kolektif!',
      partnership: 'warga jaga warga, warga bantu warga. always!.'
    };
    if (D.toko && D.toko.jumlah) desc.store = 'Merch, kopi, kaset, dan vinyl yang bisa kamu bawa pulang.';
    var host = $('#rooms');
    var HOME_PAGES = [];
    HOME_PAGES.forEach(function (p) {
      var a = html(
        '<a class="card room pop" href="' + (fileHalaman(p[0]) || (p[0] + '.html')) + '">' +
          ICONS[p[0]] +
          '<h3>' + p[1] + '</h3>' +
          '<p>' + desc[p[0]] + '</p>' +
          '<span class="pill">' + counts[p[0]] + '</span>' +
        '</a>'
      );
      host.appendChild(a);
    });
    renderDaftarLagu();
  }

  // Beranda: deretan Art Work (di bawah "kolektif", sebelum menu)
  function renderStripArt() {
    var strip = $('#art-strip'), sec = $('#art-section'), art = D.artwork || [];
    if (!strip || !sec) return;
    if (!art.length) { sec.hidden = true; return; }
    strip.innerHTML = '<div class="art-row">' + art.slice(0, 6).map(function (a, i) {
      return '<a class="art-tile pop" style="--i:' + i + '" href="artwork.html?k=' + i + '" aria-label="Lihat karya ' + esc(a.judul) + '">' +
        '<img src="' + esc(apiUrl(a.mini)) + '" alt="' + esc(a.judul) + '" loading="lazy" decoding="async"></a>';
    }).join('') + '</div>' +
      '<a class="btn art-semua" href="artwork.html">Lihat semua Art Work →</a>';
    sec.hidden = false;
  }

  // Beranda: daftar lagu (judul saja, tanpa gambar). Klik judul untuk memutar.
  var lepasDaftarLagu = null;
  function renderDaftarLagu() {
    var wadah = $('#daftar-lagu'), P = window.FreakuensiPlayer;
    if (!wadah) return;
    if (!P || !P.queue.length) { wadah.hidden = true; return; }
    wadah.innerHTML = '<div class="card daftar-lagu still"><h2>Daftar putar</h2>' +
      '<ol class="lagu-list">' + P.queue.map(function (l, i) {
        return '<li><button type="button" class="lagu-item" data-i="' + i + '"><span class="no">' + (i + 1) + '</span><span class="jd">' + esc(l.judul) + '</span><span class="eq" aria-hidden="true"><i></i><i></i><i></i></span></button></li>';
      }).join('') + '</ol></div>';
    wadah.hidden = false;
    wadah.addEventListener('click', function (e) {
      var b = e.target.closest('.lagu-item');
      if (b) P.putar(Number(b.dataset.i));
    });
    function tandai(st) {
      [].forEach.call(wadah.querySelectorAll('.lagu-item'), function (b) {
        var aktif = Number(b.dataset.i) === st.idx;
        b.classList.toggle('aktif', aktif);
        b.classList.toggle('memutar', aktif && st.state === 'playing');
        b.setAttribute('aria-current', aktif ? 'true' : 'false');
      });
    }
    if (lepasDaftarLagu) lepasDaftarLagu();
    lepasDaftarLagu = P.subscribe(tandai);
  }

  function renderNarasi() {
    var data = D.Narasi || [];
    var host = $('#list'), empty = $('#empty'), q = $('#cari'), chipsHost = $('#chips');
    var kinds = ['Semua'];
    data.forEach(function (x) { if (kinds.indexOf(x.jenis) < 0) kinds.push(x.jenis); });
    var active = 'Semua';

    chipsHost.innerHTML = kinds.map(function (k) {
      return '<button class="chip" type="button" aria-pressed="' + (k === 'Semua') + '" data-k="' + esc(k) + '">' + esc(k) + '</button>';
    }).join('');

    var tone = { Esai: 'sun', Puisi: 'pink', Catatan: 'sky' };
    host.innerHTML = data.map(function (x) {
      return '<article class="card pop" data-k="' + esc(x.jenis) + '">' + stiker(x) +
        '<div class="meta"><span class="pill ' + (tone[x.jenis] || 'mint') + '">' + esc(x.jenis) + '</span><span>' + tgl(x.tanggal) + '</span></div>' +
        '<h3>' + esc(x.judul) + '</h3><p>' + esc(x.ringkas) + '</p>' + tombol(x, 'Support!') + '</article>';
    }).join('');

    var cards = [].slice.call(host.children);
    function apply() {
      var term = q.value.trim().toLowerCase(), shown = 0;
      cards.forEach(function (c) {
        var ok = (active === 'Semua' || c.dataset.k === active) && c.textContent.toLowerCase().indexOf(term) > -1;
        c.hidden = !ok;
        if (ok) shown++;
      });
      empty.hidden = shown > 0;
    }
    chipsHost.addEventListener('click', function (e) {
      var b = e.target.closest('.chip');
      if (!b) return;
      active = b.dataset.k;
      [].forEach.call(chipsHost.children, function (c) { c.setAttribute('aria-pressed', String(c === b)); });
      apply();
    });
    q.addEventListener('input', apply);
  }

  /* ---------- Buku: katalog (cari, kategori, urutkan, detail) ---------- */
  var STATUS_TONE = { 'Terbit': 'mint', 'Sedang ditulis': 'sun', 'Segera': 'sky' };
  var PER_HALAMAN = 12;
  var LABEL_HAK = { domain_publik: 'Domain publik', lisensi_terbuka: 'Lisensi terbuka', izin_penulis: 'Seizin penulis/pemegang hak', karya_sendiri: 'Karya sendiri' };
  var urlBaca = function (b) { return 'baca.html?slug=' + encodeURIComponent(b.slug); };

  function sampulDoodle(x, kelas) {
    return '<div class="' + kelas + ' doodle" data-w="' + esc(x.warna || 'sun') + '"><b>' + esc(x.judul) + '</b>' +
      '<svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="17" fill="#fff" stroke="#12191f" stroke-width="3.5"/><circle cx="24" cy="23" r="7" fill="#12191f"/></svg>' +
      '<small>' + esc(x.penulis || (D.profil && D.profil.nama) || '') + '</small></div>';
  }
  function sampul(x, kelas) {
    var src = aman(x.sampul);
    if (!src) return sampulDoodle(x, kelas);
    return '<div class="' + kelas + '" data-w="' + esc(x.warna || 'sun') + '"><img src="' + esc(src) + '" alt="Sampul ' + esc(x.judul) + '" loading="lazy" referrerpolicy="no-referrer"></div>';
  }
  // Kalau gambar sampul gagal dimuat, kembali ke sampul doodle
  function pasangFallbackSampul(root, daftar) {
    [].forEach.call(root.querySelectorAll('.bk-cover img, .bk-dlg-cover img'), function (img) {
      img.addEventListener('error', function () {
        var wadah = img.parentNode, i = Number(wadah.closest('[data-i]').dataset.i);
        wadah.outerHTML = sampulDoodle(daftar[i], wadah.className.split(' ')[0]);
      }, { once: true });
    });
  }

  function renderBuku() {
    var semua = (D.buku || []).map(function (b, i) { b._i = i; return b; });
    var rak = $('#rak'), cari = $('#bk-cari'), urut = $('#bk-urut'), status = $('#bk-status');
    var chips = $('#bk-kat'), hitung = $('#bk-count'), kosong = $('#bk-empty'), lagi = $('#bk-more'), dlg = $('#bk-dlg');
    var kategoriAktif = 'Semua', tampil = PER_HALAMAN, terakhirDibuka = null;

    var kategori = ['Semua'];
    semua.forEach(function (b) { if (b.kategori && kategori.indexOf(b.kategori) < 0) kategori.push(b.kategori); });
    chips.hidden = kategori.length < 2;
    chips.innerHTML = kategori.map(function (k) {
      return '<button class="chip" type="button" aria-pressed="' + (k === 'Semua') + '" data-k="' + esc(k) + '">' + esc(k) + '</button>';
    }).join('');

    function daftarTersaring() {
      var q = cari.value.trim().toLowerCase();
      var hasil = semua.filter(function (b) {
        if (kategoriAktif !== 'Semua' && b.kategori !== kategoriAktif) return false;
        if (status.value && b.status !== status.value) return false;
        return !q || [b.judul, b.penulis, b.kategori, b.ringkas, b.tahun].join(' ').toLowerCase().indexOf(q) > -1;
      });
      if (urut.value === 'az') hasil.sort(function (a, b) { return String(a.judul).localeCompare(b.judul, 'id'); });
      if (urut.value === 'baru') hasil.sort(function (a, b) { return (Number(b.tahun) || 0) - (Number(a.tahun) || 0) || a._i - b._i; });
      return hasil;
    }

    function gambar() {
      var hasil = daftarTersaring(), potong = hasil.slice(0, tampil);
      rak.innerHTML = potong.map(function (b, n) {
        return '<article class="bk pop" data-i="' + b._i + '" style="--i:' + (n % PER_HALAMAN) + '">' + stiker(b) +
          '<button class="bk-open" type="button" aria-label="Lihat detail buku ' + esc(b.judul) + '">' +
            sampul(b, 'bk-cover') + '<span class="pill ' + (STATUS_TONE[b.status] || 'mint') + ' bk-status">' + esc(b.status) + '</span>' +
          '</button>' +
          '<div class="bk-info"><h3>' + esc(b.judul) + '</h3>' +
            (b.penulis ? '<p class="bk-by">' + esc(b.penulis) + '</p>' : '') +
            '<div class="meta">' + (b.kategori ? '<span class="pill">' + esc(b.kategori) + '</span>' : '') + (b.tahun ? '<span>' + esc(b.tahun) + '</span>' : '') + '</div>' +
            (b.bisa_dibaca && b.slug ? '<a class="btn small bk-baca" href="' + esc(urlBaca(b)) + '">Baca</a>' : '') +
          '</div></article>';
      }).join('');
      pasangFallbackSampul(rak, semua);
      hitung.textContent = hasil.length === semua.length
        ? semua.length + ' buku'
        : hasil.length + ' dari ' + semua.length + ' buku';
      kosong.hidden = hasil.length > 0;
      var sisa = hasil.length - potong.length;
      lagi.hidden = sisa <= 0;
      lagi.textContent = 'Tampilkan ' + Math.min(sisa, PER_HALAMAN) + ' buku lagi';
    }

    function buka(i) {
      var b = semua[i];
      $('#bk-dlg-body').innerHTML =
        '<div class="bk-dlg-grid" data-i="' + b._i + '">' + sampul(b, 'bk-dlg-cover') +
        '<div><div class="meta"><span class="pill ' + (STATUS_TONE[b.status] || 'mint') + '">' + esc(b.status) + '</span>' +
          (b.kategori ? '<span class="pill">' + esc(b.kategori) + '</span>' : '') + (b.tahun ? '<span>' + esc(b.tahun) + '</span>' : '') + '</div>' +
        '<h2 id="bk-dlg-judul">' + esc(b.judul) + '</h2>' +
        (b.penulis ? '<p class="bk-by">oleh ' + esc(b.penulis) + '</p>' : '') +
        '<p>' + (esc(b.ringkas) || 'Belum ada sinopsis.') + '</p>' +
        (b.bisa_dibaca ? '<p class="bk-info-baca">' + (b.jumlah_kata ? esc(b.jumlah_kata.toLocaleString('id-ID')) + ' kata · ±' + Math.max(1, Math.round(b.jumlah_kata / 200)) + ' menit baca' : '') +
          (b.hak_cipta && LABEL_HAK[b.hak_cipta] ? '<br>Hak cipta: ' + esc(LABEL_HAK[b.hak_cipta]) : '') +
          (b.sumber ? '<br>Sumber: ' + esc(b.sumber) : '') + (b.lisensi ? '<br>Lisensi: ' + esc(b.lisensi) : '') + '</p>' : '') +
        '<div class="bk-dlg-aksi">' + (b.bisa_dibaca && b.slug ? '<a class="btn pink" href="' + esc(urlBaca(b)) + '">Baca sekarang</a>' : tombol(b, 'Baca / lihat buku')) + '<button class="btn" type="button" data-tutup>Tutup</button></div></div></div>';
      pasangFallbackSampul($('#bk-dlg-body'), semua);
      dlg.showModal();
    }

    rak.addEventListener('click', function (e) {
      var tombolBuka = e.target.closest('.bk-open');
      if (!tombolBuka) return;
      terakhirDibuka = tombolBuka;
      buka(Number(tombolBuka.closest('[data-i]').dataset.i));
    });
    dlg.addEventListener('click', function (e) {
      if (e.target === dlg || e.target.closest('[data-tutup]')) dlg.close(); // klik latar atau tombol Tutup
    });
    dlg.addEventListener('close', function () { if (terakhirDibuka) terakhirDibuka.focus(); });

    chips.addEventListener('click', function (e) {
      var b = e.target.closest('.chip');
      if (!b) return;
      kategoriAktif = b.dataset.k;
      tampil = PER_HALAMAN;
      [].forEach.call(chips.children, function (c) { c.setAttribute('aria-pressed', String(c === b)); });
      gambar();
    });
    [cari, urut, status].forEach(function (el_) {
      el_.addEventListener('input', function () { tampil = PER_HALAMAN; gambar(); });
    });
    lagi.addEventListener('click', function () { tampil += PER_HALAMAN; gambar(); });
    gambar();
    // tautan langsung ke satu buku: buku.html?b=<slug>
    var langsung = new URLSearchParams(location.search).get('b');
    if (langsung) {
      var ix = semua.findIndex(function (x) { return x.slug === langsung; });
      if (ix > -1) buka(ix);
    }
  }

  /* ---------- Art Work: galeri + jendela besar ---------- */
  function tautanIg(a) {
    return a.instagram && /^[A-Za-z0-9._]{1,30}$/.test(a.instagram)
      ? 'https://www.instagram.com/' + encodeURIComponent(a.instagram) + '/' : '';
  }
  function renderArtwork() {
    var daftar = D.artwork || [], rak = $('#rak-art'), kosong = $('#art-kosong'), dlg = $('#art-dlg');
    if (!daftar.length) { rak.hidden = true; kosong.hidden = false; return; }
    kosong.hidden = true;
    rak.innerHTML = daftar.map(function (a, i) {
      var ig = tautanIg(a);
      var rasio = a.lebar && a.tinggi ? ' style="--i:' + (i % 12) + ';--ar:' + a.lebar + '/' + a.tinggi + '"' : ' style="--i:' + (i % 12) + '"';
      return '<figure class="art pop"' + rasio + '>' +
        '<button class="art-open" type="button" data-i="' + i + '" aria-label="Perbesar karya ' + esc(a.judul) + '">' +
          '<img src="' + esc(apiUrl(a.mini)) + '" alt="' + esc(a.judul) + (a.pencipta ? ', oleh ' + esc(a.pencipta) : '') + '" loading="lazy" decoding="async"></button>' +
        '<figcaption><b>' + esc(a.judul) + '</b>' + (a.pencipta ? '<span>' + esc(a.pencipta) + '</span>' : '') +
          (ig ? '<a class="ig" href="' + esc(ig) + '" target="_blank" rel="noreferrer noopener">@' + esc(a.instagram) + '</a>' : '') + '</figcaption></figure>';
    }).join('');

    var terakhir = null;
    function buka(i) {
      var a = daftar[i], ig = tautanIg(a);
      $('#art-dlg-body').innerHTML =
        '<div class="art-dlg-grid"><img class="art-besar" src="' + esc(apiUrl(a.gambar)) + '" alt="' + esc(a.judul) + '">' +
        '<div><h2 id="art-dlg-judul">' + esc(a.judul) + '</h2>' +
        (a.pencipta ? '<p class="bk-by">oleh ' + esc(a.pencipta) + (a.tahun ? ' · ' + esc(a.tahun) : '') + '</p>' : (a.tahun ? '<p class="bk-by">' + esc(a.tahun) + '</p>' : '')) +
        (a.deskripsi ? '<p>' + esc(a.deskripsi) + '</p>' : '') +
        '<div class="bk-dlg-aksi">' + (ig ? '<a class="btn pink" href="' + esc(ig) + '" target="_blank" rel="noreferrer noopener">Instagram @' + esc(a.instagram) + ' ↗</a>' : '') +
        '<button class="btn" type="button" data-tutup>Tutup</button></div></div></div>';
      dlg.showModal();
    }
    rak.addEventListener('click', function (e) {
      var b = e.target.closest('.art-open');
      if (!b) return;
      terakhir = b; buka(Number(b.dataset.i));
    });
    dlg.addEventListener('click', function (e) { if (e.target === dlg || e.target.closest('[data-tutup]')) dlg.close(); });
    dlg.addEventListener('close', function () { if (terakhir) terakhir.focus(); });
    var k = new URLSearchParams(location.search).get('k');
    if (k !== null && /^\d+$/.test(k) && daftar[Number(k)]) buka(Number(k));
  }

  var lepasEmbed = null;
  function renderTrack() {
    if (lepasEmbed) { lepasEmbed(); lepasEmbed = null; }
    var p = D.profil || {};
    var sc = aman(p.soundcloud);
    var btn = $('#sc-btn');
    if (sc) btn.href = sc; else btn.hidden = true;

    // Pemutar halaman memakai profil SoundCloud; kalau kosong, lagu pertama dari daftar putar
    var kartu = $('.player'), frame = kartu && $('iframe', kartu);
    var embed = scEmbed(p.soundcloud, false) || scEmbed(p.lagu_beranda, false);
    if (frame) {
      if (embed) {
        frame.src = embed; frame.title = 'Pemutar SoundCloud';
        // supaya dua pemutar tidak berbunyi bersamaan: saat satu diputar, yang lain dijeda
        var P = window.FreakuensiPlayer;
        if (P) {
          P.siapApi().then(function (SC) {
            var w = SC.Widget(frame);
            w.bind(SC.Widget.Events.PLAY, function () { P.jedaOtomatis(); });
            lepasEmbed = P.subscribe(function (st) { if (st.state === 'playing') w.pause(); });
          }).catch(function () {});
        }
      } else { kartu.hidden = true; }
    }

    $('#list').innerHTML = (D.musik || []).map(function (x) {
      return '<article class="card pop">' + stiker(x) +
        '<div class="meta"><span class="pill sky">' + esc(x.jenis) + '</span><span>' + esc(x.tahun) + '</span></div>' +
        '<h3>' + esc(x.judul) + '</h3><p>' + esc(x.ringkas) + '</p>' + tombol(x, 'kirim pesan') + '</article>';
    }).join('');
  }

  function renderProject() {
    $('#list').innerHTML = (D.project || []).map(function (x) {
      return '<article class="card pop">' + stiker(x) +
        '<div class="meta"><span class="pill orange">' + esc(x.peran) + '</span><span>' + esc(x.tahun) + '</span></div>' +
        '<h3>' + esc(x.nama) + '</h3><p>' + esc(x.ringkas) + '</p>' +
        '<div class="tags">' + (x.tag || []).map(function (t) { return '<span class="pill">' + esc(t) + '</span>'; }).join('') + '</div>' +
        tombol(x, 'Lihat project') + '</article>';
    }).join('');
  }

  function renderPartnership() {
    $('#list').innerHTML = (D.partnership || []).map(function (x) {
      return '<article class="card partner pop">' + stiker(x) +
        '<div class="logo" data-w="' + esc(x.warna || 'sun') + '" aria-hidden="true">' + (aman(x.gambar) ? '<img src="' + esc(aman(x.gambar)) + '" alt="Logo ' + esc(x.nama || x.bentuk || 'mitra') + '">' : esc((x.nama || '?').charAt(0))) + '</div>' +
        '<div><div class="meta"><span class="pill pink">' + esc(x.bentuk) + '</span></div>' +
        '<h3>' + esc(x.nama) + '</h3><p>' + esc(x.ringkas) + '</p>' + tombol(x, 'Kunjungi') + '</div></article>';
    }).join('');
    $('#chips-big').innerHTML = (D.kolaborasi || []).map(function (k) { return '<span>' + esc(k) + '</span>'; }).join('');

    var p = D.profil || {}, row = $('#cta-row');
    var out = '';
    if (/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(p.email || '')) out += '<a class="btn" href="mailto:' + esc(p.email) + '">Email</a>';
    if (aman(p.soundcloud)) out += '<a class="btn pink" href="' + esc(aman(p.soundcloud)) + '" target="_blank" rel="noreferrer">Sapa lewat SoundCloud ↗</a>';
    row.innerHTML = out;
  }

  /* ---------- interaksi: mata maskot ---------- */
  function setupMascot() {
    var m = $('#mascot');
    if (!m) return;
    var eyes = [].slice.call(m.querySelectorAll('.eye'));
    var bubble = $('.bubble', m);
    var lastMove = 0;

    function look(x, y) {
      eyes.forEach(function (e) {
        var r = e.getBoundingClientRect();
        var dx = x - (r.left + r.width / 2), dy = y - (r.top + r.height / 2);
        var d = Math.hypot(dx, dy) || 1, max = r.width * 0.2, k = Math.min(d, max) / d;
        e.style.setProperty('--px', (dx * k).toFixed(1) + 'px');
        e.style.setProperty('--py', (dy * k).toFixed(1) + 'px');
      });
    }
    if (window.__mascotCleanup) window.__mascotCleanup();
    function onMove(e) { lastMove = Date.now(); look(e.clientX, e.clientY); }
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerdown', onMove);
    var idle = setInterval(function () {
      if (Date.now() - lastMove > 2800) look(rand(0, innerWidth), rand(0, innerHeight));
    }, 1700);
    window.__mascotCleanup = function () {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onMove);
      clearInterval(idle);
    };

    var lines = ['@freakuensi.svg', 'freakuensi.', 'warga jaga warga, warga bantu warga. always!', 'stop tapping me, you freak!.', 'kolektif!', 'never let insecure loser drain you!'];
    var t;
    function say(text, ms) {
      bubble.textContent = text;
      bubble.classList.add('show');
      clearTimeout(t);
      t = setTimeout(function () { bubble.classList.remove('show'); }, ms || 2300);
    }
    m.addEventListener('click', function (e) {
      m.classList.remove('talk'); void m.offsetWidth; m.classList.add('talk');
      say(pick(lines));
      var r = m.getBoundingClientRect();
      for (var i = 0; i < 5; i++) burst(r.left + r.width / 2, r.top + r.height * 0.55, 1);
    });
    m.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); m.click(); }
    });
    if (!reduce) setTimeout(function () { say('Tap me!', 2800); }, 1200);
  }

  /* ---------- interaksi: percikan saat klik ---------- */
  var SHAPES = [
    'M12 1 L15 9 L23 9 L17 14 L19 22 L12 17 L5 22 L7 14 L1 9 L9 9Z',
    'M12 1 C12 8 16 12 23 12 C16 12 12 16 12 23 C12 16 8 12 1 12 C8 12 12 8 12 1Z',
    'M9 18 V5 L20 3 V16 M9 18 a3 3 0 1 1 -3 -3 a3 3 0 0 1 3 3 M20 16 a3 3 0 1 1 -3 -3 a3 3 0 0 1 3 3',
    'M2 12 q3 -8 6 0 t6 0 t6 0',
    'M12 12 m0 0 a2 2 0 1 1 2 2 a4 4 0 1 1 -4 -4 a6 6 0 1 1 6 6'
  ];
  var SPARK_COLORS = ['#ffc83d', '#ee5a9c', '#6cc9ea', '#86dcae', '#f58a2b', '#fff4d6'];
  var lastBurst = 0;

  function burst(x, y, count) {
    if (reduce) return;
    for (var i = 0; i < count; i++) {
      var idx = Math.floor(Math.random() * SHAPES.length);
      var line = idx === 3 || idx === 2 || idx === 4;
      var el = html(
        '<svg class="spark" viewBox="0 0 24 24" aria-hidden="true"><path d="' + SHAPES[idx] + '" ' +
        'fill="' + (line ? 'none' : pick(SPARK_COLORS)) + '" stroke="' + (line ? pick(SPARK_COLORS) : '#12191f') + '" ' +
        'stroke-width="' + (line ? 3.2 : 1.8) + '" stroke-linejoin="round" stroke-linecap="round"/></svg>'
      );
      document.body.appendChild(el);
      var a = rand(0, Math.PI * 2), dist = rand(50, 130), s = rand(0.8, 1.7);
      var x0 = x - 15, y0 = y - 15;
      el.animate([
        { transform: 'translate(' + x0 + 'px,' + y0 + 'px) scale(.2) rotate(0deg)', opacity: 1 },
        { transform: 'translate(' + (x0 + Math.cos(a) * dist) + 'px,' + (y0 + Math.sin(a) * dist - 20) + 'px) scale(' + s + ') rotate(' + rand(-200, 200) + 'deg)', opacity: 1, offset: 0.55 },
        { transform: 'translate(' + (x0 + Math.cos(a) * dist * 1.15) + 'px,' + (y0 + Math.sin(a) * dist * 1.15 + 40) + 'px) scale(' + s * 0.8 + ') rotate(' + rand(-260, 260) + 'deg)', opacity: 0 }
      ], { duration: rand(750, 1100), easing: 'cubic-bezier(.2,.8,.3,1)' }).onfinish = function () { this.effect.target.remove(); };
    }
  }
  function setupSparks() {
    window.addEventListener('pointerdown', function (e) {
      var now = Date.now();
      if (now - lastBurst < 110) return;
      lastBurst = now;
      burst(e.clientX, e.clientY, 7);
    });
  }

  /* ---------- Pemutar Track global: daftar lagu dari CMS ----------
     • Satu pemutar untuk seluruh situs. Pindah menu atau membuka pembaca buku TIDAK menghentikannya
       (halaman diganti lewat router di bawah, pemutarnya tidak ikut dimuat ulang).
     • Berhenti hanya saat pengunjung menekan jeda atau stop. Pilihan itu diingat di browser.
     • Suara otomatis sering DIBLOKIR browser sampai ada sentuhan pertama. Kalau diblokir, tombol berdenyut
       dan Track mulai pada sentuhan/klik/tombol pertama di halaman mana saja. */
  var PREF_TRACK = 'freakuensi:Track';
  var KUNCI_IDX = 'freakuensi:lagu-idx';

  function bacaPref() { try { return localStorage.getItem(PREF_TRACK); } catch (e) { return null; } }
  function tulisPref(v) { try { if (v) localStorage.setItem(PREF_TRACK, v); else localStorage.removeItem(PREF_TRACK); } catch (e) { /* abaikan */ } }

  var apiSC = null;
  function muatApiSC() {
    if (apiSC) return apiSC;
    apiSC = new Promise(function (res, rej) {
      if (window.SC && window.SC.Widget) return res(window.SC);
      var tag = document.createElement('script');
      tag.src = 'https://w.soundcloud.com/player/api.js';
      tag.onload = function () { res(window.SC); };
      tag.onerror = function () { apiSC = null; rej(new Error('API SoundCloud tidak termuat')); };
      document.head.appendChild(tag);
    });
    return apiSC;
  }

  function setupPlayer() {
    var daftar = (D.lagu || []).map(function (l) { return { judul: String(l.nama || l.judul || '').trim(), url: aman(l.url) }; })
      .filter(function (l) { return l.url && scEmbed(l.url, false); });
    if (!daftar.length) {
      // CMS lama: hanya satu lagu beranda
      var tunggal = aman(D.profil && D.profil.lagu_beranda);
      if (tunggal && scEmbed(tunggal, false)) daftar = [{ judul: '', url: tunggal }];
    }
    if (!daftar.length) return; // tidak ada lagu di CMS = tidak ada Track

    var idx = 0;
    try { idx = Math.min(daftar.length - 1, Math.max(0, parseInt(sessionStorage.getItem(KUNCI_IDX), 10) || 0)); } catch (e) { idx = 0; }
    var pref = bacaPref();                    // 'paused' | 'stopped' | null
    var inginMain = !pref;
    var dock = html(
      '<aside class="dock" data-state="loading" aria-label="Pemutar Track">' +
        '<div class="dock-vinyl" aria-hidden="true"></div>' +
        '<div class="dock-info">' +
          '<span class="dock-hint"><span class="dock-state">Memuat lagu…</span> · <a class="dock-sc" href="' + esc(daftar[idx].url) + '" target="_blank" rel="noreferrer">SoundCloud ↗</a></span>' +
          '<span class="dock-title" aria-live="polite"></span>' +
        '</div>' +
        '<div class="dock-ctrl" role="group" aria-label="Kontrol Track">' +
          '<button type="button" class="dock-mini dock-prev" aria-label="Lagu sebelumnya" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5 V19 M19 5 L8 12 L19 19Z" fill="#12191f" stroke="#12191f" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/></svg></button>' +
          '<button type="button" class="dock-btn" aria-label="Putar Track">' +
            '<svg class="i-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4 L20 12 L7 20Z" fill="#12191f" stroke="#12191f" stroke-width="2" stroke-linejoin="round"/></svg>' +
            '<svg class="i-pause" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4 V20 M17 4 V20" stroke="#12191f" stroke-width="4.5" stroke-linecap="round"/></svg>' +
          '</button>' +
          '<button type="button" class="dock-mini dock-next" aria-label="Lagu berikutnya" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 5 V19 M5 5 L16 12 L5 19Z" fill="#12191f" stroke="#12191f" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/></svg></button>' +
          '<button type="button" class="dock-mini dock-stop" aria-label="Berhenti" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" fill="#12191f" stroke="#12191f" stroke-width="2"/></svg></button>' +
          '<button type="button" class="dock-mini dock-ukuran" aria-label="Perkecil pemutar" aria-expanded="true">' +
            '<svg class="i-kecil" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" stroke="#12191f" stroke-width="3.2" stroke-linecap="round"/></svg>' +
            '<svg class="i-besar" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9V5h4M15 5h4v4M19 15v4h-4M9 19H5v-4" fill="none" stroke="#12191f" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
          '</button>' +
        '</div>' +
      '</aside>'
    );
    var teksStatus = $('.dock-state', dock), judul = $('.dock-title', dock), linkSc = $('.dock-sc', dock);
    var btn = $('.dock-btn', dock), btnPrev = $('.dock-prev', dock), btnNext = $('.dock-next', dock), btnStop = $('.dock-stop', dock);
    var btnUkuran = $('.dock-ukuran', dock);

    // Perkecil / perbesar (minimize / maximize). Pilihan pengunjung diingat; di HP kecil mulai dalam keadaan kecil.
    var KUNCI_MINI = 'freakuensi:dock-mini';
    var mini = (function () { try { var v = localStorage.getItem(KUNCI_MINI); if (v === '1') return true; if (v === '0') return false; } catch (e) { /* abaikan */ } return window.innerWidth <= 560; })();
    var miniSementara = null; // keadaan sebelum diperkecil otomatis (mis. saat membaca buku)
    function terapkanMini(v) {
      mini = v;
      dock.dataset.mini = String(v);
      btnUkuran.setAttribute('aria-label', v ? 'Perbesar pemutar' : 'Perkecil pemutar');
      btnUkuran.setAttribute('aria-expanded', String(!v));
    }
    function aturMini(v, sementara) {
      if (sementara) { if (miniSementara === null) miniSementara = mini; }
      else { miniSementara = null; try { localStorage.setItem(KUNCI_MINI, v ? '1' : '0'); } catch (e) { /* abaikan */ } }
      terapkanMini(v);
    }
    function pulihMini() { if (miniSementara !== null) { var v = miniSementara; miniSementara = null; terapkanMini(v); } }
    terapkanMini(mini);
    btnUkuran.addEventListener('click', function () { aturMini(!mini, false); });
    document.body.appendChild(dock);
    document.body.classList.add('has-dock');

    var frame = document.createElement('iframe');
    frame.className = 'sc-frame';
    frame.title = 'Pemutar SoundCloud (Track latar)';
    frame.allow = 'autoplay';
    frame.tabIndex = -1;
    frame.setAttribute('aria-hidden', 'true');
    frame.src = scEmbed(daftar[idx].url, inginMain);
    document.body.appendChild(frame);

    var widget = null, siap = false, sedangMain = false, sentuhanDini = false, timerBlokir = null, galatBeruntun = 0;
    var pendengar = [];
    var LABEL = { loading: 'Memuat lagu…', playing: 'Sedang diputar', paused: 'Dijeda', stopped: 'Berhenti', blocked: 'Ketuk untuk memutar', error: 'Lagu tidak bisa diputar' };

    function status() { return { idx: idx, state: dock.dataset.state }; }
    function beri() { pendengar.slice().forEach(function (f) { f(status()); }); }
    function atur(state) {
      dock.dataset.state = state;
      teksStatus.textContent = LABEL[state];
      btn.setAttribute('aria-label', state === 'playing' ? 'Jeda Track' : 'Putar Track');
      beri();
    }
    function tampilJudul(dariWidget) {
      var l = daftar[idx];
      judul.textContent = l.judul || dariWidget || '';
      linkSc.href = l.url;
    }
    function perbaruiJudul() {
      if (daftar[idx].judul) return tampilJudul();
      widget.getCurrentSound(function (snd) {
        if (snd && snd.title) tampilJudul(snd.title + (snd.user && snd.user.username ? ' — ' + snd.user.username : ''));
      });
    }
    function aktifkanKontrol(on) { [btnPrev, btnNext, btnStop].forEach(function (b) { b.disabled = !on; }); btnPrev.disabled = btnNext.disabled = !on || daftar.length < 2; }

    function muatLagu(i, putar) {
      idx = (i + daftar.length) % daftar.length;
      try { sessionStorage.setItem(KUNCI_IDX, String(idx)); } catch (e) { /* abaikan */ }
      tampilJudul();
      atur('loading');
      beri();
      if (!siap) return;
      widget.load(daftar[idx].url, {
        auto_play: !!putar, visual: false, hide_related: true, show_comments: false, show_user: false, show_reposts: false, show_teaser: false,
        callback: function () {
          widget.setVolume(70);
          perbaruiJudul();
          if (putar) { widget.play(); } else { atur(pref === 'stopped' ? 'stopped' : 'paused'); }
        }
      });
    }

    var lewatBatas = setTimeout(function () { if (!siap) atur('error'); }, 9000);
    tampilJudul();

    muatApiSC().then(function (SC) {
      widget = SC.Widget(frame);
      var E = SC.Widget.Events;
      widget.bind(E.READY, function () {
        siap = true;
        clearTimeout(lewatBatas);
        widget.setVolume(70);
        aktifkanKontrol(true);
        perbaruiJudul();
        if (!inginMain) { atur(pref === 'stopped' ? 'stopped' : 'paused'); return; }
        atur('loading');
        widget.play();
        // kalau beberapa saat kemudian belum berbunyi, berarti diblokir browser
        timerBlokir = setTimeout(function () { if (!sedangMain) atur('blocked'); }, sentuhanDini ? 4000 : 2200);
      });
      widget.bind(E.PLAY, function () {
        sedangMain = true; galatBeruntun = 0; clearTimeout(timerBlokir); atur('playing'); perbaruiJudul();
      });
      widget.bind(E.PAUSE, function () { sedangMain = false; if (dock.dataset.state === 'playing') atur('paused'); });
      widget.bind(E.ERROR, function () {
        galatBeruntun++;
        if (daftar.length > 1 && galatBeruntun < daftar.length) muatLagu(idx + 1, inginMain); else atur('error');
      });
      widget.bind(E.FINISH, function () {
        // lagu habis: lanjut ke lagu berikutnya; daftar habis kembali ke awal; lagu tunggal diulang
        if (daftar.length > 1) muatLagu(idx + 1, true); else { widget.seekTo(0); widget.play(); }
      });
    }).catch(function () {
      clearTimeout(lewatBatas); dock.remove(); frame.remove(); document.body.classList.remove('has-dock');
    });

    // ---- kontrol pengunjung (pilihan eksplisit, diingat) ----
    function putarSekarang() { inginMain = true; pref = null; tulisPref(null); if (siap) widget.play(); }
    function jeda() { inginMain = false; pref = 'paused'; tulisPref('paused'); if (siap) widget.pause(); }
    function stop() {
      if (!siap) return;
      inginMain = false; pref = 'stopped'; tulisPref('stopped');
      atur('stopped'); widget.pause(); widget.seekTo(0);
    }
    btn.addEventListener('click', function () {
      if (!siap) return;
      if (dock.dataset.state === 'stopped') { widget.seekTo(0); }
      if (sedangMain) jeda(); else putarSekarang();
    });
    btnNext.addEventListener('click', function () { inginMain = true; pref = null; tulisPref(null); muatLagu(idx + 1, true); });
    btnPrev.addEventListener('click', function () { inginMain = true; pref = null; tulisPref(null); muatLagu(idx - 1, true); });
    btnStop.addEventListener('click', stop);

    // Sentuhan pertama di mana saja membuka izin suara dari browser
    function sentuhan(e) {
      if (dock.contains(e.target) || !inginMain || sedangMain) return;
      if (!siap) { sentuhanDini = true; return; }
      widget.play();
    }
    ['pointerdown', 'keydown'].forEach(function (ev) { window.addEventListener(ev, sentuhan, { passive: true }); });

    window.FreakuensiPlayer = {
      queue: daftar,
      status: status,
      siapApi: muatApiSC,
      subscribe: function (fn) {
        pendengar.push(fn); fn(status());
        return function () { var k = pendengar.indexOf(fn); if (k > -1) pendengar.splice(k, 1); };
      },
      // klik judul di daftar: lagu lain → putar; lagu yang sama → jeda/putar
      putar: function (i) {
        if (!siap) return;
        if (i === idx) { if (sedangMain) jeda(); else putarSekarang(); return; }
        inginMain = true; pref = null; tulisPref(null); muatLagu(i, true);
      },
      // dipakai pemutar lain di halaman (embed SoundCloud) agar tidak berbunyi bersamaan
      jedaOtomatis: function () { if (siap && sedangMain) { inginMain = false; widget.pause(); } },
      mini: aturMini,
      pulihMini: pulihMini
    };
  }

  /* ---------- background bergeser halus mengikuti kursor ---------- */
  function setupParallax() {
    if (reduce) return;
    var bg = $('.bg');
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      var x = (e.clientX / innerWidth - 0.5) * -26, y = (e.clientY / innerHeight - 0.5) * -18;
      bg.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
    });
  }

  /* ---------- rute client-side (SPA): #main diganti, pemutar Track + header bertahan ----------
     Pindah menu memakai pushState + swap #main, bukan memuat ulang halaman, jadi lagu tetap berputar
     (termasuk saat membuka pembaca buku). Kalau navigasi gagal, otomatis jatuh ke pemuatan biasa. */
  var routes = {
    home: renderHome, Narasi: renderNarasi, buku: renderBuku, musik: renderTrack,
    artwork: renderArtwork, project: renderProject, partnership: renderPartnership
  };
  var HALAMAN = {
    'index.html': 'home', 'Narasi.html': 'Narasi', 'buku.html': 'buku', 'Track.html': 'musik', 'artwork.html': 'artwork',
    'store.html': 'store', 'project.html': 'project', 'partnership.html': 'partnership', 'baca.html': 'baca',
    'akun.html': 'akun'
  };
  function kunciDariUrl(u) {
    var f = u.pathname.split('/').pop() || 'index.html';
    return Object.prototype.hasOwnProperty.call(HALAMAN, f) ? HALAMAN[f] : null;
  }
  function fileHalaman(pk) {
    return Object.keys(HALAMAN).filter(function (f) { return HALAMAN[f] === pk; })[0];
  }
  var cacheHalaman = {}, dockSiap = false, menavigasi = false;

  function updateNav(pk) {
    [].forEach.call($('#nav').querySelectorAll('a'), function (a) {
      var k = kunciDariUrl(new URL(a.getAttribute('href'), location.href));
      if (k === pk) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }

  function halamanPlugin(pk) { return window.FreakuensiPages && window.FreakuensiPages[pk]; }
  function lepasHalaman(pk) {
    if (lepasDaftarLagu) { lepasDaftarLagu(); lepasDaftarLagu = null; }
    if (lepasEmbed) { lepasEmbed(); lepasEmbed = null; }
    var P = halamanPlugin(pk);
    if (P && P.unmount) { try { P.unmount(); } catch (e) { console.warn(e); } }
  }

  // (re)pasang isi halaman setelah DOM #main berubah (SPA) atau pertama kali load
  function pasangHalaman(pk) {
    var ssr = $('#ssr-content'); if (ssr) ssr.remove(); // salinan teks untuk crawler/tanpa-JS; UI sebenarnya dirender di sini
    page = pk;
    document.body.dataset.page = pk;
    updateNav(pk);
    [].forEach.call(document.querySelectorAll('.die'), die);
    var tIcon = $('[data-icon]');
    if (tIcon && ICONS[tIcon.dataset.icon]) tIcon.outerHTML = ICONS[tIcon.dataset.icon];
    [].forEach.call(document.querySelectorAll('.grid, .rooms'), function (g) {
      [].forEach.call(g.children, function (c, i) { c.style.setProperty('--i', i); });
    });
    if (routes[pk]) routes[pk]();
    var P = halamanPlugin(pk);          // halaman dengan skrip sendiri: baca.js, store.js
    if (P && P.mount) P.mount();
    setupMascot();                      // bersihkan listener lama, init ulang kalau ada maskot
    if (!dockSiap) { setupPlayer(); dockSiap = true; } // pemutar dibuat sekali, tetap di body
    if (window.FreakuensiPlayer && $('#daftar-lagu') && !lepasDaftarLagu) renderDaftarLagu();
  }

  function muatSkrip(daftarSrc) {
    return daftarSrc.reduce(function (rantai, src) {
      return rantai.then(function () {
        if ([].some.call(document.scripts, function (sc) { return sc.getAttribute('src') === src; })) return null;
        return new Promise(function (ok, gagal) {
          var t = document.createElement('script');
          t.src = src; t.async = false;
          t.onload = ok; t.onerror = function () { gagal(new Error('Gagal memuat ' + src)); };
          document.head.appendChild(t);
        });
      });
    }, Promise.resolve());
  }

  async function navigate(url, opsi) {
    opsi = opsi || {};
    var pk = kunciDariUrl(url);
    if (!pk) { location.href = url.href; return; }
    if (menavigasi) return;
    menavigasi = true;
    try {
      var file = fileHalaman(pk);
      if (!cacheHalaman[file]) {
        var res = await fetch(file, { cache: 'no-store' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        cacheHalaman[file] = await res.text();
      }
      var doc = new DOMParser().parseFromString(cacheHalaman[file], 'text/html');
      var mainBaru = doc.querySelector('#main'), lama = $('#main');
      if (!mainBaru || !lama) throw new Error('Halaman tidak punya #main');
      var srcSkrip = [].map.call(doc.querySelectorAll('script[data-page-script]'), function (sc) { return sc.getAttribute('src'); });
      var cssHalaman = [].map.call(doc.querySelectorAll('link[data-page-style]'), function (l) { return l.getAttribute('href'); });
      cssHalaman.forEach(function (href) {
        if (!document.querySelector('link[href="' + href + '"]')) {
          var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.appendChild(l);
        }
      });
      await muatSkrip(srcSkrip); // muat dulu agar kalau gagal, halaman lama tidak rusak

      lepasHalaman(page);
      var judulBaru = doc.querySelector('title');
      if (judulBaru) document.title = judulBaru.textContent;
      var desc = doc.querySelector('meta[name="description"]'), metaDesc = document.querySelector('meta[name="description"]');
      if (desc && metaDesc) metaDesc.content = desc.content;
      lama.parentNode.replaceChild(document.importNode(mainBaru, true), lama);
      var alamat = url.pathname + url.search + url.hash;
      if (opsi.popstate) { /* URL sudah diubah browser */ }
      else if (opsi.ganti) history.replaceState({ page: pk }, '', alamat);
      else history.pushState({ page: pk }, '', alamat);
      pasangHalaman(pk);
      if (!opsi.popstate) window.scrollTo(0, 0);
      var m = $('#main'); if (m) { m.setAttribute('tabindex', '-1'); m.focus({ preventScroll: true }); }
    } catch (err) {
      console.warn('[Freakuensi] navigasi SPA gagal, memuat ulang halaman:', err && err.message);
      location.href = url.href; // jatuh ke pemuatan biasa
    } finally {
      menavigasi = false;
    }
  }

  // Layar penuh bawaan browser (Fullscreen API). iPhone tidak mendukung; tata letak pembaca tetap memenuhi layar.
  function masukLayarPenuhBaca() {
    var el = document.documentElement;
    if (document.fullscreenElement || document.webkitFullscreenElement) return;
    try { var r = (el.requestFullscreen || el.webkitRequestFullscreen || function () {}).call(el); if (r && r.catch) r.catch(function () {}); } catch (e) { /* diblokir */ }
  }

  // klik tautan internal → SPA (jangan full reload, biar pemutar Track bertahan)
  document.body.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest('a[href]');
    if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
    var url;
    try { url = new URL(a.href, location.href); } catch (err) { return; }
    if (url.origin !== location.origin || !kunciDariUrl(url)) return;
    if (url.pathname === location.pathname && url.search === location.search && url.hash) return; // lompat ke #bagian
    e.preventDefault();
    if (kunciDariUrl(url) === 'baca') masukLayarPenuhBaca(); // "langsung full satu layar" saat Baca diklik
    var nav = $('#nav'), burger = $('.burger');
    if (nav && nav.classList.contains('open') && burger) burger.click();
    navigate(url);
  });
  window.addEventListener('popstate', function () { navigate(new URL(location.href), { popstate: true }); });

  // Bantuan untuk skrip halaman (baca.js, store.js)
  window.FreakuensiApp = {
    get D() { return D; }, esc: esc, aman: aman, apiUrl: apiUrl, html: html, $: $, ICONS: ICONS, tgl: tgl,
    apiBase: function () { return API_BASE; },
    navigate: function (href) { return navigate(new URL(href, location.href)); },
    halaman: function () { return page; },
    percikan: function (x, y, n) { burst(x, y, n || 6); }
  };
  window.FreakuensiPages = window.FreakuensiPages || {};

  /* ---------- auto logout pembaca idle 3 jam ---------- */
  (function () {
    var IDLE_MS = 3 * 60 * 60 * 1000;
    var timer = null;
    function logoutIdle() {
      try {
        var t = localStorage.getItem('freakuensi:akun:token');
        if (!t) return;
        localStorage.removeItem('freakuensi:akun:token');
        if (localStorage.getItem('freakuensi:pembaca') === t) localStorage.removeItem('freakuensi:pembaca');
      } catch (e) { /* diblokir */ }
      location.reload();
    }
    function reset() {
      if (timer) clearTimeout(timer);
      try { if (localStorage.getItem('freakuensi:akun:token')) timer = setTimeout(logoutIdle, IDLE_MS); }
      catch (e) { /* diblokir */ }
    }
    ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'].forEach(function (ev) {
      document.addEventListener(ev, reset, { passive: true });
    });
    reset();
  })();

  /* ---------- mulai ---------- */
  buildChrome();
  muatSkrip(['stats.js']).catch(function () { /* statistik opsional: situs tetap jalan tanpanya */ });
  history.replaceState({ page: page }, '', location.pathname + location.search + location.hash);
  pasangHalaman(page);
  window.FreakuensiBooted = true;
  setupSparks();
  setupParallax();
});
