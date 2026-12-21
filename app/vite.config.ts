import {defineConfig} from 'vite';
export default defineConfig({
  base:'./',
  build:{target:'es2022',chunkSizeWarningLimit:620,rollupOptions:{input:{game:'index.html',portrait:'portrait-studio.html'},output:{manualChunks:{'three-core':['three']}}}}
});
