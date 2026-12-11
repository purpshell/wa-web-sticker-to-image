import { DEFAULT_CONFIG, type Config } from './types';

const KEY_CONFIG = 'config';

export async function loadConfig(): Promise<Config> {
  const got = await chrome.storage.local.get(KEY_CONFIG);
  return { ...DEFAULT_CONFIG, ...((got[KEY_CONFIG] ?? {}) as Partial<Config>) };
}

export async function saveConfig(patch: Partial<Config>): Promise<Config> {
  const next = { ...(await loadConfig()), ...patch };
  await chrome.storage.local.set({ [KEY_CONFIG]: next });
  return next;
}

// Learn a chat's id from its title: add the id, drop the title.
export async function bindChatTitle(title: string, id: string): Promise<void> {
  const cfg = await loadConfig();
  if (!cfg.chatTitles.includes(title)) return;
  await saveConfig({
    chatTitles: cfg.chatTitles.filter((t) => t !== title),
    chatIds: cfg.chatIds.includes(id) ? cfg.chatIds : [...cfg.chatIds, id],
  });
}

export function watchConfig(cb: (cfg: Config) => void): () => void {
  const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
    if (area !== 'local' || !changes[KEY_CONFIG]) return;
    loadConfig().then(cb);
  };
  chrome.storage.onChanged.addListener(listener);
  return () => chrome.storage.onChanged.removeListener(listener);
}
