# WA Sticker → Image

Built on the base of [wa-web-translate](https://github.com/purpshell/wa-web-translate): same
page-world module hooks (`window.require`), content-script bridge, WAM scrub and
crxjs/Vite build.

Stickers you send from the sticker panel go out as **image messages** in the chats you
pick; everywhere else they stay stickers. The hook wraps
`WAWebSendStickerAction.sendStickerToChat`, reads the sticker's WebP, draws its first
frame onto a white background as JPEG, recolors one random pixel so every
send has a different SHA-256, and sends it with `WAWebPrepRawMedia` →
`WAWebMediaPrep.sendToChat`. Replies (quoted messages) are kept. Lottie stickers, or any
sticker whose bytes can't be read, go out as normal stickers.

Default target: the group titled **Nodejs - Whatsapp APIS** (bound to its chat id the
first time a sticker is sent there). Add or remove chats from the popup while the chat
is open.

```
pnpm install
pnpm build        # load dist/ as an unpacked extension
```
