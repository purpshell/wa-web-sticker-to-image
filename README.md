# WA Sticker → Image

Built on the base of [wa-web-translate](https://github.com/purpshell/wa-web-translate): same
page-world module hooks (`window.require`), content-script bridge, WAM scrub and
crxjs/Vite build.

Stickers you send from the sticker panel go out as **image messages** in the chats you
pick; everywhere else they stay stickers. The hook wraps
`WAWebSendStickerAction.sendStickerToChat`, reads the sticker's WebP, draws its first
frame as JPEG at a random scale on a random non-square white canvas, recolors one
random pixel and picks a random JPEG quality, so the hash, size and dimensions differ
every send (no 512x512, no WebP sticker metadata), and sends it with `WAWebPrepRawMedia` →
`WAWebMediaPrep.sendToChat`. Replies (quoted messages) are kept. Lottie stickers, or any
sticker whose bytes can't be read, go out as normal stickers.

Default target: the group titled **Nodejs - Whatsapp APIS** (bound to its chat id the
first time a sticker is sent there). Add or remove chats from the popup while the chat
is open.

```
pnpm install
pnpm build        # load dist/ as an unpacked extension
```

Each conversion logs `[wa-s2i] sending sticker as image` in the console with the
sticker's filehash, the image's SHA-256 (hex) and WhatsApp's filehash (base64), size,
dimensions, JPEG quality and the changed pixel.
