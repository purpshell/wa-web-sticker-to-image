// Page-world view of the extension config. The page world cannot use chrome.*, so the
// content script pushes config here and relays requests over window.postMessage
// (same pattern as wa-web-translate's store).

import { STORE_TAG } from '@/shared/messages';
import { DEFAULT_CONFIG, type ChatRef, type Config } from '@/shared/types';
import { getActiveChat } from './wa';

let config: Config = { ...DEFAULT_CONFIG };

function emit(kind: string, payload: Record<string, unknown> = {}) {
  window.postMessage({ [STORE_TAG]: true, kind, ...payload }, '*');
}

window.addEventListener('message', (e) => {
  if (e.source !== window) return;
  const data = e.data as Record<string, unknown> | undefined;
  if (!data || data[STORE_TAG] !== true) return;
  if (data.kind === 'STORE_PUSH' && data.config) {
    config = data.config as Config;
  } else if (data.kind === 'ACTIVE_CHAT_REQUEST') {
    const chat: ChatRef | null = getActiveChat();
    emit('ACTIVE_CHAT_RESULT', { id: data.id, chat });
  }
});

export function requestSnapshot() {
  emit('STORE_REQUEST');
}

export function getConfig(): Config {
  return config;
}

export function chatTitleOf(chat: any): string | null {
  const t = chat?.formattedTitle ?? chat?.name ?? chat?.contact?.name;
  return typeof t === 'string' ? t : null;
}

// Is this chat one where stickers should go out as images?
export function isTargetChat(chat: any): boolean {
  if (!config.enabled) return false;
  const id: string | undefined = chat?.id?._serialized;
  if (!id) return false;
  if (config.chatIds.includes(id)) return true;
  const title = chatTitleOf(chat);
  if (title && config.chatTitles.includes(title)) {
    // Remember the id so renaming the group later doesn't break the match.
    config = { ...config, chatIds: [...config.chatIds, id] };
    emit('BIND_TITLE', { title, chatId: id });
    return true;
  }
  return false;
}
