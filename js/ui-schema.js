import { DAYS } from './data.js';
import { esc, isoDate, nl, num, store } from './store.js';

let editSplit = 'A';
let expandedId = null;

export function focusSchemaExercise(split, id) {
  editSplit = split;
  expandedId = id;
}

export function renderSchemaView(container, { onToast, onThemeChange }) {
  const list = store.getPlan(editSplit);
  const schedule = store.getSchedule();
  const settings = store.getSettings();

  const weekButtons = DAYS.map((day, idx) => {
    const val = schedule[idx] || '';
    return `
      <button type="button" class="day day-btn ${val}" data-day="${idx}" aria-label="${day}: ${val || 'Rustdag'}">
        ${day}<b>${val || '–'}</b>
      </button>
    `;
  }).join('');

  const exItems = list.map((e, idx) => {
    const isOpen = expandedId === e.id;
    const restSec = e.r != null ? e.r : (e.c ? 150 : 90);
    return `
      <div class="sch-item${isOpen ? ' open' : ''}" data-id="${esc(e.id)}">
        <div class="sch-head">
          <div class="sch-move">
            <button type="button" class="ico-btn" data-mv="-1" data-idx="${idx}" aria-label="Omhoog"${idx === 0 ? ' disabled' : ''}>↑</button>
            <button type="button" class="ico-btn" data-mv="1" data-idx="${idx}" aria-label="Omlaag"${idx === list.length - 1 ? ' disabled' : ''}>↓</button>
          </div>
          <button type="button" class="sch-title" data-toggle="${esc(e.id)}">
            <strong>${esc(e.n)}</strong>
            <small>${e.s} × ${e.lo}–${e.hi} · rust ${restSec}s${e.note ? ' · ' + esc(e.note) : ''}</small>
          </button>
        </div>
        ${isOpen ? `
          <form class="fg sch-form" data-edit-id="${esc(e.id)}">
            <label class="full">Naam<input name="n" required value="${esc(e.n)}"></label>
            <label>Sets<input name="s" inputmode="numeric" value="${e.s}"></label>
            <label>Startgewicht (kg)<input name="kg" inputmode="decimal" value="${e.kg != null ? nl(e.kg) : ''}" placeholder="Optioneel"></label>
            <label>Reps van<input name="lo" inputmode="numeric" value="${e.lo}"></label>
            <label>Reps tot<input name="hi" inputmode="numeric" value="${e.hi}"></label>
            <label>Verhogingsstap (kg)<input name="st" inputmode="decimal" value="${nl(e.st || 2.5)}"></label>
            <label>Rusttijd (sec)<input name="r" inputmode="numeric" value="${restSec}"></label>
            <label class="full">Instelling / notitie<input name="note" value="${esc(e.note || '')}" placeholder="Bijv. stoel 3, pulley 7"></label>
            <label class="full">Superset-label<input name="ss" value="${esc(e.ss || '')}" placeholder="Optioneel, bijv. Superset met lateral raise"></label>
            <label class="chk-inline full">
              <input type="checkbox" name="bw"${e.bw ? ' checked' : ''}>
              <span>Lichaamsgewicht-oefening (+kg extra)</span>
            </label>
            <div class="sch-actions full">
              <button type="submit" class="addb">Wijzigingen opslaan</button>
              <button type="button" class="lnk danger" data-rm="${esc(e.id)}">Oefening verwijderen</button>
            </div>
          </form>
        ` : ''}
      </div>
    `;
  }).join('');

  container.innerHTML = `
    <section class="card">
      <div class="card-head">
        <h2>Weekindeling</h2>
        <span class="mut">Tik op een dag om te wisselen (A / B / –)</span>
      </div>
      <div class="week">${weekButtons}</div>
    </section>

    <section class="card">
      <div class="card-head">
        <h2>Oefeningen bewerken</h2>
      </div>
      <div class="seg" role="tablist">
        <button type="button" class="seg-btn" role="tab" aria-selected="${editSplit === 'A'}" data-sp="A">Training A</button>
        <button type="button" class="seg-btn" role="tab" aria-selected="${editSplit === 'B'}" data-sp="B">Training B</button>
      </div>

      <div class="sch-list">${exItems || '<p class="empty">Geen oefeningen in deze training.</p>'}</div>

      <details class="add inner-add" id="sch-add">
        <summary>+ Nieuwe oefening toevoegen aan ${editSplit}</summary>
        <form class="fg" id="sch-add-form">
          <label class="full">Naam<input name="n" required autocomplete="off" placeholder="Bijv. Bulgarian split squat"></label>
          <label>Sets<input name="s" inputmode="numeric" value="3"></label>
          <label>Startgewicht (kg)<input name="kg" inputmode="decimal" placeholder="Optioneel"></label>
          <label>Reps van<input name="lo" inputmode="numeric" value="8"></label>
          <label>Reps tot<input name="hi" inputmode="numeric" value="12"></label>
          <label>Stap (kg)<input name="st" inputmode="decimal" value="2,5"></label>
          <label>Rusttijd (sec)<input name="r" inputmode="numeric" value="90"></label>
          <label class="full">Instelling of notitie<input name="note" autocomplete="off" placeholder="Optioneel"></label>
          <button type="submit" class="addb">Toevoegen aan training ${editSplit}</button>
        </form>
      </details>

      ${store.hasCustomPlan() ? `
        <div class="tools compact">
          <button type="button" class="lnk" id="reset-plan">Standaardschema herstellen</button>
        </div>
      ` : ''}
    </section>

    <section class="card">
      <div class="card-head">
        <h2>Instellingen & Back-up</h2>
      </div>
      <div class="set-row">
        <span>Thema</span>
        <div class="seg mini">
          <button type="button" class="seg-btn" aria-selected="${settings.theme === 'auto'}" data-th="auto">Auto</button>
          <button type="button" class="seg-btn" aria-selected="${settings.theme === 'light'}" data-th="light">Licht</button>
          <button type="button" class="seg-btn" aria-selected="${settings.theme === 'dark'}" data-th="dark">Donker</button>
        </div>
      </div>

      <label class="set-row toggle">
        <span>Geluid als rusttimer klaar is</span>
        <input type="checkbox" id="set-sound"${settings.sound ? ' checked' : ''}>
      </label>

      <label class="set-row toggle">
        <span>Trillen als rusttimer klaar is</span>
        <input type="checkbox" id="set-vib"${settings.vibrate ? ' checked' : ''}>
      </label>

      <label class="set-row toggle">
        <span>Melding sturen als timer klaar is</span>
        <input type="checkbox" id="set-not"${settings.notify ? ' checked' : ''}>
      </label>

      <div class="backup-row">
        <button type="button" class="sbt" id="btn-export">Back-up downloaden (JSON)</button>
        <label class="sbt file-btn">
          Back-up importeren
          <input type="file" id="inp-import" accept="application/json,.json" hidden>
        </label>
      </div>
    </section>
  `;

  // Week schedule toggle
  container.querySelectorAll('[data-day]').forEach(btn => {
    btn.addEventListener('click', () => {
      store.cycleScheduleDay(Number(btn.dataset.day));
      renderSchemaView(container, { onToast, onThemeChange });
    });
  });

  // Switch A / B
  container.querySelectorAll('[data-sp]').forEach(btn => {
    btn.addEventListener('click', () => {
      editSplit = btn.dataset.sp;
      expandedId = null;
      renderSchemaView(container, { onToast, onThemeChange });
    });
  });

  // Expand / collapse exercise editor
  container.querySelectorAll('[data-toggle]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.toggle;
      expandedId = expandedId === id ? null : id;
      renderSchemaView(container, { onToast, onThemeChange });
    });
  });

  // Move up / down
  container.querySelectorAll('[data-mv]').forEach(btn => {
    btn.addEventListener('click', () => {
      store.moveExercise(editSplit, Number(btn.dataset.idx), Number(btn.dataset.mv));
      renderSchemaView(container, { onToast, onThemeChange });
    });
  });

  // Save edited exercise
  container.querySelector('.sch-form')?.addEventListener('submit', ev => {
    ev.preventDefault();
    const f = ev.currentTarget;
    const id = f.dataset.editId;
    const fd = new FormData(f);
    const kgRaw = String(fd.get('kg') || '').trim();
    store.updateExercise(editSplit, id, {
      n: String(fd.get('n') || ''),
      s: num(fd.get('s')) || 3,
      lo: num(fd.get('lo')) || 8,
      hi: num(fd.get('hi')) || 12,
      kg: kgRaw === '' ? null : num(kgRaw),
      st: num(fd.get('st')) || 2.5,
      r: num(fd.get('r')) ?? 90,
      note: String(fd.get('note') || ''),
      ss: String(fd.get('ss') || ''),
      bw: fd.get('bw') === 'on'
    });
    expandedId = null;
    onToast('Oefening bijgewerkt');
    renderSchemaView(container, { onToast, onThemeChange });
  });

  // Remove exercise
  container.querySelector('[data-rm]')?.addEventListener('click', ev => {
    const b = ev.currentTarget;
    if (!b.dataset.sure) {
      b.dataset.sure = '1';
      b.textContent = 'Tik nog eens om te verwijderen';
      return;
    }
    const id = b.dataset.rm;
    const name = store.getExerciseName(id);
    store.removeExercise(editSplit, id);
    expandedId = null;
    onToast(`${name} verwijderd`);
    renderSchemaView(container, { onToast, onThemeChange });
  });

  // Add new exercise
  container.querySelector('#sch-add-form')?.addEventListener('submit', ev => {
    ev.preventDefault();
    const fd = new FormData(ev.currentTarget);
    const n = String(fd.get('n') || '').trim();
    if (!n) return;
    const kgRaw = String(fd.get('kg') || '').trim();
    store.addExercise(editSplit, {
      n,
      s: num(fd.get('s')) || 3,
      kg: kgRaw === '' ? null : num(kgRaw),
      lo: num(fd.get('lo')) || 8,
      hi: num(fd.get('hi')) || 12,
      st: num(fd.get('st')) || 2.5,
      r: num(fd.get('r')) ?? 90,
      note: String(fd.get('note') || '')
    });
    onToast(`${n} toegevoegd aan training ${editSplit}`);
    renderSchemaView(container, { onToast, onThemeChange });
  });

  // Reset plan
  container.querySelector('#reset-plan')?.addEventListener('click', ev => {
    const b = ev.currentTarget;
    if (!b.dataset.sure) {
      b.dataset.sure = '1';
      b.textContent = 'Tik nog eens: oefeningen terug naar standaard';
      return;
    }
    store.resetPlan();
    expandedId = null;
    onToast('Standaardschema hersteld (logboek blijft staan)');
    renderSchemaView(container, { onToast, onThemeChange });
  });

  // Theme buttons
  container.querySelectorAll('[data-th]').forEach(btn => {
    btn.addEventListener('click', () => {
      store.updateSettings({ theme: btn.dataset.th });
      onThemeChange(btn.dataset.th);
      renderSchemaView(container, { onToast, onThemeChange });
    });
  });

  // Toggles
  container.querySelector('#set-sound')?.addEventListener('change', ev => {
    store.updateSettings({ sound: ev.target.checked });
  });
  container.querySelector('#set-vib')?.addEventListener('change', ev => {
    store.updateSettings({ vibrate: ev.target.checked });
  });
  container.querySelector('#set-not')?.addEventListener('change', async ev => {
    if (ev.target.checked && 'Notification' in window && Notification.permission === 'default') {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        ev.target.checked = false;
        onToast('Meldingen zijn geweigerd door de browser');
        return;
      }
    }
    store.updateSettings({ notify: ev.target.checked });
  });

  // Export JSON
  container.querySelector('#btn-export')?.addEventListener('click', () => {
    const blob = new Blob([store.exportJSON()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `trainingsschema-backup-${isoDate()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onToast('Back-up gedownload');
  });

  // Import JSON
  container.querySelector('#inp-import')?.addEventListener('change', async ev => {
    const file = ev.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      store.importJSON(text);
      onThemeChange(store.getSettings().theme);
      onToast('Back-up succesvol geïmporteerd');
      renderSchemaView(container, { onToast, onThemeChange });
    } catch (_) {
      onToast('Ongeldig back-upbestand');
    }
  });
}
