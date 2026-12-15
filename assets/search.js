/* 검색(챗봇 모양): 말하듯 물어보면 규정·매뉴얼에서 근거 조항을 찾아 말풍선으로 보여 줌
 * 답을 지어내지 않고, 올려 둔 원문 조항만 보여 줌. 모든 계산은 브라우저 안에서 함(무료).
 * AI 답변을 붙일 때: botReply()에서 찾은 조항을 서버로 보내 받은 문장을 첫 말풍선에 넣으면 됨 */
(async () => {
  const $ = id => document.getElementById(id);
  const { esc } = OJT;
  const log = $('chat-log');
  const EXAMPLES = ['서밋 신청 기한이 언제야?', '클럽 보상금은 언제 지급돼?', '예선 경기당 보상금이 얼마야?', '웨비나 들어갈 때 이름 어떻게 써?'];
  const scroll = () => { log.scrollTop = log.scrollHeight; };
  const add = (who, html) => { const el = document.createElement('div'); el.className = `msg msg-${who}`; el.innerHTML = html; log.appendChild(el); scroll(); return el; };
  const examples = () => `<div class="ask-examples">${EXAMPLES.map(q => `<button type="button" class="chip-btn">${esc(q)}</button>`).join('')}</div>`;

  let data;
  try { data = await ClauseSearch.init(); } catch (e) { add('bot', '자료를 불러오지 못했습니다. 잠시 뒤 새로고침해 주세요.'); return; }
  $('s-doc').innerHTML += (data.docs || []).map(d => `<option value="${esc(d.id)}">${esc((d.org ? d.org + ' · ' : '') + (d.title_ko || d.title))}</option>`).join('');

  add('bot', data.list.length
    ? `안녕하세요! AFC 홈 경기 운영이나 대회 준비, FIFA 공문 내용이 궁금하면 <strong>말하듯 편하게</strong> 물어보세요. 올려 둔 규정·매뉴얼에서 <strong>근거 조항</strong>을 찾아 드려요.${examples()}`
    : '아직 검색할 규정·매뉴얼 본문이 등록되지 않았습니다. 연맹에서 자료를 올리는 대로 답할 수 있어요.');

  async function botReply(q) {
    const wait = add('bot', '<span class="typing" aria-label="찾는 중"><i></i><i></i><i></i></span>');
    const { terms, results } = await ClauseSearch.search(q, { doc: $('s-doc').value, limit: 8 });
    await new Promise(r => setTimeout(r, 350));   // 찾는 중 표시가 잠깐 보이도록
    if (!data.list.length) {
      wait.innerHTML = '아직 등록된 본문이 없어 찾을 수 없어요. 급한 문의는 연맹 클럽라이선스팀에 해 주세요.';
    } else if (!results.length) {
      wait.innerHTML = `관련 조항을 찾지 못했어요. 😥<br>다른 표현(영문 낱말 포함)으로 다시 물어보시거나, 규정에 없는 내용일 수 있으니 <a href="faq.html#ask">연맹에 문의</a>해 주세요.`;
    } else {
      const first = results.slice(0, 3), rest = results.slice(3);
      wait.innerHTML = `관련 조항을 <strong>${results.length}건</strong> 찾았어요. 관련도가 높은 순서예요.
        <ul class="clauses">${first.map(a => ClauseSearch.card(a, terms)).join('')}</ul>
        ${rest.length ? `<button type="button" class="btn btn-sm more-btn">${rest.length}건 더 보기</button><ul class="clauses" hidden>${rest.map(a => ClauseSearch.card(a, terms)).join('')}</ul>` : ''}
        <p class="small muted" style="margin:8px 0 0">정확한 판단은 '원문 보기'로 원문을 확인해 주세요.</p>`;
    }
    log.scrollTop = wait.offsetTop - 12;   // 답이 길어도 답의 첫 부분부터 보이게
  }

  async function ask(q) {
    q = q.trim(); if (!q) return;
    add('user', esc(q));
    $('s-q').value = ''; fit();
    const url = new URL(location.href); url.searchParams.set('q', q); history.replaceState(null, '', url);
    $('s-send').disabled = true;
    try { await botReply(q); } finally { $('s-send').disabled = false; $('s-q').focus(); }
  }

  // 입력칸: Enter로 보내기, Shift+Enter 줄바꿈, 글이 길어지면 칸이 늘어남
  const fit = () => { const t = $('s-q'); t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 140) + 'px'; };
  $('s-q').addEventListener('input', fit);
  $('s-q').addEventListener('keydown', ev => { if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); ask($('s-q').value); } });
  $('s-form').addEventListener('submit', ev => { ev.preventDefault(); ask($('s-q').value); });
  log.addEventListener('click', ev => {
    const c = ev.target.closest('.chip-btn'); if (c) return ask(c.textContent);
    const m = ev.target.closest('.more-btn'); if (m) { m.nextElementSibling.hidden = false; m.remove(); }
  });
  const q0 = new URL(location.href).searchParams.get('q');
  if (q0) ask(q0);
})();
