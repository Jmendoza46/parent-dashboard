/**
 * Parent Dashboard -- Hash Router & App Initialization
 */
(function () {
  'use strict';

  // ---- Simple Hash Router ----

  const screens = {};
  let currentCleanup = null;

  const router = {
    register(name, renderFn) {
      screens[name] = renderFn;
    }
  };

  // Register all screens
  registerHomeScreen(router);
  registerKidDetailScreen(router);
  registerCompareScreen(router);
  registerSettingsScreen(router);

  /**
   * Parse the current hash and route to the correct screen.
   *
   * Supported routes:
   *   #/home
   *   #/kid/{name}
   *   #/compare
   *   #/settings
   */
  function route() {
    const container = document.getElementById('app');
    if (!container) return;

    // Clean up previous screen
    if (currentCleanup) {
      currentCleanup();
      currentCleanup = null;
    }
    if (container._homeCleanup) {
      container._homeCleanup();
      container._homeCleanup = null;
    }

    const hash = window.location.hash || '#/home';

    // Parse route
    let screenName = 'home';
    let params = {};

    if (hash.startsWith('#/kid/')) {
      screenName = 'kid';
      params.name = hash.substring('#/kid/'.length);
    } else if (hash === '#/compare') {
      screenName = 'compare';
    } else if (hash === '#/settings') {
      screenName = 'settings';
    } else {
      screenName = 'home';
    }

    // Update tab highlighting
    document.querySelectorAll('.tab-item').forEach((tab) => {
      const tabRoute = tab.getAttribute('href');
      if (tabRoute === '#/' + screenName || (screenName === 'kid' && tabRoute === '#/home')) {
        tab.classList.add('active');
      } else {
        tab.classList.remove('active');
      }
    });

    // Render
    const renderFn = screens[screenName];
    if (renderFn) {
      container.innerHTML = '';
      renderFn(container, params);
    } else {
      container.innerHTML = '<div class="empty-state"><div class="empty-state-title">Page not found</div></div>';
    }

    // Scroll to top
    window.scrollTo(0, 0);
  }

  // Listen to hash changes
  window.addEventListener('hashchange', route);

  // Initial route
  window.addEventListener('DOMContentLoaded', () => {
    route();
    registerServiceWorker();
  });

  // ---- Service Worker Registration ----

  function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch((err) => {
        console.warn('Service worker registration failed:', err);
      });
    }
  }
})();
