"""Extract registered PDF clips for high-resolution classroom portraits.

Run with PyMuPDF 1.26.5. Paths and page numbers are checked against the source
manifest. The source PDF is never embedded in the editor or written to Git.
"""
import argparse
import hashlib
import json
from pathlib import Path
from urllib.parse import urlparse
from urllib.request import urlopen

import pymupdf


def extract(folder, fetch=False):
    records = json.loads(Path(__file__).with_name("sources.json").read_text())
    folder.mkdir(exist_ok=True, parents=True)
    for key, entry in records.items():
        url = entry["pdf"]
        path = folder / Path(urlparse(url).path).name
        if not path.exists() and fetch:
            with urlopen(url, timeout=60) as response:
                data = response.read()
            if hashlib.sha256(data).hexdigest() != entry["sha256"]:
                raise ValueError(f"Source hash mismatch for {url}")
            path.write_bytes(data)
        if not path.is_file():
            raise FileNotFoundError(f"Supply {path} from {url} or use --fetch")
        if hashlib.sha256(path.read_bytes()).hexdigest() != entry["sha256"]:
            raise ValueError(f"Source hash mismatch for {path}")
        with pymupdf.open(path) as pdf:
            page = pdf[entry["page"] - 1]
            clip = pymupdf.Rect(entry["box"])
            pixels = page.get_pixmap(matrix=pymupdf.Matrix(7.5, 7.5), clip=clip)
            pixels.save(folder / f"{key}@3.png")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("--fetch", action="store_true", help="download missing PDFs")
    args = parser.parse_args()
    extract(args.folder, args.fetch)
