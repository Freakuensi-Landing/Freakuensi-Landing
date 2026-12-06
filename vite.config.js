import { defineConfig, loadEnv } from 'vite';
import { resolve } from 'node:path';
import { mkdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';

const pages = ['index', 'Narasi', 'buku', 'Track', 'artwork', 'store', 'project', 'partnership', 'baca', 'akun', 'terimakasih'];

// Skrip situs adalah skrip biasa (bukan modul) supaya situs tetap bisa dibuka langsung dari file.
// Vite tidak menyalinnya sendiri, jadi plugin ini menyalinnya ke dist saat build.
const skripBiasa = ['data.js', 'script.js', 'baca.js', 'store.js', 'stats.js', 'akun.js', 'buku-plus.js', 'assets/vendor/epub.min.js', 'assets/vendor/jszip.min.js'];

export default defineConfig(({ mode }) => {
  const apiBase = (loadEnv(mode, process.cwd(), 'VITE_').VITE_API_BASE || 'https://freakuensi-backend.vercel.app').replace(/\/+$/, '');
  return {
    plugins: [{
      name: 'salin-skrip-biasa',
      buildStart() {
        // Gagal keras: tanpa alamat backend, situs produksi akan memanggil localhost dan tampil kosong.

      },
      closeBundle() {
        mkdirSync('dist/assets/vendor', { recursive: true });
        skripBiasa.forEach((f) => copyFileSync(f, `dist/${f}`));
        const data = readFileSync('dist/data.js', 'utf8');
        if (data.includes("'__API_BASE__'")) writeFileSync('dist/data.js', data.replace("'__API_BASE__'", JSON.stringify(apiBase)));
      }
    }
    ],
    build: {
      rollupOptions: { input: Object.fromEntries(pages.map((p) => [p, resolve(__dirname, `${p}.html`)])) }
    }
  };
});
