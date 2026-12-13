import { fileURLToPath, URL } from 'node:url'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

function television(): Plugin {
  const voices = process.env.ORBITA_VOICE_DIR
  return {
    name: 'orbita-television',
    apply: 'build',
    transformIndexHtml() {
      return [{ tag: 'script', attrs: { src: '/remote.js' }, injectTo: 'body-prepend' }]
    },
    generateBundle() {
      let prefix = ''
      if (process.env.ORBITA_PREPARED) {
        const dir = '.local/tv-paint'
        for (const name of ['earth', 'lights', 'clouds']) {
          this.emitFile({
            type: 'asset',
            fileName: 'scenery/' + name + '.jpg',
            source: readFileSync(dir + '/' + name + '.jpg'),
          })
        }
        const { files, finishes } = JSON.parse(readFileSync(dir + '/manifest.json', 'utf8'))
        for (const file of files) {
          if (!/^[a-z-]+$/.test(file)) throw new Error('Invalid texture name')
          this.emitFile({
            type: 'asset',
            fileName: 'paint/' + file + '.png',
            source: readFileSync(dir + '/' + file + '.png'),
          })
        }
        prefix = 'window.tvPaint=' + JSON.stringify(finishes) + ';\n'
      }
      const remote = readFileSync('tv/remote.js', 'utf8')
      this.emitFile({
        type: 'asset',
        fileName: 'remote.js',
        source: prefix + 'window.tvVoice=' + Boolean(voices) + ';\n' + remote,
      })
      if (!voices) return
      const lines = JSON.parse(readFileSync('src/lines.json', 'utf8'))
      for (const key of Object.keys(lines)) {
        if (!/^[a-zA-Z0-9]+$/.test(key)) throw new Error('Invalid voice key')
        const source = readFileSync(resolve(voices, key + '.mp3'))
        this.emitFile({ type: 'asset', fileName: 'voice/' + key + '.mp3', source })
      }
    },
  }
}

export default defineConfig(({ mode }) => {
  const tv = mode === 'tv'
  const kit = tv && process.env.ORBITA_KIT
  return {
    plugins: [react(), tailwindcss(), tv && television()],
    // A local Bun cache may itself contain tsconfig files. Never reset a flight
    // when a cached tool, a screenshot or a portable build changes on disk.
    server: { watch: { ignored: ['**/.local/**', '**/proof/**', '**/dist/**'] } },
    resolve: {
      alias: {
        ...(kit ? { '@/kit': resolve(kit) } : {}),
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('/three/build/three.core')) return 'three-core'
            if (id.includes('/node_modules/three/')) return 'three'
            if (/\/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react'
          },
        },
      },
    },
  }
})
