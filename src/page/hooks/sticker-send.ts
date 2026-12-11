// Turn outgoing stickers into image messages in the chats the config names.
//
// Verified against WhatsApp Web 2.3000.1057172481 (cellar):
//   WAWebSendStickerToActiveChatStickersAction calls
//     o("WAWebSendStickerAction").sendStickerToChat(chat, sticker, { stickerSendOrigin, quotedMsg, ctwaContext })
//   through the module object, so replacing the export intercepts every sticker sent
//   from the panel (recent, favorites, packs, search).
//   WAWebPrepRawMedia.prepRawMedia(opaqueData, {}) -> WAWebMediaPrep, whose
//   sendToChat({ chat, options }) sends an image when the blob is image/*.
//   WAWebMediaOpaqueData.default.createFromData(blob, mimetype) wraps the bytes.
//   WAWebMediaStickers.downloadStickerOrStickerPackIcon({ sticker, type: 'STICKER' })
//   fetches a sticker whose bytes aren't local yet.

import { tryRequire } from '../wa';
import { getConfig, isTargetChat } from '../store';

const LOG = '[wa-s2i]';

export function installStickerSendHook(): boolean {
  const mod = tryRequire<any>('WAWebSendStickerAction');
  if (!mod || typeof mod.sendStickerToChat !== 'function') {
    console.warn(`${LOG} WAWebSendStickerAction.sendStickerToChat not found; hook not installed`);
    return false;
  }
  const orig = mod.sendStickerToChat.bind(mod);
  mod.sendStickerToChat = async (chat: any, sticker: any, options: any = {}) => {
    if (!isTargetChat(chat)) return orig(chat, sticker, options);

    // Everything that can fail before anything is sent falls back to the sticker,
    // so a failure never drops the message or sends it twice.
    let jpeg: Blob;
    try {
      jpeg = await stickerToJpeg(sticker);
    } catch (err) {
      console.warn(`${LOG} could not convert sticker, sending it as a sticker`, err);
      return orig(chat, sticker, options);
    }
    return sendImage(chat, jpeg, options);
  };
  console.info(`${LOG} sticker hook installed on WAWebSendStickerAction.sendStickerToChat`);
  return true;
}

async function sendImage(chat: any, jpeg: Blob, options: any) {
  const OpaqueMod = tryRequire<any>('WAWebMediaOpaqueData');
  const OpaqueData = OpaqueMod?.default ?? OpaqueMod;
  const prepRawMedia = tryRequire<any>('WAWebPrepRawMedia')?.prepRawMedia;
  if (typeof OpaqueData?.createFromData !== 'function' || typeof prepRawMedia !== 'function') {
    throw new Error(`${LOG} media modules missing`);
  }
  const data = await OpaqueData.createFromData(jpeg, 'image/jpeg');
  const prep = prepRawMedia(data, {});
  await prep.waitForPrep();
  // Keep the reply and ad context; sticker-only fields (origin, audio) don't apply.
  const { quotedMsg, ctwaContext, isWamoSub } = options ?? {};
  return prep.sendToChat({
    chat,
    options: { quotedMsg, ctwaContext, isWamoSub, addEvenWhilePreparing: false },
  });
}

async function stickerToJpeg(sticker: any): Promise<Blob> {
  const md = unproxy(unproxy(sticker)?.mediaData);
  if (md?.isLottie || /lottie|json/.test(String(sticker?.mimetype ?? md?.mimetype ?? ''))) {
    throw new Error('Lottie (animated vector) stickers have no image to send');
  }
  const blob = (await readStickerBlob(sticker)) ?? (await downloadAndRead(sticker));
  if (!blob) throw new Error(`sticker bytes unavailable (filehash ${md?.filehash ?? '?'}, stage ${md?.mediaStage ?? '?'})`);
  return toJpeg(blob, getConfig().background);
}

// Panel stickers can arrive wrapped in a ProxyState; read the real model.
function unproxy<T = any>(x: any): T {
  return x?.$ProxyState$state ?? x;
}

async function readStickerBlob(stickerIn: any): Promise<Blob | null> {
  const sticker = unproxy(stickerIn);
  const md = unproxy(sticker?.mediaData);

  // Where the sticker panel itself reads from (WAWebMediaUrlProvider ->
  // useWAWebInMemoryMediaBlobCache): a Blob cache keyed by the file hash.
  const filehash: string | undefined = md?.filehash ?? sticker?.filehash;
  if (filehash) {
    try {
      const cache = tryRequire<any>('WAWebMediaInMemoryBlobCache')?.InMemoryMediaBlobCache;
      const b = cache?.get?.(filehash);
      if (b instanceof Blob && b.size > 0) return b;
    } catch {}
  }

  for (const opaque of [md?.mediaBlob, unproxy(sticker?.mediaObject)?.mediaBlob]) {
    try {
      if (opaque && !opaque.released) {
        const b = typeof opaque.getBlob === 'function' ? opaque.getBlob() ?? opaque.forceToBlob() : opaque.forceToBlob?.();
        if (b instanceof Blob && b.size > 0) return b;
      }
    } catch {}
  }
  for (const url of [md?.renderableUrl, sticker?.externalUrl]) {
    if (typeof url !== 'string' || !url) continue;
    try {
      const r = await fetch(url);
      if (r.ok) {
        const b = await r.blob();
        if (b.size > 0) return b;
      }
    } catch {}
  }
  return null;
}

async function downloadAndRead(sticker: any): Promise<Blob | null> {
  const dl = tryRequire<any>('WAWebMediaStickers')?.downloadStickerOrStickerPackIcon;
  if (typeof dl !== 'function') return null;
  await dl({ sticker: unproxy(sticker), type: 'STICKER', shouldThrow: false });
  return readStickerBlob(sticker);
}

// Hashes of images already sent this session, so no two sends share a SHA-256.
const sentHashes = new Set<string>();

async function sha256(blob: Blob): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

// Draw the sticker (first frame if animated) on a solid background: image messages
// are JPEG, which has no transparency. One random pixel gets a strongly different
// random color before encoding, so the file (and its SHA-256) differs every send.
// The change is large on purpose: a tiny nudge can vanish in JPEG quantization.
async function toJpeg(blob: Blob, background: string): Promise<Blob> {
  const typed = blob.type ? blob : new Blob([blob], { type: 'image/webp' });
  const bmp = await createImageBitmap(typed);
  try {
    const canvas = new OffscreenCanvas(bmp.width, bmp.height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('no 2d context');
    ctx.fillStyle = background || '#ffffff';
    ctx.fillRect(0, 0, bmp.width, bmp.height);
    ctx.drawImage(bmp, 0, 0);

    for (let attempt = 0; attempt < 8; attempt++) {
      perturbRandomPixel(ctx, bmp.width, bmp.height);
      const out = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.92 });
      const hash = await sha256(out);
      if (!sentHashes.has(hash)) {
        sentHashes.add(hash);
        return out;
      }
    }
    throw new Error('could not produce a unique image');
  } finally {
    bmp.close();
  }
}

function perturbRandomPixel(ctx: OffscreenCanvasRenderingContext2D, w: number, h: number) {
  const rnd = new Uint32Array(3);
  crypto.getRandomValues(rnd);
  const x = rnd[0] % w;
  const y = rnd[1] % h;
  const px = ctx.getImageData(x, y, 1, 1);
  const d = px.data;
  // Random color at least 96 away from the original on every channel.
  for (let c = 0; c < 3; c++) {
    const shift = 96 + ((rnd[2] >> (c * 8)) & 0x3f); // 96..159
    d[c] = (d[c] + shift) & 0xff;
  }
  d[3] = 255;
  ctx.putImageData(px, x, y);
}
