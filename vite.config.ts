import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  // CRITICAL FIX: Inject the API key directly so process.env.API_KEY is available in the browser
  define: {
    'process.env.API_KEY': JSON.stringify("AIzaSyAzNy4pc4cig_HVPHhvcA7WB5JU3WsCYWQ")
  },
  server: {
    host: '0.0.0.0', // Explicitly bind to all interfaces
    strictPort: true, 
    port: 5173,
  }
});