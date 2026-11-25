import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    // Pure unit tests import modules that pull in api.ts at load time.
    env: {
      VITE_API_BASE_URL: 'http://127.0.0.1:0',
    },
  },
})
