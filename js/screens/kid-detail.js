/**
 * Kid Detail screen -- per-kid detailed progress with history and recommendations.
 * Uses Supabase-fetched data from state cache.
 */
function registerKidDetailScreen(router) {
  'use strict';

  router.register('kid', (container, params) => {
    const name = decodeURIComponent(params.name || '');
    document.getElementById('tabbar').classList.remove('hidden');

    const backBtn = document.getElementById('back-btn');
    backBtn.classList.remove('hidden');
    backBtn.onclick = () => { window.location.hash = '#/home'; };

    document.getElementById('topbar-title').textContent = name;

    const state = ParentState.load();
    const progress = ParentState.getKidProgress(state, name);

    if (!progress) {
      container.innerHTML = '\
        <div class="empty-state">\
          <div class="empty-state-icon">&#x1F50D;</div>\
          <div class="empty-state-title">No data for ' + esc(name) + '</div>\
          <div class="empty-state-text">\
            This child hasn\'t synced any progress yet. Check that the family code matches.\
          </div>\
        </div>\
      ';
      return;
    }

    const lastUpdated = ParentState.getKidLastUpdated(state, name);
    const history = ParentState.getKidHistory(state, name);

    let html = '<div class="screen-padding">';

    // Header
    html += '\
      <div class="detail-header">\
        <div class="detail-name">' + esc(name) + '</div>\
        <div class="detail-synced">Last synced: ' + ParentState.formatRelativeTime(lastUpdated) + '</div>\
      </div>\
    ';

    // Subject cards
    html += renderSubjectCard('Filipino', 'Matuto Tayo!', 'filipino', progress.filipino);
    html += renderSubjectCard('Math', 'Multiply Master!', 'math', progress.math);
    html += renderSubjectCard('Fractions', 'Fraction Hero!', 'fractions', progress.fractions);

    // Progress over time chart (from history)
    if (history.length >= 2) {
      html += renderChart(history);
    }

    // Recommendations
    html += renderRecommendations(progress);

    html += '</div>';
    container.innerHTML = html;
  });

  function renderSubjectCard(title, subtitle, subject, subjectData) {
    var completionPct = Math.round((subjectData.completion || 0) * 100);
    var data = subjectData.data || {};

    // Subject-specific detail line
    var detailLine = '';
    if (subject === 'filipino') {
      var lessons = data.lessonsCompleted || 0;
      var totalLessons = data.totalLessons || 42;
      var words = data.wordsLearned || 0;
      detailLine = lessons + '/' + totalLessons + ' lessons &middot; ' + words + ' words learned';
    } else if (subject === 'math') {
      var tables = data.tablesMastered || 0;
      var totalTables = data.totalTables || 10;
      detailLine = tables + '/' + totalTables + ' tables mastered';
    } else if (subject === 'fractions') {
      var topics = data.topicsMastered || 0;
      var totalTopics = data.totalTopics || 12;
      detailLine = topics + '/' + totalTopics + ' topics mastered';
    }

    return '\
      <div class="card subject-card">\
        <div class="subject-card-header">\
          <div>\
            <div class="subject-title ' + subject + '">' + title + '</div>\
            <div class="subject-subtitle">' + subtitle + '</div>\
          </div>\
        </div>\
        <div class="flex justify-between mb-8">\
          <span class="text-xs text-muted">' + detailLine + '</span>\
          <span class="text-xs font-bold">' + completionPct + '%</span>\
        </div>\
        <div class="progress-bar-track">\
          <div class="progress-bar-fill ' + subject + '" style="width: ' + Math.min(completionPct, 100) + '%"></div>\
        </div>\
        <div class="stat-grid">\
          <div class="stat-item">\
            <span class="stat-label">Accuracy</span>\
            <span class="stat-value ' + ParentState.accuracyClass(subjectData.accuracy) + '">' + ParentState.formatAccuracy(subjectData.accuracy) + '</span>\
          </div>\
          <div class="stat-item">\
            <span class="stat-label">Stars</span>\
            <span class="stat-value">' + (subjectData.stars || 0) + '</span>\
          </div>\
          <div class="stat-item">\
            <span class="stat-label">Streak</span>\
            <span class="stat-value">' + (subjectData.streak || 0) + ' days</span>\
          </div>\
          <div class="stat-item">\
            <span class="stat-label">Completion</span>\
            <span class="stat-value">' + completionPct + '%</span>\
          </div>\
        </div>\
      </div>\
    ';
  }

  function renderChart(history) {
    // Group history by date, aggregate stars per subject
    var byDate = {};
    for (var i = 0; i < history.length; i++) {
      var entry = history[i];
      var dateKey = (entry.recorded_at || '').substring(0, 10);
      if (!dateKey) continue;
      if (!byDate[dateKey]) {
        byDate[dateKey] = { filipino: 0, math: 0, fractions: 0 };
      }
      if (entry.subject === 'filipino' || entry.subject === 'math' || entry.subject === 'fractions') {
        byDate[dateKey][entry.subject] = entry.stars || 0;
      }
    }

    var dates = Object.keys(byDate).sort();
    // Show up to 10 most recent
    var recentDates = dates.slice(-10);

    if (recentDates.length < 2) return '';

    var maxStars = 1;
    for (var j = 0; j < recentDates.length; j++) {
      var d = byDate[recentDates[j]];
      maxStars = Math.max(maxStars, d.filipino, d.math, d.fractions);
    }

    var barsHtml = '';
    for (var k = 0; k < recentDates.length; k++) {
      var dateKey2 = recentDates[k];
      var vals = byDate[dateKey2];
      var fH = Math.max((vals.filipino / maxStars) * 120, 2);
      var mH = Math.max((vals.math / maxStars) * 120, 2);
      var tH = Math.max((vals.fractions / maxStars) * 120, 2);
      var parts = dateKey2.split('-');
      var dateLabel = parseInt(parts[1], 10) + '/' + parseInt(parts[2], 10);

      barsHtml += '\
        <div class="bar-group">\
          <div class="bar-stack">\
            <div class="bar filipino" style="height: ' + fH + 'px"></div>\
            <div class="bar math" style="height: ' + mH + 'px"></div>\
            <div class="bar fractions" style="height: ' + tH + 'px"></div>\
          </div>\
          <div class="bar-label">' + dateLabel + '</div>\
        </div>\
      ';
    }

    return '\
      <div class="history-section">\
        <div class="section-title">Stars Over Time</div>\
        <div class="card">\
          <div class="chart-container">\
            <div class="bar-chart">' + barsHtml + '</div>\
            <div class="chart-legend">\
              <div class="legend-item"><div class="legend-dot filipino"></div>Filipino</div>\
              <div class="legend-item"><div class="legend-dot math"></div>Math</div>\
              <div class="legend-item"><div class="legend-dot fractions"></div>Fractions</div>\
            </div>\
          </div>\
        </div>\
      </div>\
    ';
  }

  function renderRecommendations(progress) {
    var subjects = [
      { name: 'Filipino', accuracy: progress.filipino.accuracy || 0, completion: progress.filipino.completion || 0 },
      { name: 'Math', accuracy: progress.math.accuracy || 0, completion: progress.math.completion || 0 },
      { name: 'Fractions', accuracy: progress.fractions.accuracy || 0, completion: progress.fractions.completion || 0 }
    ];

    var needsAttention = subjects.filter(function (s) { return s.accuracy < 0.70; });
    var doingGreat = subjects.filter(function (s) { return s.accuracy >= 0.85; });
    var keepGoing = subjects.filter(function (s) { return s.accuracy >= 0.70 && s.completion < 0.5; });

    if (needsAttention.length === 0 && doingGreat.length === 0 && keepGoing.length === 0) {
      return '';
    }

    var html = '<div class="recommendations"><div class="section-title">Recommendations</div>';

    if (needsAttention.length > 0) {
      html += '\
        <div class="rec-item rec-attention">\
          <strong>Could use more practice</strong>\
          ' + needsAttention.map(function (s) {
            return s.name + ' accuracy is at ' + Math.round(s.accuracy * 100) + '%. A bit more practice will help build confidence.';
          }).join(' ') + '\
        </div>\
      ';
    }

    if (doingGreat.length > 0) {
      html += '\
        <div class="rec-item rec-great">\
          <strong>Doing great!</strong>\
          ' + doingGreat.map(function (s) {
            return s.name + ' accuracy is ' + Math.round(s.accuracy * 100) + '% -- excellent work!';
          }).join(' ') + '\
        </div>\
      ';
    }

    if (keepGoing.length > 0) {
      html += '\
        <div class="rec-item rec-keep">\
          <strong>Keep going</strong>\
          ' + keepGoing.map(function (s) {
            return s.name + ' has good accuracy (' + Math.round(s.accuracy * 100) + '%) but still plenty to explore. Encourage more practice!';
          }).join(' ') + '\
        </div>\
      ';
    }

    html += '</div>';
    return html;
  }

  function esc(str) {
    var div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }
}
