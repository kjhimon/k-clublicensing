/* AFC & FIFA: 자료 목록을 기관별 페이지(afc.html, fifa.html)와 홈의 '최근 등록 자료'에 보여 줌
 * 1) data/intl.json(사이트 파일)의 자료를 먼저 바로 보여 주고
 * 2) 관리자 화면에서 올린 자료(구글 드라이브·시트)를 받아 오면 각 구역 앞쪽에 관리자 순서대로 붙여 다시 그림 */
(async () => {
  const { load, esc, showError, flash } = OJT;
  const listBox = document.getElementById('intl-list');
  const recentBox = document.getElementById('intl-recent');
  let data, site;
  try { [data, site] = await Promise.all([load('intl'), load('site')]); } catch (e) { showError(listBox || recentBox, e); return; }
  const byDate = (a, b) => String(b.date || b.added || '').localeCompare(String(a.date || a.added || ''));
  const local = Object.fromEntries(data.sections.map(s => [s.id, (s.items || []).slice().sort(byDate)]));
  let remote = null, note = '';

  const item = (it, sec) => `<li class="intl-item">
      <div class="intl-meta">${sec ? `<span class="chip">${esc(sec.org)} · ${esc(sec.title)}</span>` : ''}${it.date ? `<span>${esc(it.date)}</span>` : ''}${it.no ? `<span>${esc(it.no)}</span>` : ''}</div>
      <strong class="intl-title">${esc(it.title)}</strong>
      ${it.title_ko ? `<span class="intl-ko">${esc(it.title_ko)}</span>` : ''}
      ${it.note ? `<p class="small muted">${esc(it.note)}</p>` : ''}
      <div class="actions" style="margin:6px 0 0">
        ${it.file ? `<a class="btn btn-sm btn-primary" href="${esc(it.file)}" target="_blank" rel="noopener">원문 열기</a>` : ''}
        ${it.url ? `<a class="btn btn-sm ${it.remote ? 'btn-primary' : ''}" href="${esc(it.url)}" target="_blank" rel="noopener">${it.remote ? '원문 열기' : '원문 사이트 →'}</a>` : ''}
        ${it.translation ? `<a class="btn btn-sm" href="${esc(it.translation)}" target="_blank" rel="noopener"${/\.hwpx?$/i.test(it.translation) ? ' download' : ''}>국문 안내${/\.hwpx?$/i.test(it.translation) ? ' (한글 파일)' : ''}</a>` : ''}
      </div></li>`;
  const itemsOf = sec => (remote || []).filter(x => x.section === sec.id).sort((a, b) => a.order - b.order).map(x => ({ ...x, remote: true })).concat(local[sec.id] || []);

  function render() {
    if (listBox) {
      const org = document.body.dataset.org;
      const opened = new Set([...listBox.querySelectorAll('details:not([open])')].map(d => d.id));
      listBox.innerHTML = data.sections.filter(s => s.org === org).map((s, i) => {
        const items = itemsOf(s);
        return `<details class="zone zone-toggle" id="${esc(s.id)}" ${opened.has(s.id) ? '' : 'open'}>
          <summary class="zone-head"><span class="zone-no">${i + 1}</span><h2>${esc(s.title)}</h2><span class="zone-sub">${esc(s.en)}</span>
            <span class="count">${items.length}건</span><span class="toggle-btn" aria-hidden="true"></span></summary>
          <div class="zone-body">
            <p class="small muted" style="margin-top:0">${esc(s.desc)}</p>
            ${items.length ? `<ul class="intl-items">${items.map(it => item(it)).join('')}</ul>` : '<p class="muted">아직 등록된 자료가 없습니다. 연맹에서 자료를 정리해 올릴 예정입니다.</p>'}
          </div></details>`;
      }).join('') + (note ? `<p class="small muted">${esc(note)}</p>` : '');
    }
    if (recentBox) {
      const all = data.sections.flatMap(s => itemsOf(s).map(it => ({ it, s })))
        .sort((a, b) => String(b.it.added || b.it.date || '').localeCompare(String(a.it.added || a.it.date || ''))).slice(0, 6);
      recentBox.innerHTML = all.length ? `<ul class="intl-items">${all.map(x => item(x.it, x.s)).join('')}</ul>`
        : '<p class="muted" style="margin:0">아직 등록된 자료가 없습니다. AFC·FIFA 공지와 규정·매뉴얼은 정리되는 대로 올라옵니다.</p>';
    }
  }

  function openHash() {
    if (!listBox) return;
    const el = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (!el || !el.matches('details')) return;
    el.open = true;
    requestAnimationFrame(() => { el.scrollIntoView({ block: 'start' }); flash(el); });
  }

  render(); openHash();
  window.addEventListener('hashchange', openHash);

  const inq = site.inquiry || {};
  if (inq.endpoint && inq.intl_docs) {
    const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 8000);
    try {
      const out = await (await fetch(inq.endpoint + '?action=docs', { signal: ctl.signal })).json();
      if (!out.ok) throw new Error(out.error || '');
      remote = out.items || [];
    } catch (e) { note = '관리자 화면에서 올린 자료 목록을 불러오지 못했습니다. 잠시 뒤 새로고침해 주세요.'; }
    clearTimeout(timer);
    render();
  }
})();
