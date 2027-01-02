import assert from 'node:assert/strict';
import test from 'node:test';
import { decryptPayload, encryptPayload, hasExplicitEncryptionKey } from './oauthHelpers';
import { runBoundedConcurrency } from './publisherService';
import { isR2DevPublicUrl, validateVideoUrl } from './r2Storage';

test('validateVideoUrl allows clean public HTTPS URLs and blocks SSRF targets', () => {
  const ok = validateVideoUrl('https://media.fivers.id/videos/demo.mp4');
  assert.equal(ok.ok, true);

  for (const bad of [
    'http://media.fivers.id/video.mp4',
    'https://localhost/video.mp4',
    'https://127.0.0.1/video.mp4',
    'https://169.254.169.254/latest/meta-data/',
    'https://10.0.0.5/internal.mp4',
    'https://192.168.1.10/cam.mp4',
    'https://172.16.0.2/video.mp4',
    'https://user:pass@media.fivers.id/video.mp4',
    'not-a-url',
  ]) {
    const res = validateVideoUrl(bad);
    assert.equal(res.ok, false, `Expected ${bad} to be rejected`);
  }
});

test('isR2DevPublicUrl accurately detects default r2.dev vs custom domains', () => {
  assert.equal(isR2DevPublicUrl('https://pub-123456.r2.dev/videos/a.mp4'), true);
  assert.equal(isR2DevPublicUrl('https://media.fivers.id/videos/a.mp4'), false);
});

test('TOKEN_ENCRYPTION_KEY is decoupled from GEMINI_API_KEY with legacy read fallback', () => {
  const before = { ...process.env };
  try {
    delete process.env.TOKEN_ENCRYPTION_KEY;
    process.env.GEMINI_API_KEY = 'legacy-gemini-key-only';
    assert.equal(hasExplicitEncryptionKey(), false);

    // Simulate a token encrypted under the old GEMINI_API_KEY
    process.env.TOKEN_ENCRYPTION_KEY = 'legacy-gemini-key-only';
    const legacyCiphertext = encryptPayload({ hello: 'world' });

    // Now rotate to a dedicated TOKEN_ENCRYPTION_KEY while GEMINI_API_KEY still exists
    process.env.TOKEN_ENCRYPTION_KEY = 'brand-new-dedicated-token-key';
    assert.equal(hasExplicitEncryptionKey(), true);
    assert.deepEqual(decryptPayload<{ hello: string }>(legacyCiphertext), { hello: 'world' });

    // New writes use TOKEN_ENCRYPTION_KEY and remain readable even after GEMINI_API_KEY is removed
    const freshCiphertext = encryptPayload({ ok: 123 });
    delete process.env.GEMINI_API_KEY;
    assert.deepEqual(decryptPayload<{ ok: number }>(freshCiphertext), { ok: 123 });
  } finally {
    process.env = before;
  }
});

test('runBoundedConcurrency respects concurrency cap and completes all jobs', async () => {
  let active = 0;
  let peak = 0;
  const completed: number[] = [];
  await runBoundedConcurrency([1, 2, 3, 4, 5, 6, 7], 3, async (n) => {
    active++;
    peak = Math.max(peak, active);
    await new Promise((r) => setTimeout(r, 15));
    completed.push(n);
    active--;
  });
  assert.ok(peak <= 3, `Expected peak <= 3, got ${peak}`);
  assert.equal(completed.length, 7);
});
