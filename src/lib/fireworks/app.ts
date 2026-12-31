import { type Background, describe, showMap } from './map';
import type { ZoneId } from './rules';
import { NoPlace, search } from './search';

const status = document.getElementById('map-status') as HTMLElement;
const layers = document.getElementById('zone-switch') as HTMLFieldSetElement;
const backgrounds = document.getElementById('background-switch') as HTMLFieldSetElement;
const form = document.getElementById('place-search') as HTMLFormElement;
const input = document.getElementById('place') as HTMLInputElement;
const result = document.getElementById('place-result') as HTMLElement;

try {
  showMap(({ show, setVisible, setBackground, mark, refit }) => {
    layers.addEventListener('change', (event) => {
      const box = event.target as HTMLInputElement;
      setVisible(box.value as ZoneId, box.checked);
    });
    layers.hidden = false;

    backgrounds.addEventListener('change', (event) => setBackground((event.target as HTMLInputElement).value as Background));
    // Browsers can keep an earlier choice when the page is loaded again.
    setBackground(backgrounds.querySelector<HTMLInputElement>(':checked')?.value as Background);
    backgrounds.hidden = false;

    const reveal = (id: string) => {
      const box = layers.querySelector<HTMLInputElement>(`[value="${id}"]`);
      if (box && !box.checked) box.click();
    };

    const choices = (names: string[]) => {
      const row = document.createElement('div');
      row.className = 'choices';
      for (const name of names) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = name;
        button.addEventListener('click', () => {
          input.value = name;
          // The button is about to disappear, so keep the keyboard focus in the form.
          input.focus();
          form.requestSubmit();
        });
        row.append(button);
      }
      return row;
    };

    let busy = false;
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const text = input.value.trim();
      if (busy || !text) return;
      busy = true;
      result.textContent = 'Searching…';
      try {
        const answer = await search(text);
        if (Array.isArray(answer)) {
          result.replaceChildren('Several districts match. Choose one:', choices(answer));
          mark();
          return;
        }
        for (const { zone } of answer.found) reveal(zone.id);
        result.replaceChildren(describe(answer));
        mark(answer);
      } catch (error) {
        if (!(error instanceof NoPlace)) console.warn('Search:', error);
        result.textContent =
          error instanceof NoPlace
            ? error.message
            : 'The search could not be loaded. Click your street on the map instead.';
        mark();
      } finally {
        busy = false;
      }
    });
    form.hidden = false;
    refit();

    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-show]')) {
      button.addEventListener('click', () => {
        const id = button.dataset.show as ZoneId | 'all';
        reveal(id);
        show(id === 'all' ? undefined : id);
        document.getElementById('map')?.scrollIntoView({ block: 'nearest' });
      });
      button.hidden = false;
    }
    status.textContent = 'Click or tap the map to see which rules apply at a spot.';
  });
} catch (error) {
  console.warn('Map:', error);
  status.textContent = 'The map could not be shown. The rules for each zone are listed on this page.';
}
