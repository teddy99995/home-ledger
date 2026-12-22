import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const buildTimestamp = new Date();
const pad = (n) => String(n).padStart(2, '0');
const buildId = `${buildTimestamp.getUTCFullYear()}${pad(buildTimestamp.getUTCMonth() + 1)}${pad(
  buildTimestamp.getUTCDate()
)}-${pad(buildTimestamp.getUTCHours())}${pad(buildTimestamp.getUTCMinutes())}${pad(
  buildTimestamp.getUTCSeconds()
)}`;
const buildTimeISO = buildTimestamp.toISOString();

// 每次建置自動產出 version.json，供前端精準比對是否有新版本上線
const versionManifestPlugin = () => ({
  name: 'home-ledger-version-manifest',
  generateBundle() {
    this.emitFile({
      type: 'asset',
      fileName: 'version.json',
      source: JSON.stringify(
        {
          buildId,
          buildTime: buildTimeISO
        },
        null,
        2
      )
    });
  }
});

export default defineConfig({
  define: {
    __APP_BUILD_ID__: JSON.stringify(buildId),
    __APP_BUILD_TIME__: JSON.stringify(buildTimeISO)
  },
  plugins: [
    react(),
    versionManifestPlugin(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        navigateFallbackDenylist: [/^\/version\.json/]
      },
      devOptions: {
        enabled: false
      }
    })
  ],
  build: {
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/firebase')) return 'firebase';
          if (id.includes('node_modules/lucide-react')) return 'icons';
          if (id.includes('node_modules/react')) return 'react-vendor';
          if (id.includes('node_modules')) return 'vendor';
        }
      }
    }
  }
});