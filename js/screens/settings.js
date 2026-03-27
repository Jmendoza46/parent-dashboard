/**
 * Settings screen -- Supabase connection config and data management.
 */
function registerSettingsScreen(router) {
  'use strict';

  router.register('settings', (container) => {
    document.getElementById('tabbar').classList.remove('hidden');
    document.getElementById('back-btn').classList.add('hidden');
    document.getElementById('topbar-title').textContent = 'Settings';

    render(container);
  });

  function render(container) {
    const config = SupabaseSync.getConfig();
    const configured = SupabaseSync.isConfigured();

    let html = '<div class="screen-padding">';

    // Connection Setup
    html += '\
      <div class="settings-section">\
        <div class="settings-section-title">Connection Setup</div>\
        <div class="card">\
          <div class="form-group">\
            <label class="form-label" for="family-code">Family Code</label>\
            <input type="text" id="family-code" class="form-input" maxlength="6"\
              placeholder="e.g. ABC123" value="' + esc(config.familyCode || '') + '">\
            <div class="form-hint">6-character code from your kids\' app</div>\
          </div>\
          <div class="form-group">\
            <label class="form-label" for="supabase-url">Supabase URL</label>\
            <input type="url" id="supabase-url" class="form-input"\
              placeholder="https://xxxxx.supabase.co" value="' + esc(config.supabaseUrl || '') + '">\
          </div>\
          <div class="form-group">\
            <label class="form-label" for="supabase-key">Supabase Anon Key</label>\
            <input type="password" id="supabase-key" class="form-input"\
              placeholder="eyJ..." value="' + esc(config.supabaseKey || '') + '">\
          </div>\
          <div class="flex gap-8 mt-8">\
            <button class="btn btn-primary btn-sm" id="save-config-btn">Save &amp; Connect</button>\
            <button class="btn btn-secondary btn-sm" id="test-conn-btn">Test Connection</button>\
          </div>\
          <div id="conn-status" class="mt-8"></div>\
        </div>\
      </div>\
    ';

    // Connection status indicator
    if (configured) {
      html += '\
        <div class="settings-section">\
          <div class="settings-item">\
            <div>\
              <div class="settings-item-label">Connection Status</div>\
              <div class="settings-item-detail" id="config-status-text">Configured -- tap "Test Connection" to verify</div>\
            </div>\
            <div class="status-dot status-dot-green" id="config-status-dot"></div>\
          </div>\
        </div>\
      ';
    }

    // Data Management
    html += '\
      <div class="settings-section">\
        <div class="settings-section-title">Data Management</div>\
        <div class="settings-item">\
          <div>\
            <div class="settings-item-label">Clear Cache</div>\
            <div class="settings-item-detail">Clear local cache and re-fetch from Supabase.</div>\
          </div>\
          <button class="btn btn-secondary btn-sm" id="clear-cache-btn">Clear</button>\
        </div>\
        <div class="settings-item">\
          <div>\
            <div class="settings-item-label">Reset Everything</div>\
            <div class="settings-item-detail">Clear all local data and connection config.</div>\
          </div>\
          <button class="btn btn-danger btn-sm" id="reset-all-btn">Reset</button>\
        </div>\
      </div>\
    ';

    // About
    html += '\
      <div class="settings-section">\
        <div class="settings-section-title">About</div>\
        <div class="card">\
          <div class="text-sm text-muted">\
            Parent Dashboard v2.0<br>\
            Data is fetched from Supabase and cached locally for offline use.\
          </div>\
        </div>\
      </div>\
    ';

    html += '</div>';
    container.innerHTML = html;

    bindEvents(container);
  }

  function bindEvents(container) {
    // Save & Connect
    const saveBtn = container.querySelector('#save-config-btn');
    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        const familyCode = (container.querySelector('#family-code').value || '').trim().toUpperCase();
        const supabaseUrl = (container.querySelector('#supabase-url').value || '').trim().replace(/\/+$/, '');
        const supabaseKey = (container.querySelector('#supabase-key').value || '').trim();

        // Validate
        if (!familyCode || familyCode.length < 1) {
          showConnStatus(container, 'error', 'Family code is required.');
          return;
        }
        if (!supabaseUrl || !supabaseUrl.startsWith('http')) {
          showConnStatus(container, 'error', 'Valid Supabase URL is required.');
          return;
        }
        if (!supabaseKey) {
          showConnStatus(container, 'error', 'Supabase anon key is required.');
          return;
        }

        SupabaseSync.setConfig({
          familyCode: familyCode,
          supabaseUrl: supabaseUrl,
          supabaseKey: supabaseKey
        });

        showConnStatus(container, 'success', 'Configuration saved. Testing connection...');
        testConnection(container);
      });
    }

    // Test Connection
    const testBtn = container.querySelector('#test-conn-btn');
    if (testBtn) {
      testBtn.addEventListener('click', () => {
        if (!SupabaseSync.isConfigured()) {
          showConnStatus(container, 'error', 'Save your config first.');
          return;
        }
        testConnection(container);
      });
    }

    // Clear Cache
    const clearCacheBtn = container.querySelector('#clear-cache-btn');
    if (clearCacheBtn) {
      clearCacheBtn.addEventListener('click', async () => {
        ParentState.clearCache();
        showConnStatus(container, 'success', 'Cache cleared. Fetching fresh data...');
        const result = await ParentState.refreshData();
        if (result.error) {
          showConnStatus(container, 'error', 'Cache cleared but could not fetch: ' + result.error);
        } else {
          const kidCount = ParentState.getKids(result.state).length;
          showConnStatus(container, 'success', 'Cache cleared and refreshed. Found ' + kidCount + ' kid(s).');
        }
      });
    }

    // Reset Everything
    const resetBtn = container.querySelector('#reset-all-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        showConfirmDialog(
          'Reset everything?',
          'This will clear all local data and your Supabase connection config. You will need to re-enter your settings.',
          () => {
            ParentState.resetAll();
            SupabaseSync.clearConfig();
            render(container);
          }
        );
      });
    }
  }

  async function testConnection(container) {
    showConnStatus(container, 'loading', 'Testing connection...');
    updateStatusDot(container, 'loading');

    try {
      const result = await ParentState.refreshData();
      if (result.error) {
        showConnStatus(container, 'error', 'Connection failed: ' + result.error);
        updateStatusDot(container, 'error');
      } else {
        const kidCount = ParentState.getKids(result.state).length;
        showConnStatus(container, 'success', 'Connected successfully! Found ' + kidCount + ' kid(s).');
        updateStatusDot(container, 'success');
      }
    } catch (err) {
      showConnStatus(container, 'error', 'Connection failed: ' + err.message);
      updateStatusDot(container, 'error');
    }
  }

  function showConnStatus(container, type, message) {
    const el = container.querySelector('#conn-status');
    if (!el) return;

    const classes = {
      success: 'status-banner status-success',
      error: 'status-banner status-error',
      loading: 'status-banner status-loading'
    };

    el.className = classes[type] || 'status-banner';
    el.textContent = message;
  }

  function updateStatusDot(container, status) {
    const dot = container.querySelector('#config-status-dot');
    const text = container.querySelector('#config-status-text');
    if (!dot) return;

    dot.className = 'status-dot';
    if (status === 'success') {
      dot.classList.add('status-dot-green');
      if (text) text.textContent = 'Connected';
    } else if (status === 'error') {
      dot.classList.add('status-dot-red');
      if (text) text.textContent = 'Connection failed';
    } else {
      dot.classList.add('status-dot-amber');
      if (text) text.textContent = 'Testing...';
    }
  }

  function showConfirmDialog(title, text, onConfirm) {
    const existing = document.querySelector('.dialog-overlay');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.className = 'dialog-overlay';
    overlay.innerHTML = '\
      <div class="dialog">\
        <div class="dialog-title">' + esc(title) + '</div>\
        <div class="dialog-text">' + esc(text) + '</div>\
        <div class="dialog-actions">\
          <button class="btn btn-secondary btn-sm" data-dialog-cancel>Cancel</button>\
          <button class="btn btn-danger btn-sm" data-dialog-confirm>Confirm</button>\
        </div>\
      </div>\
    ';

    document.body.appendChild(overlay);

    overlay.querySelector('[data-dialog-cancel]').addEventListener('click', () => {
      overlay.remove();
    });

    overlay.querySelector('[data-dialog-confirm]').addEventListener('click', () => {
      overlay.remove();
      onConfirm();
    });

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) overlay.remove();
    });
  }

  function esc(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }
}
