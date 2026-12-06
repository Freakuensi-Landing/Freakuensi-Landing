/* Dijalankan setelah `vite build`.
   1) Menyisipkan salinan teks karya ke HTML (#ssr-content) untuk crawler & pembaca tanpa JavaScript.
      Salinan ini dibuang script.js begitu JS berjalan, jadi tidak muncul dobel di layar.
   2) Menambah data terstruktur JSON-LD (daftar buku & narasi) untuk hasil pencarian yang lebih kaya.
   3) Membuat sitemap.xml (halaman publik saja; akun, pembaca, dan halaman terima kasih tidak ikut). */
const fs = require('fs');

const BASE = 'https://freakuensi.vercel.app';
const API = (process.env.VITE_API_BASE || 'https://freakuensi-backend.vercel.app').replace(/\/+$/, '');
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const jsonLd = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;

(async () => {
  let d = {};
  try {
    const r = await fetch(`${API}/api/public/karya`, { signal: AbortSignal.timeout(15000) });
    if (r.ok) d = await r.json();
  } catch (e) { console.warn('fetch gagal:', e.message); }

  const art = (judul, isi) => `<article><h2>${esc(judul)}</h2>${isi ? `<p>${esc(isi)}</p>` : ''}</article>`;
  const narasi = d.Narasi || [], buku = d.buku || [], musik = d.musik || [], artwork = d.artwork || [], mitra = d.partnership || [];

  const konten = {
    'dist/index.html': '<h2>Freakuensi</h2><p>Kolektif. Media penyalur ekspresi.</p><nav><a href="buku.html">Buku</a> <a href="Track.html">Track</a> <a href="artwork.html">Art Work</a> <a href="store.html">Store</a> <a href="Narasi.html">Narasi</a> <a href="partnership.html">Partnership</a></nav>',
    'dist/Narasi.html': narasi.map((n) => art(n.judul, n.ringkas)).join(''),
    'dist/buku.html': buku.map((b) => art(b.judul, [b.penulis, b.tahun, b.ringkas].filter(Boolean).join(' · '))).join(''),
    'dist/Track.html': musik.map((m) => art(m.judul, [m.jenis, m.tahun].filter(Boolean).join(' · '))).join(''),
    'dist/artwork.html': artwork.map((a) => art(a.judul, a.pencipta ? `oleh ${a.pencipta}` : '')).join(''),
    'dist/partnership.html': mitra.map((p) => art(p.nama, p.bentuk)).join('')
  };

  const data = {
    'dist/buku.html': buku.length ? jsonLd({
      '@context': 'https://schema.org', '@type': 'ItemList', name: 'Buku Freakuensi',
      itemListElement: buku.map((b, i) => ({
        '@type': 'ListItem', position: i + 1,
        item: { '@type': 'Book', name: b.judul, ...(b.penulis ? { author: { '@type': 'Person', name: b.penulis } } : {}), ...(b.ringkas ? { description: b.ringkas } : {}), inLanguage: 'id', url: `${BASE}/buku.html?b=${encodeURIComponent(b.slug || '')}` }
      }))
    }) : '',
    'dist/Narasi.html': narasi.length ? jsonLd({
      '@context': 'https://schema.org', '@type': 'ItemList', name: 'Narasi Freakuensi',
      itemListElement: narasi.map((n, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': 'Article', headline: n.judul, ...(n.ringkas ? { description: n.ringkas } : {}), ...(n.tanggal ? { datePublished: n.tanggal } : {}), inLanguage: 'id' } }))
    }) : ''
  };

  for (const f of Object.keys(konten)) {
    if (!fs.existsSync(f)) continue;
    let h = fs.readFileSync(f, 'utf8');
    if (konten[f]) h = h.replace('</main>', `<div id="ssr-content">${konten[f]}</div></main>`);
    if (data[f]) h = h.replace('</head>', `${data[f]}\n</head>`);
    fs.writeFileSync(f, h);
  }

  const tgl = new Date().toISOString().slice(0, 10);
  const halaman = [['/', '1.0', 'daily'], ['/buku.html', '0.9', 'weekly'], ['/Narasi.html', '0.8', 'weekly'], ['/Track.html', '0.7', 'weekly'], ['/artwork.html', '0.7', 'weekly'], ['/store.html', '0.8', 'weekly'], ['/partnership.html', '0.5', 'monthly']];
  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    halaman.map(([p, prio, freq]) => `  <url><loc>${BASE}${p}</loc><lastmod>${tgl}</lastmod><changefreq>${freq}</changefreq><priority>${prio}</priority></url>`).join('\n') + '\n</urlset>\n';
  fs.writeFileSync('dist/sitemap.xml', xml);
  console.log('prerender selesai');
})();
