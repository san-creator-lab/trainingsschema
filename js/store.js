import { DEFAULT_PLAN, DEFAULT_SCHEDULE, INITIAL_NAMES, INITIAL_SEED_LOG } from './data.js';

const LS_STATE = 'schema-sander-app-v1';
const LS_LEGACY = 'schema-sander-state';
const LS_DRAFT = 'schema-sander-draft2';

export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

export const nl = (n, maxFrac = 2) => Number(n).toLocaleString('nl-NL', { maximumFractionDigits: maxFrac });

export const num = v => {
  const x = parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(x) ? x : null;
};

export const pad = n => String(n).padStart(2, '0');

export const isoDate = (d = new Date()) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const fmtDate = s =>
  new Date(s + 'T12:00').toLocaleDateString('nl-NL', { weekday: 'short', day: 'numeric', month: 'short' });

export const fmtShortDate = s =>
  new Date(s + 'T12:00').toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' });

export const kgText = (ex, kg) => {
  if (kg == null) return '–';
  if (ex && ex.bw) return kg > 0 ? `LG + ${nl(kg)} kg` : 'Lichaamsgewicht';
  return `${nl(kg)} kg`;
};

export const calcE1RM = (kg, reps) => {
  if (!kg || kg <= 0 || !reps || reps <= 0) return 0;
  if (reps === 1) return kg;
  return kg * (1 + reps / 30);
};

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function defaultState() {
  return {
    v: 1,
    at: Date.now(),
    log: clone(INITIAL_SEED_LOG),
    plan: null,
    schedule: clone(DEFAULT_SCHEDULE),
    names: clone(INITIAL_NAMES),
    settings: {
      theme: 'auto',
      sound: true,
      vibrate: true,
      notify: false
    }
  };
}

class WorkoutStore {
  constructor() {
    this.state = this._load();
    this.draft = this._loadDraft();
    this.listeners = new Set();
  }

  _load() {
    try {
      const raw = localStorage.getItem(LS_STATE);
      if (raw) {
        const parsed = JSON.parse(raw);
        return this._normalize(parsed);
      }
      // Migreer eventuele bestaande data uit het prototype
      const legacy = localStorage.getItem(LS_LEGACY);
      if (legacy) {
        const parsed = JSON.parse(legacy);
        const migrated = this._normalize(parsed);
        this._saveRaw(migrated);
        return migrated;
      }
    } catch (_) {
      // val terug op default
    }
    const fresh = defaultState();
    this._saveRaw(fresh);
    return fresh;
  }

  _normalize(s) {
    const base = defaultState();
    return {
      v: 1,
      at: s.at || Date.now(),
      log: Array.isArray(s.log) ? s.log : base.log,
      plan: s.plan && s.plan.A && s.plan.B ? s.plan : null,
      schedule: Array.isArray(s.schedule) && s.schedule.length === 7 ? s.schedule : base.schedule,
      names: { ...base.names, ...(s.names || {}) },
      settings: { ...base.settings, ...(s.settings || {}) }
    };
  }

  _saveRaw(st) {
    st.at = Date.now();
    try {
      localStorage.setItem(LS_STATE, JSON.stringify(st));
    } catch (_) {}
  }

  _loadDraft() {
    try {
      return JSON.parse(localStorage.getItem(LS_DRAFT) || '{}') || {};
    } catch (_) {
      return {};
    }
  }

  saveDraft() {
    try {
      localStorage.setItem(LS_DRAFT, JSON.stringify(this.draft));
    } catch (_) {}
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    this._saveRaw(this.state);
    this.listeners.forEach(fn => fn(this.state));
  }

  // --- Schema & Oefeningen ---
  getPlan(type) {
    return (this.state.plan && this.state.plan[type]) || DEFAULT_PLAN[type].ex;
  }

  getSplitTitle(type) {
    return DEFAULT_PLAN[type].t;
  }

  hasCustomPlan() {
    return Boolean(this.state.plan);
  }

  ensureCustomPlan() {
    if (!this.state.plan) {
      this.state.plan = {
        A: clone(DEFAULT_PLAN.A.ex),
        B: clone(DEFAULT_PLAN.B.ex)
      };
    }
  }

  findExercise(id) {
    const all = [
      ...this.getPlan('A'),
      ...this.getPlan('B'),
      ...DEFAULT_PLAN.A.ex,
      ...DEFAULT_PLAN.B.ex
    ];
    return all.find(x => x.id === id) || null;
  }

  getExerciseName(id) {
    const ex = this.findExercise(id);
    return ex ? ex.n : (this.state.names[id] || id);
  }

  getAllKnownExercises() {
    const seen = new Set();
    const groups = { A: [], B: [], overig: [] };

    for (const type of ['A', 'B']) {
      for (const ex of this.getPlan(type)) {
        seen.add(ex.id);
        groups[type].push(ex);
      }
    }
    // Oefeningen die ooit gelogd zijn maar niet meer in het actieve schema staan
    for (const s of this.state.log) {
      for (const id of Object.keys(s.ex || {})) {
        if (!seen.has(id)) {
          seen.add(id);
          groups.overig.push({ id, n: this.getExerciseName(id), s: 3, lo: 8, hi: 12 });
        }
      }
    }
    return groups;
  }

  addExercise(type, exercise) {
    this.ensureCustomPlan();
    const id = exercise.id || ('c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5));
    const entry = {
      id,
      n: exercise.n.trim(),
      s: Math.min(12, Math.max(1, Math.round(exercise.s || 3))),
      lo: Math.max(1, Math.round(exercise.lo || 8)),
      hi: Math.max(1, Math.round(exercise.hi || exercise.lo || 12)),
      kg: exercise.kg != null ? exercise.kg : null,
      st: exercise.st > 0 ? exercise.st : 2.5,
      r: exercise.r != null ? Math.max(0, Math.round(exercise.r)) : (exercise.c ? 150 : 90)
    };
    if (entry.hi < entry.lo) [entry.lo, entry.hi] = [entry.hi, entry.lo];
    if (exercise.bw) entry.bw = 1;
    if (exercise.c) entry.c = 1;
    if (exercise.note && exercise.note.trim()) entry.note = exercise.note.trim();
    if (exercise.ss && exercise.ss.trim()) entry.ss = exercise.ss.trim();

    this.state.plan[type].push(entry);
    this.state.names[id] = entry.n;
    this.emit();
    return entry;
  }

  updateExercise(type, id, patch) {
    this.ensureCustomPlan();
    const list = this.state.plan[type];
    const idx = list.findIndex(x => x.id === id);
    if (idx === -1) return null;
    const prev = list[idx];
    const next = {
      ...prev,
      n: (patch.n ?? prev.n).trim(),
      s: Math.min(12, Math.max(1, Math.round(patch.s ?? prev.s))),
      lo: Math.max(1, Math.round(patch.lo ?? prev.lo)),
      hi: Math.max(1, Math.round(patch.hi ?? prev.hi)),
      kg: patch.kg !== undefined ? patch.kg : prev.kg,
      st: patch.st > 0 ? patch.st : (prev.st || 2.5),
      r: patch.r != null ? Math.max(0, Math.round(patch.r)) : (prev.r ?? (prev.c ? 150 : 90))
    };
    if (next.hi < next.lo) [next.lo, next.hi] = [next.hi, next.lo];
    if (patch.bw !== undefined) {
      if (patch.bw) next.bw = 1; else delete next.bw;
    }
    if (patch.c !== undefined) {
      if (patch.c) next.c = 1; else delete next.c;
    }
    if (patch.note !== undefined) {
      if (patch.note.trim()) next.note = patch.note.trim(); else delete next.note;
    }
    if (patch.ss !== undefined) {
      if (patch.ss.trim()) next.ss = patch.ss.trim(); else delete next.ss;
    }
    list[idx] = next;
    this.state.names[id] = next.n;
    this.emit();
    return next;
  }

  moveExercise(type, index, dir) {
    this.ensureCustomPlan();
    const list = this.state.plan[type];
    const target = index + dir;
    if (target < 0 || target >= list.length) return false;
    [list[index], list[target]] = [list[target], list[index]];
    this.emit();
    return true;
  }

  removeExercise(type, id) {
    this.ensureCustomPlan();
    const ex = this.state.plan[type].find(x => x.id === id);
    if (ex) this.state.names[id] = ex.n;
    this.state.plan[type] = this.state.plan[type].filter(x => x.id !== id);
    delete this.draft[id];
    this.saveDraft();
    this.emit();
  }

  resetPlan() {
    this.state.plan = null;
    this.state.schedule = clone(DEFAULT_SCHEDULE);
    this.emit();
  }

  // --- Weekindeling ---
  getSchedule() {
    return this.state.schedule || DEFAULT_SCHEDULE;
  }

  cycleScheduleDay(dayIdx) {
    const seq = ['', 'A', 'B'];
    const cur = this.state.schedule[dayIdx] || '';
    this.state.schedule[dayIdx] = seq[(seq.indexOf(cur) + 1) % seq.length];
    this.emit();
  }

  // --- Draft ---
  getDraft(id) {
    let d = this.draft[id];
    if (!d || Array.isArray(d)) {
      d = this.draft[id] = { n: null, rows: [] };
    }
    return d;
  }

  clearDraftForType(type) {
    for (const ex of this.getPlan(type)) {
      delete this.draft[ex.id];
    }
    this.saveDraft();
  }

  // --- Logboek ---
  getLog() {
    return this.state.log;
  }

  lastEntry(exId) {
    for (const s of this.state.log) {
      if (s.ex && s.ex[exId] && s.ex[exId].length) {
        return { d: s.d, sets: s.ex[exId] };
      }
    }
    return null;
  }

  saveSession(type, exMap, dateStr = isoDate()) {
    const idx = this.state.log.findIndex(s => s.d === dateStr && s.t === type);
    if (idx > -1) {
      this.state.log[idx].ex = { ...this.state.log[idx].ex, ...exMap };
    } else {
      this.state.log.unshift({ d: dateStr, t: type, ex: exMap });
      this.state.log.sort((a, b) => b.d.localeCompare(a.d));
    }
    // Bewaar namen van alle gelogde oefeningen
    for (const ex of this.getPlan(type)) {
      if (exMap[ex.id]) this.state.names[ex.id] = ex.n;
    }
    this.state.log = this.state.log.slice(0, 600);
    this.clearDraftForType(type);
    this.emit();
  }

  deleteSession(index) {
    if (index < 0 || index >= this.state.log.length) return;
    this.state.log.splice(index, 1);
    this.emit();
  }

  // --- Analytics & PR's ---
  isProgressionReady(ex, last) {
    if (!last || !last.sets || last.sets.length < ex.s) return false;
    return last.sets.every(r => r[1] >= ex.hi);
  }

  getExerciseHistory(exId) {
    const points = [];
    // Log is nieuwste-eerst; draai om voor chronologisch overzicht
    for (let i = this.state.log.length - 1; i >= 0; i--) {
      const s = this.state.log[i];
      const sets = s.ex && s.ex[exId];
      if (!sets || !sets.length) continue;
      let topKg = 0;
      let bestE1RM = 0;
      let volume = 0;
      let totalReps = 0;
      for (const [kg, reps] of sets) {
        const w = Number(kg) || 0;
        const r = Number(reps) || 0;
        if (w > topKg) topKg = w;
        const e1 = calcE1RM(w, r);
        if (e1 > bestE1RM) bestE1RM = e1;
        volume += w * r;
        totalReps += r;
      }
      points.push({
        d: s.d,
        t: s.t,
        sets,
        topKg,
        bestE1RM: Math.round(bestE1RM * 10) / 10,
        volume: Math.round(volume),
        totalReps
      });
    }
    return points;
  }

  getExercisePRs(exId) {
    const hist = this.getExerciseHistory(exId);
    if (!hist.length) return null;
    let maxKg = -1, maxKgDate = '';
    let bestE1RM = -1, bestE1RMDate = '';
    let maxVol = -1, maxVolDate = '';
    for (const p of hist) {
      if (p.topKg >= maxKg) { maxKg = p.topKg; maxKgDate = p.d; }
      if (p.bestE1RM >= bestE1RM) { bestE1RM = p.bestE1RM; bestE1RMDate = p.d; }
      if (p.volume >= maxVol) { maxVol = p.volume; maxVolDate = p.d; }
    }
    const latest = hist[hist.length - 1];
    const prev = hist.length >= 2 ? hist[hist.length - 2] : null;
    return {
      maxKg, maxKgDate,
      bestE1RM, bestE1RMDate,
      maxVol, maxVolDate,
      sessions: hist.length,
      latest,
      prev
    };
  }

  getOverallStats() {
    const totalSessions = this.state.log.length;
    let totalSets = 0;
    let totalVolume = 0;
    for (const s of this.state.log) {
      for (const sets of Object.values(s.ex || {})) {
        totalSets += sets.length;
        for (const [kg, reps] of sets) {
          totalVolume += (Number(kg) || 0) * (Number(reps) || 0);
        }
      }
    }
    return {
      totalSessions,
      totalSets,
      totalVolume: Math.round(totalVolume)
    };
  }

  // --- Instellingen & Back-up ---
  getSettings() {
    return this.state.settings;
  }

  updateSettings(patch) {
    this.state.settings = { ...this.state.settings, ...patch };
    this.emit();
  }

  exportJSON() {
    return JSON.stringify(this.state, null, 2);
  }

  importJSON(text) {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.log)) {
      throw new Error('Ongeldig back-upbestand');
    }
    this.state = this._normalize(parsed);
    this.emit();
  }
}

export const store = new WorkoutStore();
