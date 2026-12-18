"""Prepare the private, local-only 2027 secondary teacher exam library."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess

import fitz
from PIL import Image

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / 'test-results' / 'teacher'


def paper_file(paper, download):
    path = OUT / 'pdf' / Path(paper['url']).name
    if not path.exists() and download:
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_suffix('.part')
        subprocess.run(['curl', '-fsSL', '--retry', '2', '--max-time', '60',
                        paper['url'], '-o', tmp], check=True)
        if hashlib.sha256(tmp.read_bytes()).hexdigest() != paper['sha256']:
            raise ValueError(f'Unexpected PDF revision: {path.name}')
        tmp.replace(path)
    if hashlib.sha256(path.read_bytes()).hexdigest() != paper['sha256']:
        raise ValueError(f'Unexpected PDF revision: {path.name}')
    return path


def extract(page, panel):
    if 'clip' in panel:
        # The two social studies tables are PDF text and rules, not bitmaps.
        rect = fitz.Rect(panel['clip'])
        pix = page.get_pixmap(clip=rect, dpi=300, colorspace=fitz.csGRAY)
        return Image.frombytes('L', (pix.width, pix.height), pix.samples), rect.width

    # Display order includes the page footer at index zero. Some figures are
    # consecutive strips. Concatenate decoded samples, never rasterize the page.
    info = page.get_image_info(xrefs=True)
    strips = [info[i] for i in panel['images']]
    first = strips[0]
    width = first['width']
    left, top, right, _ = first['bbox']
    samples = bytearray()
    for strip in strips:
        x, y, x2, bottom = strip['bbox']
        if (strip['width'] != width or max(abs(x-left), abs(y-top), abs(x2-right)) > .01
                or strip['transform'][0] <= 0 or strip['transform'][3] <= 0):
            raise ValueError(f'Not aligned vertical strips: {panel}')
        pix = fitz.Pixmap(page.parent, strip['xref'])
        if pix.n != 1 or pix.alpha or pix.stride != width:
            raise ValueError(f'Expected opaque gray image: {panel}')
        samples.extend(pix.samples)
        top = bottom
    return Image.frombytes('L', (width, len(samples) // width), bytes(samples)), right-left


def prepare(download):
    rows = []
    OUT.mkdir(parents=True, exist_ok=True)
    for paper in json.loads((HERE / 'papers.json').read_text(encoding='utf8')):
        counts = {}
        with fitz.open(paper_file(paper, download)) as doc:
            for panel in paper['panels']:
                page, q = panel['page'], panel['question']
                counts[q] = counts.get(q, 0) + 1
                suffix = 'T' if 'clip' in panel else 'F'
                part = paper['part']
                key = f"2027-TEACH{part}-{paper['code']}-Q{q:02}-{suffix}{counts[q]:02}"
                image, points = extract(doc[page-1], panel)
                path = OUT / (key + '.png')
                image.save(path)
                with Image.open(path) as saved:
                    if saved.size != image.size or saved.tobytes() != image.tobytes():
                        raise ValueError(f'PNG round-trip changed pixels: {key}')
                rows.append(dict(id=key, year=2027, exam='TEACH'+part, subject=paper['subject'],
                                 number=q, mode='중등임용 '+paper['area'], sub=panel['title'],
                                 placement='대표', evidence=f"중등임용 전공{part} {panel['title']}",
                                 paper=paper['url']+f'#page={page}', paperPage=page,
                                 widthMm=round(points * 25.4 / 72, 2)))
    tmp = OUT / 'index.tmp'
    tmp.write_text(json.dumps(rows, ensure_ascii=False, indent=2), encoding='utf8')
    tmp.replace(OUT / 'panels.json')
    print(f'{len(rows)} verified panels → {OUT}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--download', action='store_true', help='fetch missing PDFs from KICE')
    prepare(parser.parse_args().download)
