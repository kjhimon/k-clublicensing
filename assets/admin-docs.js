/* 관리자 화면 A) AFC & FIFA 자료 관리
 * 파일과 이름은 구글 Apps Script(문의 접수와 같은 서버)로 보내 구글 드라이브·시트에 저장.
 * 사이트의 AFC·FIFA 페이지는 같은 목록을 읽어 보여 줌 (assets/intl.js) */
(async () => {
  const $ = id => document.getElementById(id);
  const { esc } = OJT;
  const SECTIONS = { 'afc-circular': 'AFC · 공지', 'afc-rules': 'AFC · 규정 및 매뉴얼', 'fifa-circular': 'FIFA · 공지', 'fifa-rules': 'FIFA · 규정 및 매뉴얼' };
  const EXT = ['pdf', 'doc', 'docx', 'hwp', 'hwpx', 'xls', 'xlsx', 'ppt', 'pptx'];
  const MAX = 30 * 1024 * 1024;
  let site; try { site = await OJT.load('site'); } catch (e) { $('doc-list').textContent = '설정을 불러오지 못했습니다.'; return; }
  const endpoint = (site.inquiry || {}).endpoint;
  if (!endpoint) { $('doc-list').innerHTML = '<p class="muted small">서버가 연결되지 않았습니다(site.json의 inquiry.endpoint).</p>'; return; }
  let docs = [], editing = null;
  const msg = t => { $('doc-msg').textContent = t; };
  const key = () => $('admin-key').value.trim();

  async function call(body) {
    if (!key()) throw new Error('위쪽 관리자 키 칸에 ADMIN_KEY를 넣어 주세요.');
    const res = await fetch(endpoint, { method: 'POST', body: JSON.stringify({ ...body, key: key() }) });
    const out = await res.json();
    if (!out.ok) throw new Error(out.error || '요청 실패');
    try { localStorage.setItem('ojt-admin-key', key()); } catch (e) { /* 무시 */ }
    return out;
  }

  async function loadList() {
    try {
      const out = await (await fetch(endpoint + '?action=docs')).json();
      if (!out.ok) throw new Error(out.error || '');
      docs = out.items || [];
      render();
    } catch (e) {
      $('doc-list').innerHTML = `<p class="muted small">목록을 불러오지 못했습니다. Apps Script 코드를 새 버전으로 배포했는지 확인해 주세요. (${esc(e.message)})</p>`;
    }
  }

  function render() {
    $('docs-count').textContent = `${docs.length}건`;
    $('doc-list').innerHTML = Object.entries(SECTIONS).map(([sec, name]) => {
      const list = docs.filter(d => d.section === sec).sort((a, b) => a.order - b.order);
      return `<div class="doc-group"><p class="doc-group-title">${esc(name)} <span class="muted small">${list.length}건</span></p>
        ${list.length ? `<ol class="doc-rows">${list.map((d, i) => `<li class="doc-row">
          <div class="doc-row-text"><strong>${esc(d.title)}</strong><span>${esc(d.title_ko)}</span>
            <span class="small muted">${[d.date, d.no, d.fileName].filter(Boolean).map(esc).join(' · ')}</span></div>
          <div class="actions" style="margin:0">
            <button type="button" class="btn btn-sm" data-act="up" data-id="${esc(d.id)}" ${i === 0 ? 'disabled' : ''} aria-label="위로">↑</button>
            <button type="button" class="btn btn-sm" data-act="down" data-id="${esc(d.id)}" ${i === list.length - 1 ? 'disabled' : ''} aria-label="아래로">↓</button>
            <a class="btn btn-sm" href="${esc(d.url)}" target="_blank" rel="noopener">열기</a>
            <button type="button" class="btn btn-sm" data-act="edit" data-id="${esc(d.id)}">수정</button>
            <button type="button" class="btn btn-sm" data-act="del" data-id="${esc(d.id)}">삭제</button>
          </div></li>`).join('')}</ol>` : '<p class="muted small" style="margin:0 0 8px">아직 없습니다.</p>'}</div>`;
    }).join('');
  }

  function resetForm() {
    editing = null;
    const sec = $('doc-section').value;   // 같은 구분으로 이어서 올리기 쉽게 구분은 그대로 둠
    $('doc-form').reset();
    $('doc-section').value = sec;
    $('doc-file-wrap').hidden = false;
    $('doc-mode').textContent = '새 자료 올리기';
    $('doc-submit').textContent = '올리기';
    $('doc-cancel').hidden = true;
  }

  // 파일을 고르면 원래 이름 칸에 파일 이름(확장자 뺀 것)을 넣어 줌
  $('doc-file').addEventListener('change', () => {
    const f = $('doc-file').files[0];
    if (f && !$('doc-title').value.trim()) $('doc-title').value = f.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ');
  });

  const toBase64 = f => new Promise((ok, fail) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(',')[1] || '');
    r.onerror = () => fail(new Error('파일을 읽지 못했습니다.'));
    r.readAsDataURL(f);
  });

  $('doc-form').addEventListener('submit', async ev => {
    ev.preventDefault();
    const meta = { section: $('doc-section').value, title: $('doc-title').value.trim(), title_ko: $('doc-title-ko').value.trim(),
      date: $('doc-date').value, no: $('doc-no').value.trim(), note: $('doc-note').value.trim() };
    if (!meta.title) return msg('원래 이름을 적어 주세요.');
    if (!meta.title_ko) return msg('한국어 이름을 적어 주세요.');
    const btn = $('doc-submit'); btn.disabled = true;
    try {
      if (editing) {
        msg('저장하는 중…');
        await call({ action: 'docUpdate', id: editing, ...meta });
        msg('수정했습니다. 사이트에 바로 반영됩니다.');
      } else {
        const f = $('doc-file').files[0];
        if (!f) throw new Error('파일을 골라 주세요.');
        if (!EXT.includes(f.name.split('.').pop().toLowerCase())) throw new Error('올릴 수 있는 파일: PDF, 워드, 한글, 엑셀, 파워포인트');
        if (f.size > MAX) throw new Error(`파일은 30MB까지 올릴 수 있습니다. (지금 ${(f.size / 1024 / 1024).toFixed(1)}MB)`);
        msg('올리는 중입니다… 큰 파일은 1분 정도 걸릴 수 있으니 창을 닫지 마세요.');
        await call({ action: 'docAdd', ...meta, file: { name: f.name, type: f.type, data: await toBase64(f) } });
        msg(`올렸습니다: ${meta.title_ko}`);
      }
      resetForm();
      await loadList();
    } catch (e) { msg(`처리하지 못했습니다: ${e.message}`); }
    btn.disabled = false;
  });
  $('doc-cancel').addEventListener('click', () => { resetForm(); msg(''); });

  $('doc-list').addEventListener('click', async ev => {
    const b = ev.target.closest('button[data-act]'); if (!b) return;
    const d = docs.find(x => x.id === b.dataset.id); if (!d) return;
    if (b.dataset.act === 'edit') {
      editing = d.id;
      $('doc-section').value = d.section; $('doc-title').value = d.title; $('doc-title-ko').value = d.title_ko;
      $('doc-date').value = /^\d{4}-\d{2}-\d{2}$/.test(d.date) ? d.date : ''; $('doc-no').value = d.no; $('doc-note').value = d.note;
      $('doc-file-wrap').hidden = true;
      $('doc-mode').textContent = `수정 중: ${d.title_ko} (파일을 바꾸려면 삭제 후 다시 올려 주세요)`;
      $('doc-submit').textContent = '수정 저장'; $('doc-cancel').hidden = false;
      $('doc-form').scrollIntoView({ block: 'start', behavior: 'smooth' });
      return;
    }
    if (b.dataset.act === 'del' && !confirm(`'${d.title_ko}' 자료를 삭제할까요?\n사이트에서 사라지고, 드라이브 파일은 휴지통으로 이동합니다.`)) return;
    b.disabled = true;
    try {
      if (b.dataset.act === 'del') await call({ action: 'docDelete', id: d.id });
      else await call({ action: 'docMove', id: d.id, dir: b.dataset.act });
      msg(b.dataset.act === 'del' ? '삭제했습니다.' : '');
      await loadList();
    } catch (e) { msg(`처리하지 못했습니다: ${e.message}`); b.disabled = false; }
  });
  $('doc-reload').addEventListener('click', loadList);
  loadList();
})();
