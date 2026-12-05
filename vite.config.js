import { defineConfig, loadEnv } from 'vite';
import { resolve } from 'node:path';
import { mkdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';

const pages = ['index', 'Narasi', 'buku', 'Track', 'artwork', 'store', 'project', 'partnership', 'baca'];

// Skrip situs adalah skrip biasa (bukan modul) supaya situs tetap bisa dibuka langsung dari file.
// Vite tidak menyalinnya sendiri, jadi plugin ini menyalinnya ke dist saat build.
const skripBiasa = ['data.js', 'script.js', 'baca.js', 'store.js', 'assets/vendor/epub.min.js', 'assets/vendor/jszip.min.js'];

export default defineConfig(({ mode }) => {
  const apiBase = (loadEnv(mode, process.cwd(), 'VITE_').VITE_API_BASE || 'https://freakuensi-backend-a4s3s9qi2-putee.vercel.app').replace(/\/+$/, '');
  return {
    plugins: [{
      name: 'salin-skrip-biasa',
      buildStart() {
        // Gagal keras: tanpa alamat backend, situs produksi akan memanggil localhost dan tampil kosong.
        if (!/^https?:\/\/[^/]+/.test(apiBase)) {
          throw new Error('VITE_API_BASE belum diisi. Isi dengan alamat backend, mis. https://freakuensi-backend-a4s3s9qi2-putee.vercel.app/ (lihat .env.example).');
        }
      },
      closeBundle() {
        mkdirSync('dist/assets/vendor', { recursive: true });
        skripBiasa.forEach((f) => copyFileSync(f, `dist/${f}`));
        const data = readFileSync('dist/data.js', 'utf8');
        if (!data.includes("'__API_BASE__'")) throw new Error('Penanda __API_BASE__ tidak ditemukan di data.js');
        writeFileSync('dist/data.js', data.replace("'__API_BASE__'", JSON.stringify(apiBase)));
      }
    }],
    build: {
      rollupOptions: { input: Object.fromEntries(pages.map((p) => [p, resolve(__dirname, `${p}.html`)])) }
    }
  };
});
