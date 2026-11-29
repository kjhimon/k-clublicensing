/* AFC & FIFA: data/intl.json의 자료를 기관별 페이지(afc.html, fifa.html)와 홈의 '최근 등록 자료'에 보여 줌 */
(async () => {
  const { load, esc, showError, flash } = OJT;
  const listBox = document.getElementById('intl-list');
  const recentBox = document.getElementById('intl-recent');
  let data;
  try { data = await load('intl'); } catch (e) { showError(listBox || recentBox, e); return; }
  const byDate = (a, b) => String(b.date || '').localeCompare(String(a.date || ''));

  const item = (it, sec) => `<li class="intl-item">
      <div class="intl-meta">${sec ? `<span class="chip">${esc(sec.org)} · ${esc(sec.title)}</span>` : ''}${it.date ? `<span>${esc(it.date)}</span>` : ''}${it.no ? `<span>${esc(it.no)}</span>` : ''}</div>
      <strong class="intl-title">${esc(it.title)}</strong>
      ${it.note ? `<p class="small muted">${esc(it.note)}</p>` : ''}
      <div class="actions" style="margin:6px 0 0">
        ${it.file ? `<a class="btn btn-sm btn-primary" href="${esc(it.file)}" target="_blank" rel="noopener">원문 PDF</a>` : ''}
        ${it.url ? `<a class="btn btn-sm" href="${esc(it.url)}" target="_blank" rel="noopener">원문 사이트 →</a>` : ''}
        ${it.translation ? `<a class="btn btn-sm" href="${esc(it.translation)}" target="_blank" rel="noopener">국문 번역본</a>` : ''}
      </div></li>`;

  // 기관별 페이지
  if (listBox) {
    const org = document.body.dataset.org;
    const secs = data.sections.filter(s => s.org === org);
    listBox.innerHTML = secs.map((s, i) => {
      const items = [...(s.items || [])].sort(byDate);
      return `<details class="zone zone-toggle" id="${esc(s.id)}" open>
        <summary class="zone-head"><span class="zone-no">${i + 1}</span><h2>${esc(s.title)}</h2><span class="zone-sub">${esc(s.en)}</span>
          <span class="count">${items.length}건</span><span class="toggle-btn" aria-hidden="true"></span></summary>
        <div class="zone-body">
          <p class="small muted" style="margin-top:0">${esc(s.desc)}</p>
          ${items.length ? `<ul class="intl-items">${items.map(it => item(it)).join('')}</ul>` : '<p class="muted">아직 등록된 자료가 없습니다. 연맹에서 자료를 정리해 올릴 예정입니다.</p>'}
        </div></details>`;
    }).join('');
    const openHash = () => {
      const el = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (!el || !el.matches('details')) return;
      el.open = true;
      requestAnimationFrame(() => { el.scrollIntoView({ block: 'start' }); flash(el); });
    };
    window.addEventListener('hashchange', openHash);
    openHash();
  }

  // 홈: 최근 등록 자료 6건
  if (recentBox) {
    const all = data.sections.flatMap(s => (s.items || []).map(it => ({ it, s }))).sort((a, b) => byDate(a.it, b.it)).slice(0, 6);
    recentBox.innerHTML = all.length ? `<ul class="intl-items">${all.map(x => item(x.it, x.s)).join('')}</ul>`
      : '<p class="muted" style="margin:0">아직 등록된 자료가 없습니다. AFC·FIFA 공지와 규정·매뉴얼은 정리되는 대로 올라옵니다.</p>';
  }
})();
