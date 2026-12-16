# Integrated science tutorial site

The public site is built from the checked-in catalogue under `tutorials/science28`. The web build emits both the home page and the tutorial entry point. The gallery, lessons and comparison views load on demand. The desktop build keeps its existing home and library.

- `/tutorial?part=2&t=90` opens the second film at 90 seconds, paused.
- `/tutorial/practice` lists all 39 boards. Add `?part=2` for the second film.
- `/tutorial/practice?board=Q01&step=29` opens a specific action. Steps start at 1 in links. Add `&view=data`, `&view=compare` or `&view=ai` to select another tab.
- Each lesson uses the editor's regular library routes. The original crop and the editable document share one stable reference ID.

## Test a checkout

```sh
npm run editor:build
node scripts/tutorials/check.mjs
EDITOR_BROWSER=webkit node scripts/tutorials/check.mjs
```

The checks map the production rewrites to local build files. Without the release package, the tests use an existing thumbnail in place of network screenshots and skip media decoding. To exercise the MP4s, WebPs and playback controls as well, set `TUTORIAL_MEDIA` to the directory containing the three MP4 files and the unpacked practice folder. No network credentials are needed.

## Refresh a release

```sh
node scripts/tutorials/prepare.mjs /path/to/verified/youtube
npm run editor:build
TUTORIAL_MEDIA=/path/to/verified/youtube node scripts/tutorials/check.mjs
```

The exporter uses `cwebp` to prepare covers and tiles. It verifies media hashes against the package checksums and validates the narration links against the lesson chapters. It writes the catalogue and static assets only. The release inputs, recordings and credentials stay out of the repository.

The three MP4s and the editing materials ZIP are served by public Vercel Blob from the paths in `catalog.json`. These paths contain the first 12 hexadecimal characters of each file's SHA-256 digest. Step frames use `steps/<board>/<hash>.webp` with the original 18-character digest. Upload changed public files to their new paths and check availability before publishing a new catalogue. Older immutable URLs can still be in use. No write credentials or Blob SDK are used by the site.
