import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import wasm from 'vite-plugin-wasm'
import { nodePolyfills } from 'vite-plugin-node-polyfills'
import path from 'path'

export default defineConfig({
  plugins: [
    react(),
    wasm(),
    nodePolyfills(),
  ],
  resolve: {
    alias: {
      // Force the CJS build of libsodium-wrappers-sumo — its ESM entry imports
      // ./libsodium-sumo.mjs which is missing from the npm package.
      'libsodium-wrappers-sumo': path.resolve(
        './node_modules/libsodium-wrappers-sumo/dist/modules-sumo/libsodium-wrappers.js'
      ),
    },
  },
  optimizeDeps: {
    // Let Vite pre-bundle @meshsdk/core and its CJS deps (bech32, etc.)
    // vite-plugin-wasm handles the WASM files inside the bundle.
    include: ['@meshsdk/core'],
  },
  build: {
    target: 'esnext',
  },
})
