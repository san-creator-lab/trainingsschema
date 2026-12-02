import { renderProgressView } from './charts.js';
import { store } from './store.js';
import { restTimer } from './timer.js';
import { renderLogboekView } from './ui-logboek.js';
import { focusSchemaExercise, renderSchemaView } from './ui-schema.js';
import { getNextSplitType, renderTrainingView, saveCurrentWorkout, updateSaveButtonCount } from './ui-training.js';

const viewEl = document.getElementById('view');
const toastEl = document.getElementById('toast');
const barEl = document.getElementById('bar');
const progEl = document.getElementById('bar-prog');
const tmEl = document.getElementById('tm');
const idleCtrls = document.getElementById('t-idle-ctrls');
const runCtrls = document.getElementById('t-run-ctrls');
const pauseBtn = document.getElementById('t-pause');
const saveBtn = document.getElementById('save');

let curView = 'training'; // 'training' | 'voortgang' | 'logboek' | 'schema'
let curSplit = location.hash === '#b' ? 'B' : location.hash === '#a' ? 'A' : getNextSplitType();
let toastTimer = null;

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 3200);
}

function applyTheme(theme) {
  if (theme === 'light' || theme === 'dark') {
    document.documentElement.setAttribute('data-theme', theme);
  } else {
    document.documentElement.removeAttribute('data-theme');
  }
}

function updateNav() {
  document.querySelectorAll('#nav [data-view]').forEach(btn => {
    btn.setAttribute('aria-current', btn.dataset.view === curView ? 'page' : 'false');
  });
  document.body.classList.toggle('tB', curSplit === 'B');
  document.body.classList.toggle('tA', curSplit === 'A');
  // Toon Opslaan-knop prominent op Training-scherm, compact op andere schermen
  saveBtn.hidden = curView !== 'training';
}

function render() {
  updateNav();
  if (curView === 'training') {
    renderTrainingView(viewEl, {
      curSplit,
      onSelectSplit: nextSplit => {
        curSplit = nextSplit;
        try { history.replaceState(null, '', '#' + nextSplit.toLowerCase()); } catch (_) {}
        render();
        window.scrollTo({ top: 0 });
      },
      onEditExercise: (split, id) => {
        focusSchemaExercise(split, id);
        curView = 'schema';
        render();
        window.scrollTo({ top: 0 });
      },
      onToast: showToast
    });
  } else if (curView === 'voortgang') {
    renderProgressView(viewEl);
  } else if (curView === 'logboek') {
    renderLogboekView(viewEl, { onToast: showToast });
  } else if (curView === 'schema') {
    renderSchemaView(viewEl, {
      onToast: showToast,
      onThemeChange: applyTheme
    });
  }
  updateSaveButtonCount(curSplit);
}

// Top navigatie
document.querySelectorAll('#nav [data-view]').forEach(btn => {
  btn.addEventListener('click', () => {
    curView = btn.dataset.view;
    render();
    window.scrollTo({ top: 0 });
  });
});

// Rusttimer UI updates
restTimer.subscribe(snap => {
  tmEl.textContent = snap.label;
  const active = snap.state === 'running' || snap.state === 'paused';
  barEl.classList.toggle('go', snap.state === 'done');
  barEl.classList.toggle('running', active);
  barEl.classList.toggle('paused', snap.state === 'paused');
  idleCtrls.hidden = active;
  runCtrls.hidden = !active;
  pauseBtn.textContent = snap.state === 'paused' ? 'Hervat' : 'Pauze';
  progEl.style.transform = `scaleX(${snap.progress})`;
});

// Timer knoppen
document.getElementById('r90').addEventListener('click', () => restTimer.start(90));
document.getElementById('r150').addEventListener('click', () => restTimer.start(150));
pauseBtn.addEventListener('click', () => restTimer.togglePause());
document.getElementById('t-plus').addEventListener('click', () => restTimer.addSeconds(30));
document.getElementById('t-stop').addEventListener('click', () => restTimer.reset());
tmEl.addEventListener('click', () => {
  const s = restTimer.snapshot().state;
  if (s === 'done') restTimer.reset();
  else if (s === 'running' || s === 'paused') restTimer.togglePause();
});

// Opslaan knop
saveBtn.addEventListener('click', () => {
  if (saveCurrentWorkout(curSplit, showToast)) {
    render();
  }
});

// PWA installatie-knop (Android/Chrome/Edge)
let deferredPrompt = null;
const installBtn = document.getElementById('install-btn');
window.addEventListener('beforeinstallprompt', ev => {
  ev.preventDefault();
  deferredPrompt = ev;
  installBtn.hidden = false;
});
installBtn?.addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  installBtn.hidden = true;
});

// Service Worker registratie voor offline werking
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// Init
applyTheme(store.getSettings().theme);
render();
