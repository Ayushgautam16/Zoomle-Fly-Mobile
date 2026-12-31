import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';

const read = (rel) => fs.readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');

test('EN/HI/NE localization strings contain Zoomlefly & Zora AI and zero visible Dalle/Zoomle Fly', () => {
  const loc = read('src/localization/index.ts');
  for (const key of ['en:', 'hi:', 'ne:']) {
    assert.ok(loc.includes(key), `Missing locale block ${key}`);
  }
  assert.ok(loc.includes("brand: 'Zoomlefly'"));
  assert.ok(loc.includes("title: 'Zora AI'"));
  assert.ok(!/Zoomle Fly/.test(loc), 'Found spaced "Zoomle Fly" in mobile localization');
  // Visible values must not say Dalle (property key `dalle:` allowed for compatibility)
  const quotedValues = [...loc.matchAll(/'([^']*)'/g)].map((m) => m[1]);
  const dalleValues = quotedValues.filter((v) => /\bdalle\b/i.test(v));
  assert.deepEqual(dalleValues, [], `Visible Dalle string leaked: ${dalleValues.join(', ')}`);
});

test('Light and OLED Dark theme tokens are strictly pure monochrome with zero blue primary', () => {
  const theme = read('src/config/theme.ts');
  assert.ok(theme.includes("canvas: '#FFFFFF'"));
  assert.ok(theme.includes("canvas: '#000000'"));
  assert.ok(theme.includes("primary: '#0A0A0A'"));
  assert.ok(theme.includes("primary: '#FFFFFF'"));
  assert.ok(!/#1756D1|#2563EB|#023c69/i.test(theme), 'Blue primary color detected in monochrome theme');
});

test('apiClient NEVER falls back to localhost or 10.0.2.2 in release builds', () => {
  const client = read('src/services/apiClient.ts');
  const devIdx = client.indexOf('if (__DEV__)');
  const localIdx = client.indexOf("'http://10.0.2.2:4000/api/v1'");
  assert.ok(devIdx > -1 && localIdx > devIdx, '10.0.2.2 fallback must be strictly inside if (__DEV__)');
});

test('Android network_security_config enforces HTTPS base-config globally', () => {
  const nsc = read('android/app/src/main/res/xml/network_security_config.xml');
  assert.ok(nsc.includes('base-config cleartextTrafficPermitted="false"'));
});

test('All required core Mobile route screens exist', () => {
  for (const r of [
    'app/(tabs)/index.tsx',
    'app/(tabs)/reels.tsx',
    'app/(tabs)/create.tsx',
    'app/(tabs)/communities.tsx',
    'app/(tabs)/profile.tsx',
    'app/post/[id].tsx',
    'app/u/[handle].tsx',
    'app/followers.tsx',
    'app/settings.tsx',
    'app/stories.tsx',
    'app/channels/[id].tsx',
    'app/messages.tsx',
    'app/courses.tsx',
    'app/events.tsx',
    'app/challenges.tsx',
    'app/videos.tsx',
    'app/notifications.tsx',
    'app/search.tsx',
    'app/subscriptions.tsx',
  ]) {
    assert.ok(fs.existsSync(new URL(`../${r}`, import.meta.url)), `Missing route ${r}`);
  }
});

test('Story viewer, Reel upload retry flow, and Channel detail playback are wired to real APIs', () => {
  const stories = read('app/stories.tsx');
  assert.ok(stories.includes("'/stories'") && stories.includes('/view'));
  assert.ok(stories.includes("method: 'DELETE'"));

  const create = read('app/(tabs)/create.tsx');
  assert.ok(create.includes("mode === 'reel'"));
  assert.ok(create.includes("contentType: 'video/mp4'"));
  assert.ok(create.includes('Retry'));

  const channel = read('app/channels/[id].tsx');
  assert.ok(channel.includes('/channels/${id}'));
  assert.ok(channel.includes('VideoView'));

  const videos = read('app/videos.tsx');
  assert.ok(videos.includes('/channels/${c.id}'));
  assert.ok(videos.includes('VideoView'));
});
