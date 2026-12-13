import { mountProjectDemos, disposeProjectDemos } from './project-embeds.js';

(() => {
  const body = document.body;
  const root = document.documentElement;
  const switcher = document.querySelector(".mode-switch");

  function currentMode() {
    try {
      return localStorage.getItem("rainpiao-mode") === "accessible" ? "accessible" : "animated";
    } catch {
      return "animated";
    }
  }

  function setMode(mode, persist = false) {
    const accessible = mode === "accessible";
    root.dataset.mode = accessible ? "accessible" : "animated";
    body.dataset.mode = root.dataset.mode;
    for (const button of switcher.querySelectorAll("[data-set-mode]")) button.setAttribute("aria-pressed", String(button.dataset.setMode === root.dataset.mode));
    if (persist) {
      try {
        localStorage.setItem("rainpiao-mode", root.dataset.mode);
      } catch {
        // Keep the mode toggle usable when browser storage is unavailable.
      }
    }
  }

  setMode(currentMode());
  mountProjectDemos();
  switcher.hidden = false;
  switcher.addEventListener("click", event => {
    const button = event.target.closest("[data-set-mode]");
    if (!button || button.dataset.setMode === body.dataset.mode) return;
    setMode(button.dataset.setMode, true);
    disposeProjectDemos(document);
    mountProjectDemos();
  });

  // A project return is navigation, not a fresh visit that should replay the intro.
  for (const link of document.querySelectorAll('.project-detail-nav__back, .project-detail__back-bottom')) {
    link.addEventListener('click', event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      try { sessionStorage.setItem('rainpiao-project-return', String(Date.now())); }
      catch { /* Normal links still work when storage is unavailable. */ }
    });
  }
})();
