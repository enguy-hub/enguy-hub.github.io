/** Status line and error box, shared by the map demos. */
export function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing #${id}.`);
  return found as T;
}

let retryAction: (() => void) | null = null;
element('retry').addEventListener('click', () => retryAction?.());

export function setStatus(message: string, busy = false) {
  element('status').textContent = message;
  element('status').classList.toggle('busy', busy);
}

export function showError(message: string, retry: (() => void) | null = null) {
  element('error-text').textContent = message;
  retryAction = retry;
  element('retry').hidden = !retry;
  element('error').hidden = false;
}

export function clearError() {
  element('error').hidden = true;
  retryAction = null;
}
