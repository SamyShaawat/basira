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
      components: {
        Footer: './src/components/DocsFooter.astro',
        PageTitle: './src/components/DocsPageTitle.astro',
      },
      sidebar: [
        { label: 'Getting started', items: ['docs', 'docs/install-windows', 'docs/install-linux', 'docs/first-start'] },
        { label: 'User guide', items: ['docs/open-studies', 'docs/view-and-measure', 'docs/menus-and-keys', 'docs/settings', 'docs/files', 'docs/sign-in'] },
        { label: 'AI assistance', items: ['docs/ai', 'docs/local-ai', 'docs/cloud-ai', 'docs/analysis', 'docs/chat-and-summary'] },
        { label: 'Privacy and safety', items: ['docs/privacy', 'docs/safety', 'docs/security'] },
        { label: 'Troubleshooting', items: ['docs/troubleshooting'] },
        { label: 'Developers', items: ['docs/run-from-source', 'docs/architecture', 'docs/testing', 'docs/releasing', 'docs/contributing'] },
        { label: 'Project', items: ['docs/roadmap', 'docs/changelog', 'docs/releases', 'docs/licence', 'docs/acknowledgements'] },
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
