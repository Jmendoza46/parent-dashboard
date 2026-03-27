/**
 * Home screen -- overview dashboard with kid summary cards.
 * Fetches from Supabase on load, auto-refreshes every 60s.
 */
function registerHomeScreen(router) {
  'use strict';

  router.register('home', (container) => {
    document.getElementById('tabbar').classList.remove('hidden');
    document.getElementById('back-btn').classList.add('hidden');
    document.getElementById('topbar-title').textContent = 'Parent Dashboard';

    if (!SupabaseSync.isConfigured()) {
      renderSetupPrompt(container);
      return;
    }

    renderLoading(container);
    startDataFlow(container);
  });

  function startDataFlow(container) {
    let refreshTimer = null;
    let visibilityHandler = null;

    // Store cleanup function on container for the router to call
    container._homeCleanup = () => {
      if (refreshTimer) clearInterval(refreshTimer);
      if (visibilityHandler) document.removeEventListener('visibilitychange', visibilityHandler);
    };

    // Initial fetch
    fetchAndRender(container);

    // Auto-refresh every 60 seconds when page is visible
    refreshTimer = setInterval(() => {
      if (!document.hidden) {
        fetchAndRender(container);
      }
    }, 60000);

    visibilityHandler = () => {
      if (!document.hidden) {
        fetchAndRender(container);
      }
    };
    document.addEventListener('visibilitychange', visibilityHandler);
  }

  async function fetchAndRender(container) {
    const result = await ParentState.refreshData();
    renderDashboard(container, result.state, result.offline, result.error);
  }

  function renderDashboard(container, state, offline, error) {
    const kidNames = ParentState.getKids(state);

    if (kidNames.length === 0) {
      renderEmptyState(container, offline, error);
      return;
    }

    let html = '<div class="screen-padding">';

    // Status bar
    html += '<div class="flex justify-between items-center mb-16">';
    html += '<div class="text-xs text-muted">';
    html += 'Last updated: ' + ParentState.formatRelativeTime(state.lastFetched);
    if (offline) {
      html += ' <span class="offline-badge">offline</span>';
    }
    html += '</div>';
    html += '<button class="btn btn-secondary btn-sm" id="refresh-btn">Refresh</button>';
    html += '</div>';

    if (error && offline) {
      html += '<div class="status-banner status-warning">';
      html += 'Using cached data. Could not reach Supabase.';
      html += '</div>';
    }

    // Kid cards
    for (const name of kidNames) {
      html += renderKidCard(state, name);
    }

    html += '</div>';
    container.innerHTML = html;

    // Bind refresh button
    const refreshBtn = container.querySelector('#refresh-btn');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', () => {
        refreshBtn.disabled = true;
        refreshBtn.textContent = 'Refreshing...';
        fetchAndRender(container);
      });
    }

    // Bind card clicks
    container.querySelectorAll('[data-kid-link]').forEach((el) => {
      el.addEventListener('click', () => {
        window.location.hash = '#/kid/' + encodeURIComponent(el.dataset.kidLink);
      });
    });
  }

  function renderKidCard(state, name) {
    const progress = ParentState.getKidProgress(state, name);
    if (!progress) return '';

    const lastUpdated = ParentState.getKidLastUpdated(state, name);
    const stars = ParentState.totalStars(progress);
    const streak = ParentState.bestStreak(progress);
    const overall = Math.round(ParentState.overallCompletion(progress) * 100);

    const filipinoPct = Math.round((progress.filipino.completion || 0) * 100);
    const mathPct = Math.round((progress.math.completion || 0) * 100);
    const fractionsPct = Math.round((progress.fractions.completion || 0) * 100);

    return '\
      <div class="card card-clickable kid-card" data-kid-link="' + esc(name) + '">\
        <div class="kid-card-header">\
          <div>\
            <div class="kid-name">' + esc(name) + '</div>\
            <div class="kid-last-updated text-xs text-muted">Synced ' + ParentState.formatRelativeTime(lastUpdated) + '</div>\
          </div>\
          <div class="flex gap-8 items-center">\
            <span class="streak-badge">&#x1F525; ' + streak + '</span>\
            <span class="stars-badge">&#x2B50; ' + stars + '</span>\
          </div>\
        </div>\
        <div class="subject-row">\
          <div class="subject-mini">\
            <div class="subject-mini-label filipino">Filipino</div>\
            <div class="subject-mini-stat">' + filipinoPct + '%</div>\
            <div class="subject-mini-detail">' + ParentState.formatAccuracy(progress.filipino.accuracy) + ' acc &middot; ' + (progress.filipino.stars || 0) + ' stars</div>\
          </div>\
          <div class="subject-mini">\
            <div class="subject-mini-label math">Math</div>\
            <div class="subject-mini-stat">' + mathPct + '%</div>\
            <div class="subject-mini-detail">' + ParentState.formatAccuracy(progress.math.accuracy) + ' acc &middot; ' + (progress.math.stars || 0) + ' stars</div>\
          </div>\
          <div class="subject-mini">\
            <div class="subject-mini-label fractions">Fractions</div>\
            <div class="subject-mini-stat">' + fractionsPct + '%</div>\
            <div class="subject-mini-detail">' + ParentState.formatAccuracy(progress.fractions.accuracy) + ' acc &middot; ' + (progress.fractions.stars || 0) + ' stars</div>\
          </div>\
        </div>\
        <div class="mt-8">\
          <div class="flex justify-between mb-8">\
            <span class="text-xs text-muted">Overall completion</span>\
            <span class="text-xs font-bold">' + overall + '%</span>\
          </div>\
          <div class="progress-bar-track">\
            <div class="progress-bar-fill overall" style="width: ' + overall + '%"></div>\
          </div>\
        </div>\
        <div class="kid-card-footer">\
          <span></span>\
          <span class="view-details-link">View Details &rarr;</span>\
        </div>\
      </div>\
    ';
  }

  function renderLoading(container) {
    container.innerHTML = '\
      <div class="empty-state">\
        <div class="empty-state-icon">&#x1F504;</div>\
        <div class="empty-state-title">Loading...</div>\
        <div class="empty-state-text">Fetching latest progress from Supabase.</div>\
      </div>\
    ';
  }

  function renderEmptyState(container, offline, error) {
    let html = '\
      <div class="empty-state">\
        <div class="empty-state-icon">&#x1F4CA;</div>\
        <div class="empty-state-title">No data yet</div>\
        <div class="empty-state-text">\
          No progress data found for your family code. Make sure your kids\' apps are syncing to Supabase.\
        </div>\
    ';

    if (offline) {
      html += '<div class="status-banner status-warning mt-16">Could not connect to Supabase. Check your connection and settings.</div>';
    }

    html += '\
        <div class="mt-16">\
          <a href="#/settings" class="btn btn-primary">Check Settings</a>\
        </div>\
      </div>\
    ';
    container.innerHTML = html;
  }

  function renderSetupPrompt(container) {
    container.innerHTML = '\
      <div class="empty-state">\
        <div class="empty-state-icon">&#x1F527;</div>\
        <div class="empty-state-title">Setup Required</div>\
        <div class="empty-state-text">\
          Connect to Supabase to start tracking your kids\' progress.\
        </div>\
        <div class="mt-16">\
          <a href="#/settings" class="btn btn-primary">Go to Settings</a>\
        </div>\
      </div>\
    ';
  }

  function esc(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }
}
