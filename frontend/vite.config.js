import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 1200,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'vendor-react', test: /node_modules[\\/](react|react-dom|react-router)/ },
            { name: 'vendor-antd', test: /node_modules[\\/](antd|@ant-design|rc-)/ },
            { name: 'vendor-editor', test: /node_modules[\\/](@codemirror|@uiw|docx-preview)/ },
            { name: 'vendor-charts', test: /node_modules[\\/](recharts|d3-)/ },
            { name: 'vendor-math', test: /node_modules[\\/](katex|dompurify)/ },
          ],
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/storage': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
})
