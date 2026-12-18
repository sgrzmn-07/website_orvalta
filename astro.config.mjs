import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://orvalta.com',
  trailingSlash: 'always',
  build: { format: 'directory' },
  compressHTML: true,
});
