/**
 * Compare screen -- side-by-side comparison of kids across all 3 subjects.
 * Updated to use new Supabase-backed state format.
 */
function registerCompareScreen(router) {
  'use strict';

  router.register('compare', (container) => {
    document.getElementById('tabbar').classList.remove('hidden');
    document.getElementById('back-btn').classList.add('hidden');
    document.getElementById('topbar-title').textContent = 'Compare';

    const state = ParentState.load();
    const kidNames = ParentState.getKids(state);

    if (kidNames.length < 2) {
      container.innerHTML = '\
        <div class="empty-state">\
          <div class="empty-state-icon">&#x1F465;</div>\
          <div class="empty-state-title">Need two kids to compare</div>\
          <div class="empty-state-text">\
            ' + (kidNames.length === 0
              ? 'No kids have synced yet. Make sure your kids\' apps are syncing to Supabase.'
              : 'Only ' + esc(kidNames[0]) + '\'s data is available. Once a second child syncs, you\'ll see a comparison here.'
            ) + '\
          </div>\
        </div>\
      ';
      return;
    }

    // Use first two kids
    const nameA = kidNames[0];
    const nameB = kidNames[1];
    const progA = ParentState.getKidProgress(state, nameA);
    const progB = ParentState.getKidProgress(state, nameB);

    if (!progA || !progB) {
      container.innerHTML = '\
        <div class="empty-state">\
          <div class="empty-state-title">Not enough data to compare</div>\
        </div>\
      ';
      return;
    }

    let html = '<div class="screen-padding">';

    // Stars comparison by subject
    html += renderStarsComparison(nameA, nameB, progA, progB);

    // Accuracy comparison
    html += renderAccuracyComparison(nameA, nameB, progA, progB);

    // Completion comparison
    html += renderCompletionComparison(nameA, nameB, progA, progB);

    // Summary stats
    html += renderSummaryStats(nameA, nameB, progA, progB);

    // Friendly notes
    html += renderFriendlyNotes(nameA, nameB, progA, progB);

    html += '</div>';
    container.innerHTML = html;
  });

  function renderStarsComparison(nameA, nameB, a, b) {
    const subjects = [
      { label: 'Filipino', key: 'filipino', starsA: a.filipino.stars || 0, starsB: b.filipino.stars || 0 },
      { label: 'Math', key: 'math', starsA: a.math.stars || 0, starsB: b.math.stars || 0 },
      { label: 'Fractions', key: 'fractions', starsA: a.fractions.stars || 0, starsB: b.fractions.stars || 0 }
    ];

    const totalA = ParentState.totalStars(a);
    const totalB = ParentState.totalStars(b);
    const maxTotal = Math.max(totalA, totalB, 1);

    let html = '\
      <div class="compare-section">\
        <div class="compare-section-title">Stars Earned</div>\
        <div class="card">\
    ';

    for (const subj of subjects) {
      const maxSubj = Math.max(subj.starsA, subj.starsB, 1);
      html += '\
        <div class="text-xs text-muted mt-8 mb-8" style="margin-left: 72px;">' + subj.label + '</div>\
        <div class="compare-row">\
          <div class="compare-name">' + esc(nameA) + '</div>\
          <div class="compare-bar-track">\
            <div class="compare-bar-fill ' + subj.key + '" style="width: ' + ((subj.starsA / maxSubj) * 100) + '%">' + subj.starsA + '</div>\
          </div>\
        </div>\
        <div class="compare-row">\
          <div class="compare-name">' + esc(nameB) + '</div>\
          <div class="compare-bar-track">\
            <div class="compare-bar-fill ' + subj.key + '" style="width: ' + ((subj.starsB / maxSubj) * 100) + '%">' + subj.starsB + '</div>\
          </div>\
        </div>\
      ';
    }

    // Total
    html += '\
        <div class="text-xs text-muted mt-12 mb-8" style="margin-left: 72px;">Total</div>\
        <div class="compare-row">\
          <div class="compare-name">' + esc(nameA) + '</div>\
          <div class="compare-bar-track">\
            <div class="compare-bar-fill total" style="width: ' + ((totalA / maxTotal) * 100) + '%">' + totalA + '</div>\
          </div>\
        </div>\
        <div class="compare-row">\
          <div class="compare-name">' + esc(nameB) + '</div>\
          <div class="compare-bar-track">\
            <div class="compare-bar-fill total" style="width: ' + ((totalB / maxTotal) * 100) + '%">' + totalB + '</div>\
          </div>\
        </div>\
      </div>\
    </div>\
    ';

    return html;
  }

  function renderAccuracyComparison(nameA, nameB, a, b) {
    const subjects = [
      { label: 'Filipino', accA: a.filipino.accuracy || 0, accB: b.filipino.accuracy || 0 },
      { label: 'Math', accA: a.math.accuracy || 0, accB: b.math.accuracy || 0 },
      { label: 'Fractions', accA: a.fractions.accuracy || 0, accB: b.fractions.accuracy || 0 }
    ];

    let html = '\
      <div class="compare-section">\
        <div class="compare-section-title">Accuracy</div>\
        <div class="card">\
    ';

    for (const subj of subjects) {
      html += '\
        <div class="compare-stat">\
          <span class="compare-stat-label">' + subj.label + '</span>\
          <div class="compare-stat-values">\
            <div class="compare-stat-kid">\
              <div class="compare-stat-kid-name">' + esc(nameA) + '</div>\
              <div class="compare-stat-kid-value ' + ParentState.accuracyClass(subj.accA) + '">' + ParentState.formatAccuracy(subj.accA) + '</div>\
            </div>\
            <div class="compare-stat-kid">\
              <div class="compare-stat-kid-name">' + esc(nameB) + '</div>\
              <div class="compare-stat-kid-value ' + ParentState.accuracyClass(subj.accB) + '">' + ParentState.formatAccuracy(subj.accB) + '</div>\
            </div>\
          </div>\
        </div>\
      ';
    }

    html += '</div></div>';
    return html;
  }

  function renderCompletionComparison(nameA, nameB, a, b) {
    const subjects = [
      { label: 'Filipino', compA: a.filipino.completion || 0, compB: b.filipino.completion || 0 },
      { label: 'Math', compA: a.math.completion || 0, compB: b.math.completion || 0 },
      { label: 'Fractions', compA: a.fractions.completion || 0, compB: b.fractions.completion || 0 }
    ];

    let html = '\
      <div class="compare-section">\
        <div class="compare-section-title">Completion</div>\
        <div class="card">\
    ';

    for (const subj of subjects) {
      html += '\
        <div class="compare-stat">\
          <span class="compare-stat-label">' + subj.label + '</span>\
          <div class="compare-stat-values">\
            <div class="compare-stat-kid">\
              <div class="compare-stat-kid-name">' + esc(nameA) + '</div>\
              <div class="compare-stat-kid-value">' + Math.round(subj.compA * 100) + '%</div>\
            </div>\
            <div class="compare-stat-kid">\
              <div class="compare-stat-kid-name">' + esc(nameB) + '</div>\
              <div class="compare-stat-kid-value">' + Math.round(subj.compB * 100) + '%</div>\
            </div>\
          </div>\
        </div>\
      ';
    }

    html += '</div></div>';
    return html;
  }

  function renderSummaryStats(nameA, nameB, a, b) {
    const streakA = ParentState.bestStreak(a);
    const streakB = ParentState.bestStreak(b);
    const overallA = Math.round(ParentState.overallCompletion(a) * 100);
    const overallB = Math.round(ParentState.overallCompletion(b) * 100);

    return '\
      <div class="compare-section">\
        <div class="compare-section-title">Overall</div>\
        <div class="card">\
          <div class="compare-stat">\
            <span class="compare-stat-label">Best Streak</span>\
            <div class="compare-stat-values">\
              <div class="compare-stat-kid">\
                <div class="compare-stat-kid-name">' + esc(nameA) + '</div>\
                <div class="compare-stat-kid-value">' + streakA + ' days</div>\
              </div>\
              <div class="compare-stat-kid">\
                <div class="compare-stat-kid-name">' + esc(nameB) + '</div>\
                <div class="compare-stat-kid-value">' + streakB + ' days</div>\
              </div>\
            </div>\
          </div>\
          <div class="compare-stat">\
            <span class="compare-stat-label">Overall Completion</span>\
            <div class="compare-stat-values">\
              <div class="compare-stat-kid">\
                <div class="compare-stat-kid-name">' + esc(nameA) + '</div>\
                <div class="compare-stat-kid-value">' + overallA + '%</div>\
              </div>\
              <div class="compare-stat-kid">\
                <div class="compare-stat-kid-name">' + esc(nameB) + '</div>\
                <div class="compare-stat-kid-value">' + overallB + '%</div>\
              </div>\
            </div>\
          </div>\
        </div>\
      </div>\
    ';
  }

  function renderFriendlyNotes(nameA, nameB, a, b) {
    const notes = [];

    // Stars comparison
    const totalA = ParentState.totalStars(a);
    const totalB = ParentState.totalStars(b);

    if (totalA !== totalB) {
      const leader = totalA > totalB ? nameA : nameB;
      notes.push(esc(leader) + ' has earned more total stars.');
    } else {
      notes.push('Both kids have earned the same number of total stars -- great teamwork!');
    }

    // Per-subject accuracy leaders
    const subjects = ['filipino', 'math', 'fractions'];
    const labels = { filipino: 'Filipino', math: 'Math', fractions: 'Fractions' };
    for (const subj of subjects) {
      const accA = a[subj].accuracy || 0;
      const accB = b[subj].accuracy || 0;
      if (Math.abs(accA - accB) > 0.05) {
        const leader = accA > accB ? nameA : nameB;
        notes.push(esc(leader) + ' has higher accuracy in ' + labels[subj] + '.');
      }
    }

    if (notes.length === 0) {
      notes.push('Both kids are progressing at a similar pace. Keep up the great work!');
    }

    return '\
      <div class="compare-section">\
        <div class="compare-section-title">Notes</div>\
        ' + notes.map(function (n) { return '<div class="compare-note">' + n + '</div>'; }).join('') + '\
      </div>\
    ';
  }

  function esc(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }
}
