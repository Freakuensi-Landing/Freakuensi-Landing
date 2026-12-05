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
