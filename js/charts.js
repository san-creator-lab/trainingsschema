import { esc, fmtDate, fmtShortDate, kgText, nl, store } from './store.js';

let selectedExId = null;
let selectedMetric = 'topKg'; // 'topKg' | 'bestE1RM' | 'volume'
let activePointIdx = null;

function pickDefaultExercise() {
  const groups = store.getAllKnownExercises();
  const all = [...groups.A, ...groups.B, ...groups.overig];
  if (selectedExId && all.some(e => e.id === selectedExId)) return selectedExId;
  // Kies eerste oefening met gelogde historie
  const withData = all.find(e => store.getExerciseHistory(e.id).length > 0);
  selectedExId = withData ? withData.id : (all[0]?.id || null);
  return selectedExId;
}

function metricValue(point, metric) {
  if (metric === 'bestE1RM') return point.bestE1RM;
  if (metric === 'volume') return point.volume;
  return point.topKg;
}

function metricLabel(metric) {
  if (metric === 'bestE1RM') return 'Geschatte 1RM (kg)';
  if (metric === 'volume') return 'Sessievolume (kg)';
  return 'Topgewicht (kg)';
}

function buildChartSVG(history, metric) {
  if (!history.length) {
    return `<div class="chart-empty">Nog geen metingen voor deze oefening. Sla eerst een training op om je voortgang te zien.</div>`;
  }

  const W = 560;
  const H = 220;
  const padL = 48;
  const padR = 20;
  const padT = 22;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const values = history.map(p => metricValue(p, metric));
  let minV = Math.min(...values);
  let maxV = Math.max(...values);
  if (minV === maxV) {
    const padVal = minV === 0 ? 10 : Math.max(2.5, minV * 0.12);
    minV = Math.max(0, minV - padVal);
    maxV = maxV + padVal;
  } else {
    const span = maxV - minV;
    minV = Math.max(0, minV - span * 0.15);
    maxV = maxV + span * 0.15;
  }

  const xFor = i => history.length === 1
    ? padL + plotW / 2
    : padL + (i / (history.length - 1)) * plotW;
  const yFor = v => padT + plotH - ((v - minV) / (maxV - minV)) * plotH;

  // Gridlines (4 levels)
  const ticks = 4;
  let gridSvg = '';
  for (let i = 0; i <= ticks; i++) {
    const v = minV + ((maxV - minV) * i) / ticks;
    const y = yFor(v);
    gridSvg += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" class="c-grid"/>`;
    gridSvg += `<text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" class="c-axis">${esc(nl(v, v < 20 ? 1 : 0))}</text>`;
  }

  const pts = history.map((p, i) => ({
    x: xFor(i),
    y: yFor(metricValue(p, metric)),
    v: metricValue(p, metric),
    p,
    i
  }));

  let lineSvg = '';
  if (pts.length >= 2) {
    const lineD = pts.map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(' ');
    const areaD = `${lineD} L${pts[pts.length - 1].x.toFixed(1)},${(padT + plotH).toFixed(1)} L${pts[0].x.toFixed(1)},${(padT + plotH).toFixed(1)} Z`;
    lineSvg = `<path d="${areaD}" class="c-area"/><path d="${lineD}" class="c-line"/>`;
  }

  // X-axis labels (max 5 evenly spaced)
  let xLabelsSvg = '';
  const step = Math.max(1, Math.ceil(pts.length / 5));
  pts.forEach((pt, i) => {
    if (i === 0 || i === pts.length - 1 || i % step === 0) {
      xLabelsSvg += `<text x="${pt.x.toFixed(1)}" y="${H - 8}" text-anchor="middle" class="c-axis">${esc(fmtShortDate(pt.p.d))}</text>`;
    }
  });

  const selIdx = activePointIdx != null && activePointIdx < pts.length ? activePointIdx : pts.length - 1;
  const dotsSvg = pts.map((pt, i) => `
    <g class="c-pt${i === selIdx ? ' active' : ''}" data-pt="${i}" tabindex="0" role="button" aria-label="${esc(fmtDate(pt.p.d))}: ${esc(nl(pt.v, 1))} kg">
      <circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="16" fill="transparent"/>
      <circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="${i === selIdx ? 6.5 : 4.5}" class="c-dot"/>
    </g>
  `).join('');

  const focusPt = pts[selIdx];
  const setsStr = focusPt.p.sets.map(s => `${nl(s[0])}×${s[1]}`).join(' · ');

  return `
    <div class="chart-wrap">
      <svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="${esc(metricLabel(metric))}">
        ${gridSvg}
        ${lineSvg}
        ${xLabelsSvg}
        ${dotsSvg}
      </svg>
      <div class="chart-detail">
        <div>
          <strong>${esc(fmtDate(focusPt.p.d))}</strong>
          <span class="mut">${esc(setsStr)}</span>
        </div>
        <div class="chart-detail-val">${esc(nl(focusPt.v, 1))} kg</div>
      </div>
    </div>
  `;
}

export function renderProgressView(container) {
  const exId = pickDefaultExercise();
  const groups = store.getAllKnownExercises();
  const stats = store.getOverallStats();
  const ex = exId ? store.findExercise(exId) : null;
  const history = exId ? store.getExerciseHistory(exId) : [];
  const prs = exId ? store.getExercisePRs(exId) : null;

  const optGroup = (label, list) => list.length
    ? `<optgroup label="${esc(label)}">${list.map(e => `<option value="${esc(e.id)}"${e.id === exId ? ' selected' : ''}>${esc(e.n)}</option>`).join('')}</optgroup>`
    : '';

  // PR-overzicht voor alle oefeningen in A en B
  const allPlanEx = [
    ...store.getPlan('A').map(e => ({ ...e, split: 'A' })),
    ...store.getPlan('B').map(e => ({ ...e, split: 'B' }))
  ];

  const prRows = allPlanEx.map(e => {
    const p = store.getExercisePRs(e.id);
    const last = store.lastEntry(e.id);
    const up = store.isProgressionReady(e, last);
    return `
      <button class="pr-row${e.id === exId ? ' active' : ''}" data-pick="${esc(e.id)}">
        <span class="pill p${e.split}">${e.split}</span>
        <span class="pr-row-name">
          <strong>${esc(e.n)}</strong>
          ${up ? `<span class="up">Omhoog: ${esc(kgText(e, (p?.latest.topKg || 0) + (e.st || 2.5)))}</span>` : ''}
        </span>
        <span class="pr-row-val">
          ${p ? `<b>${esc(kgText(e, p.maxKg))}</b><small>e1RM ${esc(nl(p.bestE1RM, 1))} kg</small>` : '<small class="mut">Nog geen data</small>'}
        </span>
      </button>
    `;
  }).join('');

  container.innerHTML = `
    <div class="stat-strip">
      <div class="stat-box"><span>Trainingen</span><b>${stats.totalSessions}</b></div>
      <div class="stat-box"><span>Totaal sets</span><b>${stats.totalSets}</b></div>
      <div class="stat-box"><span>Totaal volume</span><b>${esc(nl(stats.totalVolume, 0))} kg</b></div>
    </div>

    <section class="card">
      <div class="card-head">
        <h2>Voortgang per oefening</h2>
      </div>
      <label class="sel-wrap">
        <span class="sr-only">Kies oefening</span>
        <select id="prog-ex" class="sel">
          ${optGroup('Training A — Borst, schouders, triceps', groups.A)}
          ${optGroup('Training B — Rug, biceps, benen', groups.B)}
          ${optGroup('Overige gelogde oefeningen', groups.overig)}
        </select>
      </label>

      <div class="seg" role="tablist" aria-label="Grafiek-metriek">
        <button class="seg-btn" role="tab" aria-selected="${selectedMetric === 'topKg'}" data-metric="topKg">Topgewicht</button>
        <button class="seg-btn" role="tab" aria-selected="${selectedMetric === 'bestE1RM'}" data-metric="bestE1RM">e1RM</button>
        <button class="seg-btn" role="tab" aria-selected="${selectedMetric === 'volume'}" data-metric="volume">Volume</button>
      </div>

      ${prs ? `
        <div class="pr-grid">
          <div class="pr-card">
            <span class="pr-lbl">PR Gewicht</span>
            <b>${esc(kgText(ex, prs.maxKg))}</b>
            <small>${esc(fmtShortDate(prs.maxKgDate))}</small>
          </div>
          <div class="pr-card">
            <span class="pr-lbl">Beste e1RM</span>
            <b>${esc(nl(prs.bestE1RM, 1))} kg</b>
            <small>${esc(fmtShortDate(prs.bestE1RMDate))}</small>
          </div>
          <div class="pr-card">
            <span class="pr-lbl">Max volume</span>
            <b>${esc(nl(prs.maxVol, 0))} kg</b>
            <small>${esc(fmtShortDate(prs.maxVolDate))}</small>
          </div>
        </div>
      ` : ''}

      ${buildChartSVG(history, selectedMetric)}
    </section>

    <section class="card">
      <div class="card-head">
        <h2>Persoonlijke records (PR's)</h2>
        <span class="mut">Tik op een oefening voor de grafiek</span>
      </div>
      <div class="pr-list">${prRows}</div>
    </section>
  `;

  container.querySelector('#prog-ex')?.addEventListener('change', ev => {
    selectedExId = ev.target.value;
    activePointIdx = null;
    renderProgressView(container);
  });

  container.querySelectorAll('[data-metric]').forEach(btn => {
    btn.addEventListener('click', () => {
      selectedMetric = btn.dataset.metric;
      renderProgressView(container);
    });
  });

  container.querySelectorAll('[data-pt]').forEach(el => {
    el.addEventListener('click', () => {
      activePointIdx = Number(el.dataset.pt);
      renderProgressView(container);
    });
  });

  container.querySelectorAll('[data-pick]').forEach(btn => {
    btn.addEventListener('click', () => {
      selectedExId = btn.dataset.pick;
      activePointIdx = null;
      renderProgressView(container);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });
}
