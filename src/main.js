import { StasisGame } from './game.js';

function boot() {
  const splash = document.getElementById('intro-splash');
  if (splash) {
    const dismiss = () => splash.classList.add('done');
    splash.addEventListener('pointerdown', dismiss);
    setTimeout(dismiss, 2300);
  }
  if (!window.__STASIS__) {
    window.__STASIS__ = new StasisGame();
  }
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
