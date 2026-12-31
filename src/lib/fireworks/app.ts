import { showMap } from './map';
import type { ZoneId } from './rules';

const status = document.getElementById('map-status') as HTMLElement;
const layers = document.getElementById('zone-switch') as HTMLFieldSetElement;

try {
  showMap(({ show, setVisible }) => {
    layers.addEventListener('change', (event) => {
      const box = event.target as HTMLInputElement;
      setVisible(box.value as ZoneId, box.checked);
    });
    layers.hidden = false;

    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-show]')) {
      button.addEventListener('click', () => {
        const id = button.dataset.show as ZoneId | 'all';
        const box = layers.querySelector<HTMLInputElement>(`[value="${id}"]`);
        if (box && !box.checked) box.click();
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
