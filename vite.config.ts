import react from '@vitejs/plugin-react'
import { appendFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

const pages: Record<string, string[]> = {
  '^/$': ['home/HomePage.tsx'],
  '^/venues/?$': ['venues/VenuesPage.tsx'],
  '^/venues/[^/]+/?$': ['venues/VenuePage.tsx'],
  '^/(halls/[^/]+|venues/[^/]+/seats)/?$': ['seats/SeatsPage.tsx'],
  '^/map/?$': ['map/MapPage.tsx', 'map/VenueMap.ts'],
  '^/events/?$': ['events/EventsPage.tsx'],
  '^/panorama/?$': ['panorama/PanoramaPage.tsx'],
}

/** Хуудасны chunk-уудыг index.js ажиллахыг хүлээлгүй зэрэг татуулна. CSP inline script хориглодог тул theme-init.js-д залгана. */
function routePreload(): Plugin {
  return {
    name: 'route-preload',
    apply: 'build',
    writeBundle({ dir }, bundle) {
      const chunks = Object.values(bundle).filter((c) => c.type === 'chunk')
      const entry = chunks.find((c) => c.isEntry)!
      const routes = Object.entries(pages).map(([pattern, modules]) => {
        const files = new Set<string>()
        const add = (name: string) => {
          const chunk = chunks.find((c) => c.fileName === name)
          if (!chunk || chunk === entry || files.has(name)) return
          files.add(name)
          chunk.viteMetadata?.importedCss.forEach((css) => files.add(css))
          chunk.imports.forEach(add)
        }
        for (const m of modules) {
          const chunk = chunks.find((c) => c.facadeModuleId?.endsWith(`/src/features/${m}`))
          if (!chunk) throw new Error(`route-preload: ${m} chunk олдсонгүй`)
          add(chunk.fileName)
        }
        return [pattern, [...files]]
      })
      appendFileSync(
        join(dir!, 'theme-init.js'),
        `;if(/^\\/map\\/?$/.test(location.pathname)){var c=document.createElement('link');c.rel='preconnect';c.href='https://tile.openstreetmap.org';document.head.append(c)}\n${JSON.stringify(routes)}.forEach(function(r){if(new RegExp(r[0]).test(location.pathname))r[1].forEach(function(f){var l=document.createElement('link');var css=/css$/.test(f);l.rel=css?'preload':'modulepreload';if(css)l.as='style';l.crossOrigin='';l.href='/'+f;document.head.append(l)})})\n`,
      )
    },
  }
}

export default defineConfig({
  plugins: [react(), routePreload()],
  worker: { format: 'es' },
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 700 },
  test: {
    environment: 'jsdom',
    include: ['tests/{unit,integration}/**/*.test.{ts,tsx}'],
    setupFiles: ['tests/setup.ts'],
  },
})
