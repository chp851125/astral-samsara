import { existsSync, readdirSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

/** 建置時列出已放入的圖片，缺圖時直接用占位，不發出 404 請求 */
const art = ['cards', 'enemies', 'bg'].flatMap((dir) => {
  const path = `public/${dir}`;
  return existsSync(path)
    ? readdirSync(path)
        .filter((f) => f.endsWith('.webp'))
        .map((f) => `${dir}/${f}`)
    : [];
});

export default defineConfig({
  base: '/astral-samsara/',
  define: { __ART__: JSON.stringify(art) },
  plugins: [react()],
});
