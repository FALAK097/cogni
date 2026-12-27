export const INBOX_FOCUS_SEARCH_EVENT = "cogni:inbox-focus-search";

let pendingFocus = false;

export function requestInboxSearchFocus() {
  pendingFocus = true;
  window.dispatchEvent(new Event(INBOX_FOCUS_SEARCH_EVENT));
}

export function consumeInboxSearchFocus(): boolean {
  if (!pendingFocus) return false;
  pendingFocus = false;
  return true;
}
