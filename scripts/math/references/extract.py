"""Rebuild the working set from the published KICE and EBSi question papers.

Run from the project root with Python 3.9+, PyMuPDF and Pillow.
No question sheets, answer keys or full question text go in the build.
"""

import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
import fitz
from PIL import Image

HERE = Path(__file__).resolve().parent
BOOKS = json.loads((HERE / 'sources.json').read_text())
PARTS = ['common', 'prob', 'calc', 'geo']
MONTHS = ['JUN', 'SEP', 'CSAT']


def pages(out, download=False):
    for year in range(2023, 2029):
        for month in (['SAMPLE'] if year == 2028 else MONTHS):
            sample = month == 'SAMPLE'
            key = f'{year}-{month}'
            parts = [('', 0, 12 if sample else 20, 0)] if key in BOOKS else [
                ('-B', 0, 8, 0), ('-A', 8, 12, 0),
                ('-B', 8, 12, 4), ('-C', 8, 12, 8),
            ]
            for suffix, start, end, shift in parts:
                name = key + suffix
                spec = BOOKS[name]
                path = out / 'exam-pdf' / (name + '.pdf')
                if not path.is_file() and download:
                    path.parent.mkdir(exist_ok=True, parents=True)
                    subprocess.run(['curl', '--retry', '2', '--fail', '--location', '--silent',
                                    '--show-error', '--max-time', '60', spec['url'], '-o', path], check=True)
                if hashlib.sha256(path.read_bytes()).hexdigest() != spec['sha256']:
                    sys.exit('Check source revision for ' + name)
                with fitz.open(path) as document:
                    assert len(document) == (12 if suffix or sample else 20)
                    first = document[0].get_text()
                    assert str(year) + '학년도' in first
                    if sample:
                        assert '예시문항' in first and '수학영역' in first
                    elif month != 'CSAT':
                        assert ('6' if month == 'JUN' else '9') + '월 모의평가' in first
                    for i in range(start, end):
                        yield key, name, i + shift + 1, document[i]


def pictures(page):
    images = sorted((fitz.Rect(m['bbox']) for m in page.get_image_info()),
                    key=lambda rect: (rect.x0, rect.y0))
    # Exclude the running title, section name, and inline math symbols.
    # Some booklets draw one diagram in up to eight horizontal strips.
    boxes = []
    for r in images:
        if r.y0 < 199 or r.width < 28:
            continue
        for cluster in boxes:
            if (abs(cluster.x0-r.x0) < .5 and abs(cluster.x1-r.x1) < .5 and
                    (abs(cluster.y1-r.y0) < .5 or abs(cluster.y0-r.y1) < .5)):
                cluster.include_rect(r)
                break
        else:
            boxes.append(r)
    return sorted(boxes, key=lambda r: (r.x0 > 420, r.y0, r.x0))



def tables(page):
    # Vertical borders in the same row interval expose statistical tables.
    # A two-line rectangle (statement box) or a short inline answer field
    # doesn't belong to the diagram inventory.
    levels = {}
    for item in page.get_drawings():
        r = item['rect']
        if r.width < .8 and r.height > 28 and 195 < r.y0 < 820 and 80 < r.x0 < 761:
            levels.setdefault((r.y0, r.y1, r.x0 > 420), set()).add(r.x0)
    for (y0, y1, _), xs in levels.items():
        if len(xs) >= 3:
            yield fitz.Rect(min(xs)-2, y0-2, max(xs)+2, y1+2)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--out', type=Path, default=Path('test-results/science-work'))
    parser.add_argument('--download', action='store_true')
    parser.add_argument('--review', action='store_true')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    out = args.out
    page_dir, images = out/'math-pages', out/'math-originals'
    rows = []
    for p in [images, page_dir]:
        p.mkdir(exist_ok=True, parents=True)
    visited = 0
    for key, name, number, page in pages(out, args.download):
        visited += 1
        part = 'sample' if key == '2028-SAMPLE' else PARTS[max(0, (number - 5)//4)]
        q = [(int(x > 415), y, int(t[:-1])) for x, y, _, _, t, *_ in page.get_text('words')
             if re.fullmatch(r'[1-9]\d?\.', t) and y > 145 and (x <= 105 or 415 < x < 462)]
        if args.review:
            pix = page.get_pixmap(matrix=fitz.Matrix(.235, .235), colorspace=fitz.csGRAY)
            thumb = Image.frombytes('L', (pix.width, pix.height), pix.samples)
            thumb.save(page_dir / f'{key}-p{number:02d}.png')
        grid = list(tables(page)) if part in ('prob', 'sample') else []
        for box in pictures(page) + grid:
            side = int((box.x0 + box.x1) / 2 > 420)
            prior = [n for right, y, n in q if right == side and y < box.y0 + 12]
            question = max(prior, default=0)
            if question == 0:
                raise ValueError((key, number, list(box), q))
            tag = 'T' if box in grid else 'F'
            prefix = f'{key}-math_{part}-Q{question:02d}-{tag}'
            idx = 1 + sum(r['id'].startswith(prefix) for r in rows)
            code = prefix + f'{idx:02d}'
            scale = 300/72
            pix = page.get_pixmap(clip=box, matrix=fitz.Matrix(scale,scale),colorspace=fitz.csGRAY)
            pix.save(images / (code+'.png'))
            rows.append({'id':code, 'source': name, 'page':page.number+1,
                         'sheet':number, 'part':part, 'number':question,
                         'kind':'table' if box in grid else 'diagram',
                         'rect':[round(x,3) for x in box], 'w':pix.width, 'h':pix.height,
                         'widthMm':round(box.width*25.4/72,2)})
    rows.sort(key=lambda r: (r['part'] == 'sample', r['kind'] == 'table'))
    assert visited == 312 and len(rows) == 139 and len({row['id'] for row in rows}) == 139
    assert sum(r['kind'] == 'table' for r in rows) == 7
    assert [r['number'] for r in rows if r['part'] == 'sample'] == [12, 17, 19, 21, 27, 29]
    (out/'math-source.json').write_text(json.dumps(rows, indent=2)+'\n')
    if args.check:
        base = HERE.parents[2] / 'reference' / 'math'
        expected = json.loads((base/'index.json').read_text())
        assert len(expected) == len(rows)
        for row, stored in zip(rows, expected):
            code = row['id']
            for key in ['id', 'source', 'page', 'rect', 'w', 'h', 'widthMm']:
                assert row[key] == stored[key], (code, key)
            png = code + '.png'
            assert Image.open(images / png).tobytes() == Image.open(base / code[:4] / png).tobytes(), code
    print('Inspected', visited, 'pages, found', len(rows), 'diagrams including tables.')


if __name__ == '__main__':
    main()
