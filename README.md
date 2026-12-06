# Landing Frekuensi (Vite, multi-halaman)

Situs statis. Seluruh isi (Narasi, buku, musik, project, partnership, store) diambil dari backend lewat
`GET <VITE_API_BASE>/api/public/karya`. Tidak ada data tiruan di dalam kode: yang tampil adalah isi database.

## Lokal
```
npm install
npm run dev        # memakai http://localhost:4000 (jalankan ../Backend lebih dulu)
```

## Deploy (Vercel atau Cloudflare Pages)
Root Directory `Landing`, build `npm run build`, output `dist`.
Variabel build **wajib**: `VITE_API_BASE=https://freakuensidb.vercel.app` (alamat backend, tanpa garis miring di akhir).
Build sengaja gagal bila variabel ini kosong. Domain Landing harus masuk `CORS_ORIGINS` di backend.

Bila backend lambat, pengunjung yang pernah datang melihat salinan terakhir dari browser. Pengunjung pertama
menunggu backend (maks. 10 detik); kalau tetap gagal, muncul pemberitahuan.

## Akun, statistik, dan SEO
- Menu: Buku, Track, Art Work, Store, Narasi, Partnership, **Akun**. Halaman Project tetap ada di `project.html` tetapi tidak di menu dan tidak diindeks.
- `akun.html` + `akun.js`: masuk dengan Google, pencapaian membaca, pesanan. Butuh `GOOGLE_CLIENT_ID` di Backend dan domain Landing terdaftar di Google ("Authorized JavaScript origins").
- `stats.js`: penghitung pengunjung/online di beranda (menghormati Do Not Track). `buku-plus.js`: progres di katalog buku.
- SEO: meta + Open Graph + JSON-LD per halaman, `og-image.png`, `sitemap.xml` dan salinan teks untuk crawler dibuat saat build (`scripts/prerender.cjs`), `robots.txt` menutup halaman akun/baca, `vercel.json` mengatur cache dan header.
- Build: `npm run build` butuh `VITE_API_BASE`. Bila `npm install` gagal mengunduh Chromium (puppeteer), pakai `PUPPETEER_SKIP_DOWNLOAD=1 npm install --ignore-scripts` (paket itu tidak dipakai saat build).
