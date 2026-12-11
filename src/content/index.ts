// ISOLATED-world bridge: injects the page bundle as a real <script src> (see
// vite.config.ts) and proxies chrome.storage and popup requests for the page world.
import { STORE_TAG, type PopupRequest } from '@/shared/messages';
import { bindChatTitle, loadConfig, watchConfig } from '@/shared/storage';
import type { ChatRef, Config } from '@/shared/types';

// Replaced at build time with the bundled MAIN-world entry path.
const PAGE_BUNDLE_PATH = '__PAGE_BUNDLE_URL__';

(function injectPageBundle() {
  if (PAGE_BUNDLE_PATH.startsWith('__PAGE_BUNDLE')) {
    console.warn('[wa-s2i] page bundle path was not injected at build time');
    return;
  }
  const s = document.createElement('script');
  s.type = 'module';
  s.src = chrome.runtime.getURL(PAGE_BUNDLE_PATH);
  s.dataset.waS2i = 'true';
  (document.documentElement || document.head).appendChild(s);
  s.addEventListener('load', () => s.remove());
})();

function post(kind: string, payload: Record<string, unknown> = {}) {
  window.postMessage({ [STORE_TAG]: true, kind, ...payload }, '*');
}

function pushConfig(config: Config) {
  post('STORE_PUSH', { config });
}

const pendingChat = new Map<string, (c: ChatRef | null) => void>();

window.addEventListener('message', (e) => {
  if (e.source !== window) return;
  const data = e.data as Record<string, unknown> | undefined;
  if (!data || data[STORE_TAG] !== true) return;
  if (data.kind === 'STORE_REQUEST') {
    loadConfig().then(pushConfig);
  } else if (data.kind === 'BIND_TITLE') {
    bindChatTitle(String(data.title), String(data.chatId));
  } else if (data.kind === 'ACTIVE_CHAT_RESULT') {
    const cb = pendingChat.get(String(data.id));
    pendingChat.delete(String(data.id));
    cb?.((data.chat as ChatRef | null) ?? null);
  }
});

// Popup asks which chat is open.
chrome.runtime.onMessage.addListener((msg: PopupRequest, _sender, sendResponse) => {
  if (msg?.kind !== 'GET_ACTIVE_CHAT') return;
  const id = Math.random().toString(36).slice(2);
  const timer = setTimeout(() => {
    if (pendingChat.delete(id)) sendResponse(null);
  }, 2000);
  pendingChat.set(id, (chat) => {
    clearTimeout(timer);
    sendResponse(chat);
  });
  post('ACTIVE_CHAT_REQUEST', { id });
  return true;
});

watchConfig(pushConfig);
loadConfig().then(pushConfig);
