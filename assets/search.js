/* 검색: 낱말이나 질문으로 규정·매뉴얼 조항을 찾아 근거로 보여 줌 (예전 Ask CLAP을 합침)
 * AI 답변을 나중에 붙일 때: 찾은 조항을 함께 보내 받은 답변 문장을 결과 위(#s-answer)에 표시 */
(async () => {
  const $ = id => document.getElementById(id);
  const EXAMPLES = ['볼보이', '경기 전 회의는 언제 해?', '경기장 조명 기준', '원정팀 훈련장은 누가 준비해?'];
  $('s-examples').innerHTML = '<span class="small muted">예시:</span> ' + EXAMPLES.map(q => `<button type="button" class="chip-btn">${OJT.esc(q)}</button>`).join('');
  let data;
  try { data = await ClauseSearch.init(); } catch (e) { OJT.showError($('s-results'), e); return; }
  $('s-doc').innerHTML += (data.docs || []).map(d => `<option value="${OJT.esc(d.id)}">${OJT.esc((d.org ? d.org + ' · ' : '') + d.title)}</option>`).join('');
  if (!data.list.length) $('s-msg').textContent = '아직 검색할 규정·매뉴얼 본문이 등록되지 않았습니다. 연맹에서 자료를 올리는 대로 검색할 수 있습니다.';

  async function run() {
    const q = $('s-q').value.trim();
    const url = new URL(location.href); if (q) url.searchParams.set('q', q); else url.searchParams.delete('q'); history.replaceState(null, '', url);
    if (!q) { $('s-results').innerHTML = '<li class="muted">낱말이나 질문을 넣고 검색을 눌러 주세요.</li>'; $('s-count').textContent = ''; return; }
    const { terms, results } = await ClauseSearch.search(q, { doc: $('s-doc').value });
    $('s-count').textContent = results.length ? `${results.length}건 · 관련도 높은 순` : '';
    $('s-results').innerHTML = results.length ? results.map(a => ClauseSearch.card(a, terms)).join('')
      : `<li class="muted">${data.list.length ? '관련 조항을 찾지 못했습니다. 다른 표현(영문 포함)으로 찾아보시고, 규정에 없는 내용일 수 있으니 연맹 클럽라이선스팀에 문의해 주세요.' : '아직 등록된 본문이 없어 찾을 수 없습니다. 급한 문의는 연맹 클럽라이선스팀에 해 주세요.'}</li>`;
  }
  $('s-form').addEventListener('submit', ev => { ev.preventDefault(); run(); });
  $('s-doc').addEventListener('change', () => { if ($('s-q').value.trim()) run(); });
  $('s-examples').addEventListener('click', ev => { const b = ev.target.closest('.chip-btn'); if (b) { $('s-q').value = b.textContent; run(); } });
  const q0 = new URL(location.href).searchParams.get('q');
  if (q0) { $('s-q').value = q0; run(); }
})();
