import { esc, fmtDate, nl, store } from './store.js';

let filterSplit = 'ALL'; // 'ALL' | 'A' | 'B'

export function renderLogboekView(container, { onToast }) {
  const allLogs = store.getLog();
  const filtered = allLogs
    .map((session, origIdx) => ({ session, origIdx }))
    .filter(item => filterSplit === 'ALL' || item.session.t === filterSplit);

  const listHtml = filtered.length
    ? filtered.map(({ session, origIdx }) => {
      const ids = Object.keys(session.ex || {});
      let sets = 0;
      let vol = 0;
      const lines = ids.map(id => {
        const list = session.ex[id];
        sets += list.length;
        list.forEach(x => { vol += (Number(x[0]) || 0) * (Number(x[1]) || 0); });
        return `
          <li>
            <span>${esc(store.getExerciseName(id))}</span>
            <span class="nw">${esc(list.map(x => `${nl(x[0])}×${x[1]}`).join('  '))}</span>
          </li>
        `;
      }).join('');

      return `
        <details class="log-item"${origIdx === 0 ? ' open' : ''}>
          <summary>
            <span class="pill p${esc(session.t)}">${esc(session.t)}</span>
            <span class="log-date">${esc(fmtDate(session.d))}</span>
            <span class="mut">${sets} sets · ${esc(nl(Math.round(vol), 0))} kg</span>
          </summary>
          <ul class="log-ex">${lines}</ul>
          <div class="log-foot">
            <button class="lnk danger del" type="button" data-i="${origIdx}">Verwijder deze training</button>
          </div>
        </details>
      `;
    }).join('')
    : `<p class="empty">Nog geen trainingen gevonden${filterSplit !== 'ALL' ? ` voor Training ${filterSplit}` : ''}. Vink je sets af en tik op Opslaan.</p>`;

  container.innerHTML = `
    <div class="card">
      <div class="card-head">
        <h2>Logboek</h2>
        <span class="mut">${allLogs.length} opgeslagen</span>
      </div>
      <div class="seg" role="tablist" aria-label="Filter op training">
        <button class="seg-btn" type="button" role="tab" aria-selected="${filterSplit === 'ALL'}" data-f="ALL">Alles</button>
        <button class="seg-btn" type="button" role="tab" aria-selected="${filterSplit === 'A'}" data-f="A">Training A</button>
        <button class="seg-btn" type="button" role="tab" aria-selected="${filterSplit === 'B'}" data-f="B">Training B</button>
      </div>
      <div class="log-list">${listHtml}</div>
    </div>
  `;

  container.querySelectorAll('[data-f]').forEach(btn => {
    btn.addEventListener('click', () => {
      filterSplit = btn.dataset.f;
      renderLogboekView(container, { onToast });
    });
  });

  container.querySelectorAll('.del').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!btn.dataset.sure) {
        btn.dataset.sure = '1';
        btn.textContent = 'Tik nog eens om te verwijderen';
        setTimeout(() => {
          if (btn.isConnected) {
            delete btn.dataset.sure;
            btn.textContent = 'Verwijder deze training';
          }
        }, 4000);
        return;
      }
      store.deleteSession(Number(btn.dataset.i));
      onToast('Training verwijderd uit logboek');
      renderLogboekView(container, { onToast });
    });
  });
}
