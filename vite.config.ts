import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      input: {
        home: 'index.html',
        smartshala: 'projects/smartshala/index.html',
        zopiqnow: 'projects/zopiqnow/index.html',
        aegislead: 'projects/aegislead/index.html',
      },
    },
  },
});
