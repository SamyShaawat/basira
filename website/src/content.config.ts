import { docsSchema } from '@astrojs/starlight/schema'
import { defineCollection } from 'astro:content'
import { pagesWithSources } from './loaders/sources.ts'

export const collections = { docs: defineCollection({ loader: pagesWithSources(), schema: docsSchema() }) }
