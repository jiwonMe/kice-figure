import {copyFileSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';

// Publish the checked vector render, never the source PNG or the layer document.
const dir = 'test-results/teacher';
const out = 'scripts/teacher/previews';
const panels = JSON.parse(readFileSync(join(dir, 'panels.json'), 'utf8'));
mkdirSync(out, {recursive: true});
for (const panel of panels) {
  const file = panel.id + '.png';
  copyFileSync(join(dir, 'checks', file), join(out, file));
  panel.vectorPreview = true;
}
writeFileSync(join(out, 'index.json'), JSON.stringify(panels, null, 2) + '\n');
