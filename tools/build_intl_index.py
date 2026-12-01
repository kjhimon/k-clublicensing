# -*- coding: utf-8 -*-
"""AFC·FIFA PDF 본문을 조항(제목) 단위로 나눠 data/intl-articles.json에 넣는다 (검색용).

사용 예:
  python3 tools/build_intl_index.py --pdf 원본.pdf --doc-id fifa-circ-1965 --org FIFA \
      --title "FIFA Circular no. 1965 – ..." --file docs/intl/fifa-circular-1965.pdf
같은 doc-id로 다시 실행하면 그 자료의 조항만 새로 바꾼다.
필요: pdftotext(poppler)
"""
import argparse, json, os, re, subprocess
from collections import Counter

ap = argparse.ArgumentParser()
ap.add_argument('--pdf', required=True); ap.add_argument('--doc-id', required=True)
ap.add_argument('--org', required=True); ap.add_argument('--title', required=True)
ap.add_argument('--title-ko', default=''); ap.add_argument('--file', default='')
ap.add_argument('--url', default=''); ap.add_argument('--translation', default='')
ap.add_argument('--out', default='data/intl-articles.json')
a = ap.parse_args()

def page_text(p):
    return subprocess.run(['pdftotext', '-raw', '-f', str(p), '-l', str(p), a.pdf, '-'], capture_output=True, text=True).stdout
npages = int(re.search(r'Pages:\s+(\d+)', subprocess.run(['pdfinfo', a.pdf], capture_output=True, text=True).stdout).group(1))
pages = [page_text(p) for p in range(1, npages + 1)]

# PDF가 낱말 중간을 띄어 놓은 것 고치기 (예: "release d" → "released")
#  wordfreq(pip install wordfreq)가 있으면 영어 낱말 빈도로 판단, 없으면 문서 안 낱말로만 판단
try:
    from wordfreq import zipf_frequency
    def z(w): return zipf_frequency(w, 'en')
except ImportError:
    vocab = Counter(w.lower() for t in pages for w in re.findall(r"[A-Za-z]+", t))
    def z(w): return 4.0 if vocab[w.lower()] >= 2 else 0.0
WORD = re.compile(r"[A-Za-z]+")
def join_words(text):
    toks = text.split(' ')
    out = []
    for t in toks:
        if out and WORD.fullmatch(t) and WORD.fullmatch(out[-1]):
            j = out[-1] + t
            zj = z(j.lower())
            if zj >= 3.0 and zj >= min(z(out[-1].lower()), z(t.lower())) - 0.3:
                out[-1] = j; continue
        out.append(t)
    return ' '.join(out)

MONTHS = 'January|February|March|April|May|June|July|August|September|October|November|December'
def fix(line):
    line = re.sub(r'\b20 (\d\d)\b', r'20\1', line)                       # 20 26 → 2026
    line = re.sub(r'\b(20\d) (\d)\b', r'\1\2', line)                     # 202 5 → 2025
    line = re.sub(r'(\d),(\d) (\d{2})\b', r'\1,\2\3', line)               # 5,0 00 → 5,000
    line = re.sub(rf'\b(\d) (\d) ({MONTHS})\b', r'\1\2 \3', line)         # 3 1 October → 31 October
    line = re.sub(r'\s+([,.;:)’])', r'\1', line).replace('( ', '(').replace('“ ', '“')
    return re.sub(r'\s{2,}', ' ', line).strip()

SKIP = re.compile(r'^(Fédération Internationale de Football Association|www\.FIFA\.com|\d{1,2}|TO THE MEMBER ASSOCIATIONS OF FIFA)$')
H1 = re.compile(r'^(\d{1,2})\s?\.\s+([A-Z].{2,})$')
H2 = re.compile(r'^([a-h])\s?\.\s+([A-Z].{2,})$')

articles, cur = [], None
h1 = h2 = ''
def flush():
    if cur and cur['text'].strip():
        cur['text'] = join_words(re.sub(r'\s+', ' ', cur['text']).strip())
        cur['text'] = re.sub(r'\s+([,.;:)’”])', r'\1', cur['text']).replace(' -', '-')
        articles.append(cur)
for pi, t in enumerate(pages, start=1):
    for raw in t.splitlines():
        line = fix(raw.strip())
        if not line or SKIP.match(line):
            continue
        m1, m2 = H1.match(line), H2.match(line)
        if m1 or m2 or cur is None or cur['page'] != pi or len(cur['text']) > 1400:
            if m1: h1, h2 = f"{m1.group(1)}. {m1.group(2)}", ''
            elif m2: h2 = f"{m2.group(1)}. {m2.group(2)}"
            flush()
            title = (h2 or h1 or 'Introduction')
            no = h1.split('.')[0] + (('.' + h2.split('.')[0]) if h2 else '') if h1 else '서문'
            cur = {'doc': a.doc_id, 'no': no, 'title': title, 'page': pi, 'text': ''}
            if m1 or m2:
                continue
        cur['text'] += ' ' + line
flush()

data = json.load(open(a.out, encoding='utf-8'))
data['docs'] = [d for d in data.get('docs', []) if d['id'] != a.doc_id] + [{k: v for k, v in {
    'id': a.doc_id, 'title': a.title, 'title_ko': a.title_ko, 'org': a.org, 'file': a.file, 'url': a.url, 'translation': a.translation}.items() if v}]
data['articles'] = [x for x in data.get('articles', []) if x['doc'] != a.doc_id] + articles
json.dump(data, open(a.out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(f'{a.doc_id}: {len(articles)} articles from {npages} pages')
for x in articles: print(f"  p.{x['page']} [{x['no']}] {x['title'][:60]} | {x['text'][:90]}")
