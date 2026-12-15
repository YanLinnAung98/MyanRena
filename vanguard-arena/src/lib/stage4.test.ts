import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PWA_MANIFEST, OG_IMAGE_URL, SITE_URL } from '../../pwa-manifest.ts';
import { SHARE_URL, facebookShareUrl, shareText } from './share.ts';

test('stage4 manifest is installable and GitHub-Pages relative', () => {
  assert.equal(PWA_MANIFEST.short_name, 'MyanRena');
  assert.match(PWA_MANIFEST.name, /MyanRena/);
  assert.equal(PWA_MANIFEST.display, 'standalone');
  assert.equal(PWA_MANIFEST.start_url, './');
  assert.equal(PWA_MANIFEST.scope, './');
  assert.equal(PWA_MANIFEST.lang, 'my');
  const sizes = PWA_MANIFEST.icons.map((i) => `${i.sizes}:${i.purpose}`);
  assert.ok(sizes.includes('192x192:any'), '192 icon');
  assert.ok(sizes.includes('512x512:any'), '512 icon');
  assert.ok(sizes.includes('512x512:maskable'), 'maskable icon');
  for (const icon of PWA_MANIFEST.icons) assert.ok(!icon.src.startsWith('/'), `relative ${icon.src}`);
  const forms = PWA_MANIFEST.screenshots.map((s) => s.form_factor);
  assert.ok(forms.includes('wide') && forms.includes('narrow'), 'wide+narrow screenshots');
});

test('stage4 share URLs are absolute and encoded', () => {
  assert.equal(SHARE_URL, SITE_URL);
  assert.equal(OG_IMAGE_URL, 'https://yanlinnaung98.github.io/MyanRena/og-image.jpg');
  assert.equal(
    facebookShareUrl(),
    'https://www.facebook.com/sharer/sharer.php?u=https%3A%2F%2Fyanlinnaung98.github.io%2FMyanRena%2F'
  );
  assert.match(shareText('my'), /MyanRena/);
  assert.match(shareText('en'), /Wise Owl/);
});
