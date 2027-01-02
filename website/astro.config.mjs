import starlight from '@astrojs/starlight'
import { defineConfig } from 'astro/config'
import { fileURLToPath } from 'node:url'
import { NOTICE, REPOSITORY } from './src/lib/site.ts'

// Nothing is reported to anyone while the site is built.
process.env.ASTRO_TELEMETRY_DISABLED = '1'

// The tests build the site a second time, with sample data of a released version.
const data = fileURLToPath(new URL(process.env.SITE_DATA ?? './src/data/', import.meta.url))

export default defineConfig({
  site: 'https://samyshaawat.github.io',
  base: '/basira',
  trailingSlash: 'always',
  devToolbar: { enabled: false },
  vite: { resolve: { alias: { '#data': data } } },
  integrations: [
    starlight({
      title: 'Basira',
      description: NOTICE,
      logo: { src: '../apps/desktop/resources/icon.svg' },
      social: [{ icon: 'github', label: 'GitHub', href: REPOSITORY }],
      customCss: ['./src/styles/tokens.css', './src/styles/docs.css'],
      components: { Footer: './src/components/DocsFooter.astro' },
      sidebar: [
        { label: 'Guide', items: ['docs', 'docs/open-studies', 'docs/view-and-measure', 'docs/ai', 'docs/settings'] },
        {
          label: 'Website',
          items: [
            { label: 'Home', link: '/' },
            { label: 'Demo', link: '/demo/' },
            { label: 'Download', link: '/download/' },
          ],
        },
      ],
    }),
  ],
})
