/**
 * Immutable state management for Parent Dashboard.
 * Stores Supabase-fetched data in localStorage as a cache.
 * All functions return new state objects -- never mutate.
 */
const ParentState = (() => {
  'use strict';

  const STORAGE_KEY = 'parent-dashboard-state';

  /** Read current cached state from localStorage (returns a fresh copy). */
  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { lastFetched: null, kids: {}, history: {} };
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed.kids !== 'object') {
        return { lastFetched: null, kids: {}, history: {} };
      }
      return parsed;
    } catch {
      return { lastFetched: null, kids: {}, history: {} };
    }
  }

  /** Persist state to localStorage. */
  function save(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.error('Failed to save state:', err);
    }
  }

  /**
   * Fetch from Supabase and update local cache.
   * Returns the new state. Falls back to cached state on error.
   */
  async function refreshData() {
    const cached = load();

    try {
      const [progressRows, historyRows] = await Promise.all([
        SupabaseSync.fetchFamilyProgress(),
        SupabaseSync.fetchProgressHistory(null)
      ]);

      const newState = buildStateFromRows(progressRows, historyRows);
      save(newState);
      return { state: newState, error: null, offline: false };
    } catch (err) {
      console.error('Failed to refresh from Supabase:', err);
      return { state: cached, error: err.message, offline: true };
    }
  }

  /**
   * Build state from Supabase rows.
   * progress rows: { kid_name, subject, stars, streak, accuracy, completion, data, updated_at, ... }
   * history rows:  { kid_name, subject, stars, accuracy, completion, recorded_at, ... }
   */
  function buildStateFromRows(progressRows, historyRows) {
    const kids = {};

    for (const row of progressRows) {
      const name = row.kid_name;
      if (!kids[name]) {
        kids[name] = {};
      }
      kids[name][row.subject] = {
        stars: row.stars || 0,
        streak: row.streak || 0,
        accuracy: row.accuracy || 0,
        completion: row.completion || 0,
        data: row.data || {},
        updated_at: row.updated_at || null
      };
    }

    const history = {};

    for (const row of historyRows) {
      const name = row.kid_name;
      if (!history[name]) {
        history[name] = [];
      }
      history[name].push({
        subject: row.subject,
        stars: row.stars || 0,
        accuracy: row.accuracy || 0,
        completion: row.completion || 0,
        recorded_at: row.recorded_at || null,
        data: row.data || {}
      });
    }

    return {
      lastFetched: new Date().toISOString(),
      kids: kids,
      history: history
    };
  }

  /** Get list of kid names. */
  function getKids(state) {
    return Object.keys(state.kids || {});
  }

  /**
   * Get kid progress: { filipino, math, fractions } with latest data.
   * Each subject: { stars, streak, accuracy, completion, data, updated_at }
   */
  function getKidProgress(state, kidName) {
    const kidData = (state.kids || {})[kidName];
    if (!kidData) return null;

    const emptySubject = { stars: 0, streak: 0, accuracy: 0, completion: 0, data: {}, updated_at: null };
    return {
      filipino: kidData.filipino || { ...emptySubject },
      math: kidData.math || { ...emptySubject },
      fractions: kidData.fractions || { ...emptySubject }
    };
  }

  /** Get kid's history entries array. */
  function getKidHistory(state, kidName) {
    return (state.history || {})[kidName] || [];
  }

  /** Get the most recent updated_at across all subjects for a kid. */
  function getKidLastUpdated(state, kidName) {
    const progress = getKidProgress(state, kidName);
    if (!progress) return null;

    const dates = [
      progress.filipino.updated_at,
      progress.math.updated_at,
      progress.fractions.updated_at
    ].filter(Boolean);

    if (dates.length === 0) return null;
    return dates.sort().reverse()[0];
  }

  /** Get total stars across all 3 subjects. */
  function totalStars(progress) {
    if (!progress) return 0;
    return (progress.filipino.stars || 0) +
           (progress.math.stars || 0) +
           (progress.fractions.stars || 0);
  }

  /** Compute overall completion (average of 3 subjects). */
  function overallCompletion(progress) {
    if (!progress) return 0;
    return ((progress.filipino.completion || 0) +
            (progress.math.completion || 0) +
            (progress.fractions.completion || 0)) / 3;
  }

  /** Get best streak across all subjects. */
  function bestStreak(progress) {
    if (!progress) return 0;
    return Math.max(
      progress.filipino.streak || 0,
      progress.math.streak || 0,
      progress.fractions.streak || 0
    );
  }

  /** Get accuracy CSS class. */
  function accuracyClass(accuracy) {
    if (accuracy >= 0.85) return 'accuracy-green';
    if (accuracy >= 0.70) return 'accuracy-amber';
    return 'accuracy-red';
  }

  /** Format accuracy as percentage. */
  function formatAccuracy(accuracy) {
    return Math.round((accuracy || 0) * 100) + '%';
  }

  /** Format a date/datetime string for display. */
  function formatDate(dateStr) {
    if (!dateStr) return 'Never';
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    } catch {
      return dateStr;
    }
  }

  /** Format relative time (e.g., "3 minutes ago"). */
  function formatRelativeTime(dateStr) {
    if (!dateStr) return 'Never';
    try {
      const now = Date.now();
      const then = new Date(dateStr).getTime();
      const diffMs = now - then;
      const diffMin = Math.floor(diffMs / 60000);
      const diffHr = Math.floor(diffMs / 3600000);
      const diffDay = Math.floor(diffMs / 86400000);

      if (diffMin < 1) return 'Just now';
      if (diffMin < 60) return diffMin + ' minute' + (diffMin === 1 ? '' : 's') + ' ago';
      if (diffHr < 24) return diffHr + ' hour' + (diffHr === 1 ? '' : 's') + ' ago';
      return diffDay + ' day' + (diffDay === 1 ? '' : 's') + ' ago';
    } catch {
      return dateStr;
    }
  }

  /** Reset all cached data. */
  function resetAll() {
    const empty = { lastFetched: null, kids: {}, history: {} };
    save(empty);
    return empty;
  }

  /** Clear cache only (keeps config). */
  function clearCache() {
    return resetAll();
  }

  return Object.freeze({
    load,
    save,
    refreshData,
    getKids,
    getKidProgress,
    getKidHistory,
    getKidLastUpdated,
    totalStars,
    overallCompletion,
    bestStreak,
    accuracyClass,
    formatAccuracy,
    formatDate,
    formatRelativeTime,
    resetAll,
    clearCache
  });
})();
