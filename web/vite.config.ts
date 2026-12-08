import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Proxy: o front chama /api e o Vite repassa para a API (sem CORS em dev)
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:3333' } },
});
