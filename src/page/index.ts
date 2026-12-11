// Main-world entry, loaded into web.whatsapp.com by the content script.
// Order matters: the WAM scrub goes in before WhatsApp builds its event registry.

import { waitTillReady, waitForModules } from './wa';
import { installWamScrub } from './hooks/wam-scrub';
import { installStickerSendHook } from './hooks/sticker-send';
import { requestSnapshot } from './store';

const REQUIRED_MODULES = [
  'WAWebChatCollection',
  'WAWebSendStickerAction',
  'WAWebPrepRawMedia',
  'WAWebMediaOpaqueData',
  'WAWebMediaStickers',
  'WAWebWamCodegenUtils',
];

console.info('[wa-s2i] page-world script booted');

(async () => {
  requestSnapshot();
  let scrubbed = installWamScrub();

  await waitTillReady();
  const missing = await waitForModules(REQUIRED_MODULES);
  if (missing.length) console.warn('[wa-s2i] modules never loaded after 60s:', missing);

  if (!scrubbed) scrubbed = installWamScrub();
  if (!scrubbed) console.warn('[wa-s2i] wam scrub could not install (module not found)');

  installStickerSendHook();
  console.info('[wa-s2i] ready');
})();
