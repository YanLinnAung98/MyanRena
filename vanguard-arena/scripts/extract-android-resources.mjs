/* Stage 4: decode the base64-embedded Android icon/splash sources into
   resources/icon.png (1024x1024) and resources/splash.png (2732x2732).
   They are stored as .b64.txt because GitHub snapshot pushes are UTF-8
   only. Run before `npx capacitor-assets generate --android`. */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const resources = join(root, 'resources');
mkdirSync(resources, { recursive: true });
for (const name of ['icon', 'splash']) {
  const b64 = readFileSync(join(resources, `${name}.png.b64.txt`), 'utf8').replace(/\s+/g, '');
  const buf = Buffer.from(b64, 'base64');
  if (buf.subarray(1, 4).toString() !== 'PNG') throw new Error(`${name}: decoded data is not a PNG`);
  writeFileSync(join(resources, `${name}.png`), buf);
  console.log(`resources/${name}.png  ${buf.length} bytes`);
}
