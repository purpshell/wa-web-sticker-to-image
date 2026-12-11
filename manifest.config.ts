import { defineManifest } from '@crxjs/vite-plugin';

export default defineManifest({
  manifest_version: 3,
  name: 'WA Sticker → Image',
  version: '0.1.0',
  description: 'Sends stickers as image messages in the WhatsApp Web chats you choose.',
  icons: {
    16: 'public/icons/16.png',
    32: 'public/icons/32.png',
    48: 'public/icons/48.png',
    128: 'public/icons/128.png',
  },
  permissions: ['storage'],
  host_permissions: ['https://web.whatsapp.com/*'],
  action: {
    default_popup: 'src/popup/index.html',
  },
  content_scripts: [
    {
      matches: ['https://web.whatsapp.com/*'],
      js: ['src/content/index.ts'],
      run_at: 'document_end',
    },
    {
      matches: ['https://web.whatsapp.com/*'],
      js: ['src/page/index.ts'],
      run_at: 'document_end',
      world: 'MAIN',
    },
  ],
  web_accessible_resources: [
    {
      resources: ['assets/*'],
      matches: ['https://web.whatsapp.com/*'],
    },
  ],
});
