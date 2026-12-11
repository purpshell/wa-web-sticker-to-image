// window.postMessage tag shared by the page world and the content script.
export const STORE_TAG = '__waS2iStore';

// chrome.runtime messages between the popup and the content script.
export type PopupRequest = { kind: 'GET_ACTIVE_CHAT' };
