import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import Icons from 'unplugin-icons/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), Icons({ compiler: 'jsx', jsx: 'react' })],
  resolve: {
    alias: {
      // frontend 内的 @heroui-pro/react 只有占位包，真实产物在仓库根 node_modules
      '@heroui-pro/react/bar-chart': fileURLToPath(
        new URL('../node_modules/@heroui-pro/react/dist/components/bar-chart/index.js', import.meta.url),
      ),
      '@heroui-pro/react/pie-chart': fileURLToPath(
        new URL('../node_modules/@heroui-pro/react/dist/components/pie-chart/index.js', import.meta.url),
      ),
      '@heroui-pro/react/data-grid': fileURLToPath(
        new URL('../node_modules/@heroui-pro/react/dist/components/data-grid/index.js', import.meta.url),
      ),
      '@heroui-pro/react/drop-zone': fileURLToPath(
        new URL('../node_modules/@heroui-pro/react/dist/components/drop-zone/index.js', import.meta.url),
      ),
      '@heroui-pro/react/hover-card': fileURLToPath(
        new URL('../node_modules/@heroui-pro/react/dist/components/hover-card/index.js', import.meta.url),
      ),
    },
    dedupe: [
      'react',
      'react-dom',
      'react-aria',
      'react-aria-components',
      'react-stately',
      '@heroui/react',
      '@heroui/styles',
      'tailwind-variants',
      'tailwind-merge',
    ],
  },
  server: {
    // 同时监听 IPv4，避免浏览器访问 127.0.0.1 时连不上
    host: '0.0.0.0',
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
})
