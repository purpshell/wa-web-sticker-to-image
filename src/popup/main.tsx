import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { loadConfig, saveConfig } from '@/shared/storage';
import type { ChatRef, Config } from '@/shared/types';
import './styles.css';

async function activeChat(): Promise<ChatRef | null> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id == null) return null;
  try {
    return (await chrome.tabs.sendMessage(tab.id, { kind: 'GET_ACTIVE_CHAT' })) ?? null;
  } catch {
    return null; // not a WhatsApp Web tab
  }
}

function PopupApp() {
  const [config, setConfig] = useState<Config | null>(null);
  const [chat, setChat] = useState<ChatRef | null>(null);
  useEffect(() => {
    loadConfig().then(setConfig);
    activeChat().then(setChat);
  }, []);

  if (!config) return <div className="popup-shell">Loading…</div>;

  const update = async (patch: Partial<Config>) => setConfig(await saveConfig(patch));
  const on = !!chat && (config.chatIds.includes(chat.id) || config.chatTitles.includes(chat.title));

  return (
    <div className="popup-shell">
      <div className="popup-row">
        <strong>Sticker → Image</strong>
        <span className={config.enabled ? 'popup-pill ok' : 'popup-pill warn'}>
          {config.enabled ? 'on' : 'off'}
        </span>
      </div>
      <label className="popup-toggle">
        <input type="checkbox" checked={config.enabled} onChange={(e) => update({ enabled: e.target.checked })} />
        Enabled
      </label>
      {chat ? (
        <button
          type="button"
          className="popup-btn"
          onClick={() =>
            on
              ? update({
                  chatIds: config.chatIds.filter((id) => id !== chat.id),
                  chatTitles: config.chatTitles.filter((t) => t !== chat.title),
                })
              : update({ chatIds: [...config.chatIds, chat.id] })
          }
        >
          {on ? `Stop in “${chat.title}”` : `Use in “${chat.title}”`}
        </button>
      ) : (
        <span>Open a chat in WhatsApp Web to add it.</span>
      )}
      <div className="popup-row">
        <span>Chats</span>
        <span>{config.chatIds.length + config.chatTitles.length}</span>
      </div>
      {config.chatTitles.map((t) => (
        <div key={t} className="popup-row"><span>{t}</span><span>by name</span></div>
      ))}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PopupApp />
  </StrictMode>,
);
