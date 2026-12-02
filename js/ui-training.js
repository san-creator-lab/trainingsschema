import { DAYS } from './data.js';
import { calcE1RM, esc, fmtDate, isoDate, kgText, nl, num, store } from './store.js';
import { restTimer } from './timer.js';

const TICK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

const DUMBBELL_HERO_SVG = `
  <svg class="hero-art" viewBox="0 0 64 64" aria-hidden="true">
    <rect width="64" height="64" rx="20" class="hero-art-bg"/>
    <g transform="translate(32 32) rotate(-32)" fill="#FFFFFF">
      <rect x="-14" y="-2.5" width="28" height="5" rx="2.5"/>
      <rect x="-17" y="-10" width="6" height="20" rx="2.8"/>
      <rect x="-23.5" y="-7" width="5" height="14" rx="2.4" opacity="0.9"/>
      <rect x="11" y="-10" width="6" height="20" rx="2.8"/>
      <rect x="18.5" y="-7" width="5" height="14" rx="2.4" opacity="0.9"/>
    </g>
  </svg>
`;

export function getWeekDates() {
  const now = new Date();
  const di = (now.getDay() + 6) % 7;
  const monday = new Date(now);
  monday.setDate(now.getDate() - di);
  const dates = DAYS.map((_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return isoDate(d);
  });
  return { di, dates };
}

export function getNextSplitType() {
  const schedule = store.getSchedule();
  const { di } = getWeekDates();
  for (let k = 0; k < 7; k++) {
    const t = schedule[(di + k) % 7];
    if (t === 'A' || t === 'B') return t;
  }
  return 'A';
}

function estimateMinutes(exList) {
  let m = 8;
  exList.forEach(e => {
    const restMin = e.r != null ? (e.r / 60) : (e.c ? 2.5 : 1.5);
    m += e.s * (0.7 + restMin);
  });
  return Math.round(m);
}

function rowCount(e, last) {
  const d = store.draft[e.id];
  if (d && !Array.isArray(d) && d.n) return d.n;
  return last ? Math.max(e.s, last.sets.length) : e.s;
}

function getSessionProgress(type) {
  let done = 0;
  let total = 0;
  for (const e of store.getPlan(type)) {
    const last = store.lastEntry(e.id);
    const n = rowCount(e, last);
    total += n;
    const d = store.draft[e.id];
    if (d && Array.isArray(d.rows)) {
      done += d.rows.slice(0, n).filter(r => r && r.ok).length;
    }
  }
  return { done, total };
}

function countCheckedSets(type) {
  return getSessionProgress(type).done;
}

function renderCard(e) {
  const last = store.lastEntry(e.id);
  const prs = store.getExercisePRs(e.id);
  const d = (store.draft[e.id] && !Array.isArray(store.draft[e.id])) ? store.draft[e.id] : { rows: [] };
  const n = rowCount(e, last);
  const reps = last ? last.sets.map(x => x[1]) : null;
  const top = last ? Math.max(...last.sets.map(x => x[0])) : null;
  const up = store.isProgressionReady(e, last);
  const step = e.st || 2.5;
  const nextKg = (top || 0) + step;

  const prevHtml = last
    ? `Vorige (${esc(fmtDate(last.d))}): <b>${esc(kgText(e, top))}</b> · ${esc(reps.join(' · '))}`
    : (e.kg != null ? `Startgewicht: <b>${esc(kgText(e, e.kg))}</b>` : 'Nog geen gewicht vastgelegd');

  const upBadge = up
    ? `<button type="button" class="up up-btn" data-apply-kg="${nextKg}" title="Tik om ${esc(nl(nextKg))} kg in alle open sets in te vullen">Omhoog → ${esc(kgText(e, nextKg))}</button>`
    : '';

  const prBadge = prs
    ? `<span class="pr-chip" title="Persoonlijk record">PR ${esc(kgText(e, prs.maxKg))}</span>`
    : '';

  let doneCount = 0;
  let firstOpenIdx = -1;
  for (let i = 0; i < n; i++) {
    const ok = Boolean(d.rows[i] && d.rows[i].ok);
    if (ok) doneCount++;
    else if (firstOpenIdx === -1) firstOpenIdx = i;
  }
  const allDone = n > 0 && doneCount === n;

  let rowsHtml = '';
  for (let i = 0; i < n; i++) {
    const r = d.rows[i] || {};
    const ls = last ? (last.sets[i] || last.sets[last.sets.length - 1]) : null;
    const kv = r.kg != null ? r.kg : (ls ? nl(ls[0]) : (e.kg != null ? nl(e.kg) : ''));
    const rv = r.r != null ? r.r : (ls ? String(ls[1]) : '');

    const kNum = num(kv);
    const rNum = num(rv);
    const isNewPR = r.ok && prs && kNum > 0 && rNum > 0 && (
      kNum > prs.maxKg || calcE1RM(kNum, rNum) > prs.bestE1RM + 0.05
    );
    const isNext = i === firstOpenIdx;

    rowsHtml += `
      <div class="row${r.ok ? ' ok' : ''}${isNewPR ? ' new-pr' : ''}${isNext ? ' next-up' : ''}" data-i="${i}">
        <span class="sn">Set ${i + 1}${isNewPR ? '<em class="pr-star">PR</em>' : ''}</span>
        <label class="fld">
          <input id="${esc(e.id)}-kg-${i}" inputmode="decimal" enterkeyhint="next" aria-label="${esc(e.n)} set ${i + 1} ${e.bw ? 'extra ' : ''}kilo" data-f="kg"${r.dk ? ' data-dirty="1"' : ''} value="${esc(kv)}" placeholder="${e.bw ? '0' : '–'}">
          <span>${e.bw ? '+kg' : 'kg'}</span>
        </label>
        <label class="fld">
          <input id="${esc(e.id)}-r-${i}" inputmode="numeric" enterkeyhint="done" aria-label="${esc(e.n)} set ${i + 1} herhalingen" data-f="r"${r.dr ? ' data-dirty="1"' : ''} value="${esc(rv)}" placeholder="${e.lo}–${e.hi}">
          <span>×</span>
        </label>
        <button class="chk" type="button" aria-label="Set ${i + 1} gedaan" aria-pressed="${r.ok ? 'true' : 'false'}">${TICK_SVG}</button>
      </div>
    `;
  }

  return `
    <article class="ex${allDone ? ' ex-done' : ''}" data-id="${esc(e.id)}">
      <div class="exh">
        <h2>${esc(e.n)}</h2>
        <div class="exh-badges">
          <span class="ex-prog${allDone ? ' done' : ''}" data-prog>${allDone ? 'Klaar ✓' : `${doneCount}/${n}`}</span>
          <span class="tgt">${e.s} × ${e.lo}–${e.hi}</span>
        </div>
      </div>
      ${e.note ? `<p class="note">${esc(e.note)}</p>` : ''}
      ${e.ss ? `<span class="ss">${esc(e.ss)}</span>` : ''}
      <div class="prev">
        <span>${prevHtml}</span>
        ${upBadge}
        ${prBadge}
      </div>
      ${rowsHtml}
      <div class="ctl">
        <div class="sb">
          <button class="sbt" type="button" data-a="plus" aria-label="Set toevoegen aan ${esc(e.n)}">+ Set</button>
          <button class="sbt" type="button" data-a="min" aria-label="Laatste set weghalen bij ${esc(e.n)}"${n <= 1 ? ' disabled' : ''}>− Set</button>
          <button class="sbt sbt-step" type="button" data-nudge="${-step}" aria-label="Gewicht verlagen met ${nl(step)} kg">−${esc(nl(step))}</button>
          <button class="sbt sbt-step" type="button" data-nudge="${step}" aria-label="Gewicht verhogen met ${nl(step)} kg">+${esc(nl(step))}</button>
        </div>
        <button class="lnk" type="button" data-a="edit">Bewerken</button>
      </div>
    </article>
  `;
}

export function renderTrainingView(container, ctx) {
  const { curSplit, onSelectSplit, onEditExercise, onToast } = ctx;
  const schedule = store.getSchedule();
  const { di, dates } = getWeekDates();
  const doneDates = new Set(store.getLog().map(s => s.d));
  const plannedCount = schedule.filter(t => t === 'A' || t === 'B').length || 4;
  const doneThisWeek = store.getLog().filter(s => dates.includes(s.d)).length;
  const exList = store.getPlan(curSplit);
  const totalSets = exList.reduce((sum, e) => sum + e.s, 0);
  const sess = getSessionProgress(curSplit);
  const sessPct = sess.total > 0 ? Math.round((sess.done / sess.total) * 100) : 0;

  const weekHtml = DAYS.map((day, i) => {
    const t = schedule[i] || '';
    return `<div class="day ${t}${i === di ? ' today' : ''}${doneDates.has(dates[i]) ? ' done' : ''}">${day}<b>${t || '–'}</b></div>`;
  }).join('');

  container.innerHTML = `
    <section class="hero">
      <div class="hero-top">
        <div>
          <span class="hero-kicker">A/B-split · ${plannedCount}× per week</span>
          <h2>Klaar voor Training ${curSplit}?</h2>
          <p class="hero-sub">Deze week <strong>${doneThisWeek} van ${plannedCount}</strong> afgerond · vandaag <strong id="sess-count">${sess.done} van ${sess.total}</strong> sets</p>
        </div>
        ${DUMBBELL_HERO_SVG}
      </div>
      <div class="sess-bar" aria-hidden="true"><div class="sess-fill" id="sess-fill" style="width:${sessPct}%"></div></div>
      <div class="week" aria-label="Weekindeling">${weekHtml}</div>
    </section>

    <div class="tabs" role="tablist" aria-label="Training kiezen">
      <button class="tab tA" type="button" role="tab" aria-selected="${curSplit === 'A'}" data-t="A">
        Training A<small>${esc(store.getSplitTitle('A'))}</small>
      </button>
      <button class="tab tB" type="button" role="tab" aria-selected="${curSplit === 'B'}" data-t="B">
        Training B<small>${esc(store.getSplitTitle('B'))}</small>
      </button>
    </div>

    <div class="meta">
      <span>${esc(store.getSplitTitle(curSplit))}</span>
      <span>${totalSets} werksets · ~${estimateMinutes(exList)} min</span>
    </div>

    <p class="hint">Tik op een veld om direct te overschrijven — Set 1 wordt automatisch overgenomen naar de volgende sets.</p>

    <div id="ex-list">
      ${exList.length ? exList.map(renderCard).join('') : '<p class="empty">Geen oefeningen in deze training. Voeg er hieronder een toe of bewerk je schema.</p>'}
    </div>

    <details class="add" id="quick-add">
      <summary>+ Snel oefening toevoegen</summary>
      <form class="fg" id="quick-add-form">
        <label class="full">Naam<input id="qa-n" required autocomplete="off" placeholder="Bijv. Hack squat"></label>
        <label>Sets<input id="qa-s" inputmode="numeric" value="3"></label>
        <label>Gewicht (kg)<input id="qa-kg" inputmode="decimal" placeholder="Optioneel"></label>
        <label>Reps van<input id="qa-lo" inputmode="numeric" value="8"></label>
        <label>Reps tot<input id="qa-hi" inputmode="numeric" value="12"></label>
        <label class="full">Instelling of notitie<input id="qa-note" autocomplete="off" placeholder="Optioneel, bijv. stoel 4"></label>
        <button class="addb" type="submit">Toevoegen aan training ${curSplit}</button>
      </form>
    </details>

    <div class="tools">
      <button class="lnk" type="button" id="clear-draft">Invoer van vandaag wissen</button>
    </div>
  `;

  updateSaveButtonCount(curSplit);

  // Split tab switching
  container.querySelectorAll('.tab').forEach(btn => {
    btn.addEventListener('click', () => {
      onSelectSplit(btn.dataset.t);
    });
  });

  const listEl = container.querySelector('#ex-list');

  function snapCardRows(cardEl) {
    const id = cardEl.dataset.id;
    const d = store.getDraft(id);
    d.rows = [];
    cardEl.querySelectorAll('.row').forEach((row, i) => {
      const kInp = row.querySelector('[data-f=kg]');
      const rInp = row.querySelector('[data-f=r]');
      d.rows[i] = {
        kg: kInp.value !== '' ? kInp.value : (kInp.dataset.prev ?? ''),
        r: rInp.value !== '' ? rInp.value : (rInp.dataset.prev ?? ''),
        ok: row.classList.contains('ok'),
        dk: kInp.dataset.dirty === '1',
        dr: rInp.dataset.dirty === '1'
      };
    });
    store.saveDraft();
  }

  function refreshCardStatus(cardEl) {
    const rows = [...cardEl.querySelectorAll('.row')];
    let done = 0;
    let foundNext = false;
    rows.forEach(r => {
      const isOk = r.classList.contains('ok');
      if (isOk) {
        done++;
        r.classList.remove('next-up');
      } else if (!foundNext) {
        foundNext = true;
        r.classList.add('next-up');
      } else {
        r.classList.remove('next-up');
      }
    });
    const allDone = rows.length > 0 && done === rows.length;
    cardEl.classList.toggle('ex-done', allDone);
    const prog = cardEl.querySelector('[data-prog]');
    if (prog) {
      prog.classList.toggle('done', allDone);
      prog.textContent = allDone ? 'Klaar ✓' : `${done}/${rows.length}`;
    }
    const s = getSessionProgress(curSplit);
    const sc = container.querySelector('#sess-count');
    const sf = container.querySelector('#sess-fill');
    if (sc) sc.textContent = `${s.done} van ${s.total}`;
    if (sf) sf.style.width = `${s.total > 0 ? Math.round((s.done / s.total) * 100) : 0}%`;
  }

  // Propagate waarde uit rij `fromIdx` naar alle volgende onafgevinkte en niet-handmatig gewijzigde rijen
  function propagateDown(cardEl, fromIdx, field, val) {
    if (val === '') return;
    const rows = [...cardEl.querySelectorAll('.row')];
    for (let j = fromIdx + 1; j < rows.length; j++) {
      const nextRow = rows[j];
      if (nextRow.classList.contains('ok')) continue;
      const targetInp = nextRow.querySelector(`[data-f="${field}"]`);
      if (targetInp && targetInp.dataset.dirty !== '1') {
        targetInp.value = val;
      }
    }
  }

  // Direct leeg bij aantikken voor supersnelle overschrijving (en herstel bij leeg wegtikken)
  listEl.addEventListener('focusin', ev => {
    const inp = ev.target.closest('input[data-f]');
    if (!inp) return;
    inp.dataset.prev = inp.value;
    if (!inp.dataset.origPh) inp.dataset.origPh = inp.placeholder;
    if (inp.value !== '') {
      inp.placeholder = inp.value;
      inp.value = '';
    }
  });

  listEl.addEventListener('focusout', ev => {
    const inp = ev.target.closest('input[data-f]');
    if (!inp) return;
    if (inp.value.trim() === '' && inp.dataset.prev !== undefined) {
      inp.value = inp.dataset.prev;
    }
    if (inp.dataset.origPh !== undefined) {
      inp.placeholder = inp.dataset.origPh;
    }
    delete inp.dataset.prev;
    const card = inp.closest('.ex');
    if (card) snapCardRows(card);
  });

  // Live typen -> direct dupliceren naar volgende onafgevinkte sets
  listEl.addEventListener('input', ev => {
    const inp = ev.target.closest('input[data-f]');
    if (!inp) return;
    const card = inp.closest('.ex');
    const row = inp.closest('.row');
    if (!card || !row) return;
    inp.dataset.dirty = '1';
    const rowIdx = Number(row.dataset.i);
    propagateDown(card, rowIdx, inp.dataset.f, inp.value.trim());
    snapCardRows(card);
  });

  // Enter / Gereed toetsenbord-flow: kg -> reps -> set afvinken
  listEl.addEventListener('keydown', ev => {
    if (ev.key !== 'Enter') return;
    const inp = ev.target.closest('input[data-f]');
    if (!inp) return;
    ev.preventDefault();
    const row = inp.closest('.row');
    if (!row) return;
    if (inp.dataset.f === 'kg') {
      row.querySelector('[data-f=r]')?.focus();
    } else if (inp.dataset.f === 'r') {
      inp.blur();
      const chk = row.querySelector('.chk');
      if (chk && !row.classList.contains('ok')) chk.click();
    }
  });

  listEl.addEventListener('click', ev => {
    const card = ev.target.closest('.ex');
    if (!card) return;
    const id = card.dataset.id;
    const ex = store.getPlan(curSplit).find(x => x.id === id);
    if (!ex) return;

    // 1-tik "Omhoog → X kg" toepassen op alle open sets
    const upBtn = ev.target.closest('[data-apply-kg]');
    if (upBtn) {
      const targetKg = nl(Number(upBtn.dataset.applyKg));
      card.querySelectorAll('.row:not(.ok) [data-f=kg]').forEach(inp => {
        inp.value = targetKg;
        inp.dataset.dirty = '1';
      });
      snapCardRows(card);
      onToast(`${ex.n} ingesteld op ${targetKg} kg`);
      return;
    }

    // Snelle -stap / +stap gewichtsknoppen voor open sets
    const nudgeBtn = ev.target.closest('[data-nudge]');
    if (nudgeBtn) {
      const delta = Number(nudgeBtn.dataset.nudge);
      const openInputs = [...card.querySelectorAll('.row:not(.ok) [data-f=kg]')];
      if (!openInputs.length) {
        onToast('Alle sets zijn al afgevinkt');
        return;
      }
      const firstVal = num(openInputs[0].value) ?? (ex.kg ?? 0);
      const nextVal = Math.max(0, Math.round((firstVal + delta) * 100) / 100);
      const formatted = nl(nextVal);
      openInputs.forEach(inp => {
        inp.value = formatted;
        inp.dataset.dirty = '1';
      });
      snapCardRows(card);
      return;
    }

    const actBtn = ev.target.closest('[data-a]');
    if (actBtn) {
      snapCardRows(card);
      const d = store.getDraft(id);
      const cnt = card.querySelectorAll('.row').length;
      if (actBtn.dataset.a === 'plus') {
        // Neem waarden van laatste set mee naar de nieuwe set
        const lastRow = d.rows[cnt - 1];
        d.n = cnt + 1;
        if (lastRow) {
          d.rows[cnt] = { kg: lastRow.kg, r: lastRow.r, ok: false };
        }
        store.saveDraft();
        renderTrainingView(container, ctx);
        return;
      }
      if (actBtn.dataset.a === 'min') {
        if (cnt > 1) {
          d.n = cnt - 1;
          d.rows = d.rows.slice(0, cnt - 1);
          store.saveDraft();
          renderTrainingView(container, ctx);
        }
        return;
      }
      if (actBtn.dataset.a === 'edit') {
        onEditExercise(curSplit, id);
        return;
      }
    }

    const chkBtn = ev.target.closest('.chk');
    if (!chkBtn) return;

    const row = chkBtn.closest('.row');
    const ki = row.querySelector('[data-f=kg]');
    const ri = row.querySelector('[data-f=r]');
    const on = !row.classList.contains('ok');
    if (on && !ri.value) ri.value = String(ex.lo);

    row.classList.toggle('ok', on);
    chkBtn.setAttribute('aria-pressed', on ? 'true' : 'false');

    // Bij afvinken: dupliceer gewicht & reps door naar volgende open sets
    if (on) {
      const idx = Number(row.dataset.i);
      propagateDown(card, idx, 'kg', ki.value.trim());
      propagateDown(card, idx, 'r', ri.value.trim());
    }

    snapCardRows(card);
    updateSaveButtonCount(curSplit);
    refreshCardStatus(card);

    // Live PR badge
    const prs = store.getExercisePRs(id);
    const kNum = num(ki.value);
    const rNum = num(ri.value);
    const isNewPR = on && prs && kNum > 0 && rNum > 0 && (
      kNum > prs.maxKg || calcE1RM(kNum, rNum) > prs.bestE1RM + 0.05
    );
    row.classList.toggle('new-pr', Boolean(isNewPR));
    const sn = row.querySelector('.sn');
    if (sn) {
      const idx = Number(row.dataset.i) + 1;
      sn.innerHTML = `Set ${idx}${isNewPR ? '<em class="pr-star">PR</em>' : ''}`;
    }

    if (on) {
      const sec = ex.r != null ? ex.r : (ex.c ? 150 : 90);
      if (sec > 0) restTimer.start(sec);
    }
  });

  // Quick add exercise
  container.querySelector('#quick-add-form')?.addEventListener('submit', ev => {
    ev.preventDefault();
    const n = container.querySelector('#qa-n').value.trim();
    if (!n) return;
    store.addExercise(curSplit, {
      n,
      s: num(container.querySelector('#qa-s').value) || 3,
      kg: num(container.querySelector('#qa-kg').value),
      lo: num(container.querySelector('#qa-lo').value) || 8,
      hi: num(container.querySelector('#qa-hi').value) || 12,
      note: container.querySelector('#qa-note').value.trim()
    });
    onToast(`${n} toegevoegd aan training ${curSplit}`);
    renderTrainingView(container, ctx);
  });

  // Clear draft
  container.querySelector('#clear-draft')?.addEventListener('click', ev => {
    const b = ev.currentTarget;
    if (!b.dataset.sure) {
      b.dataset.sure = '1';
      b.textContent = 'Tik nog eens om invoer te wissen';
      setTimeout(() => {
        if (b.isConnected) {
          delete b.dataset.sure;
          b.textContent = 'Invoer van vandaag wissen';
        }
      }, 4000);
      return;
    }
    store.clearDraftForType(curSplit);
    onToast('Invoer van vandaag gewist');
    renderTrainingView(container, ctx);
  });
}

export function updateSaveButtonCount(curSplit) {
  const btn = document.getElementById('save');
  if (!btn) return;
  const n = countCheckedSets(curSplit);
  btn.textContent = n > 0 ? `Opslaan (${n})` : 'Opslaan';
}

export function saveCurrentWorkout(curSplit, onToast) {
  const exMap = {};
  let totalSets = 0;

  for (const e of store.getPlan(curSplit)) {
    const sets = [];
    const card = document.querySelector(`.ex[data-id="${CSS.escape(e.id)}"]`);
    if (card) {
      card.querySelectorAll('.row.ok').forEach(row => {
        const kg = num(row.querySelector('[data-f=kg]').value);
        const r = num(row.querySelector('[data-f=r]').value);
        if (r > 0) sets.push([kg ?? 0, Math.round(r)]);
      });
    } else {
      const d = store.draft[e.id];
      if (d && Array.isArray(d.rows)) {
        d.rows.forEach(r => {
          if (r && r.ok) {
            const rv = num(r.r);
            if (rv > 0) sets.push([num(r.kg) ?? 0, Math.round(rv)]);
          }
        });
      }
    }
    if (sets.length) {
      exMap[e.id] = sets;
      totalSets += sets.length;
    }
  }

  if (!totalSets) {
    onToast('Vink eerst de sets af die je gedaan hebt');
    return false;
  }

  store.saveSession(curSplit, exMap);
  onToast(`Training ${curSplit} opgeslagen (${totalSets} sets)`);
  return true;
}
