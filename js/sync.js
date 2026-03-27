/**
 * Supabase client for parent dashboard (read-only).
 * Fetches progress data via Supabase REST API.
 */
const SupabaseSync = (() => {
  'use strict';

  const PARENT_CONFIG_KEY = 'parent-dashboard-config';

  function getConfig() {
    try {
      const raw = localStorage.getItem(PARENT_CONFIG_KEY);
      if (!raw) return { familyCode: '', supabaseUrl: '', supabaseKey: '' };
      return JSON.parse(raw);
    } catch {
      return { familyCode: '', supabaseUrl: '', supabaseKey: '' };
    }
  }

  function setConfig(config) {
    const current = getConfig();
    const next = { ...current, ...config };
    localStorage.setItem(PARENT_CONFIG_KEY, JSON.stringify(next));
    return next;
  }

  function clearConfig() {
    localStorage.removeItem(PARENT_CONFIG_KEY);
  }

  function isConfigured() {
    const config = getConfig();
    return !!(config.familyCode && config.supabaseUrl && config.supabaseKey);
  }

  function supabaseHeaders(key) {
    return {
      'apikey': key,
      'Authorization': 'Bearer ' + key
    };
  }

  /** Fetch current progress for all kids in the family. */
  async function fetchFamilyProgress() {
    const config = getConfig();
    if (!isConfigured()) return [];

    const url = config.supabaseUrl + '/rest/v1/progress?family_code=eq.' +
      encodeURIComponent(config.familyCode) + '&order=kid_name,subject';
    const res = await fetch(url, { headers: supabaseHeaders(config.supabaseKey) });
    if (!res.ok) throw new Error('Fetch failed: ' + res.status);
    return res.json();
  }

  /** Fetch progress history for a specific kid (or all kids). */
  async function fetchProgressHistory(kidName) {
    const config = getConfig();
    if (!isConfigured()) return [];

    let url = config.supabaseUrl + '/rest/v1/progress_history?family_code=eq.' +
      encodeURIComponent(config.familyCode) + '&order=recorded_at.desc&limit=90';
    if (kidName) {
      url += '&kid_name=eq.' + encodeURIComponent(kidName);
    }
    const res = await fetch(url, { headers: supabaseHeaders(config.supabaseKey) });
    if (!res.ok) throw new Error('Fetch failed: ' + res.status);
    return res.json();
  }

  return Object.freeze({
    getConfig,
    setConfig,
    clearConfig,
    isConfigured,
    fetchFamilyProgress,
    fetchProgressHistory
  });
})();
