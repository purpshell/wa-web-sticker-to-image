export interface Config {
  enabled: boolean;
  // Serialized chat ids (e.g. 1203630xxxx@g.us) where stickers become images.
  chatIds: string[];
  // Chats matched by exact title until their id is learned; the page script swaps a
  // matched title for the chat's id the first time it sees it.
  chatTitles: string[];
  // Background painted behind transparent sticker pixels (JPEG has no alpha).
  background: string;
}

export const DEFAULT_CONFIG: Config = {
  enabled: true,
  chatIds: [],
  chatTitles: ['Nodejs - Whatsapp APIS'],
  background: '#ffffff',
};

export interface ChatRef {
  id: string;
  title: string;
}
