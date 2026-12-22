'use strict';

for (const item of document.querySelectorAll('.item')) {
  item.addEventListener('click', () => window.murmurMenu.action(item.dataset.act));
}

window.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  window.murmurMenu.close();
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') window.murmurMenu.close();
});
