// Locks a video link with an access code, for an episode that should play
// only after the code is entered on the site (see src/utils/lockedVideo.ts —
// same format, key derivation and cipher; keep the two in step).
//
//   npm run lock-video -- --code "MY-CODE-2026" --url "https://vimeo.com/123/abc"
//
// Prints a "v1.…" string: put it in the episode's `lockedVideo` field in
// src/data/episodes.ts and empty its `vimeoId` (the open link must not stay
// on the site). For every episode after the first, add
// --same-key-as "<another episode's v1.… string>": it reuses that string's
// salt, so the site derives the key once for all episodes, not per episode
// (that derivation is deliberately slow, and adds up on phones).
// Check a string round-trips with --check:
//
//   npm run lock-video -- --check "v1.…" --code "MY-CODE-2026"
import { webcrypto as crypto } from 'node:crypto';
import { parseArgs } from './lib/browser.mjs';

const ITERATIONS = 200_000; // = LOCK_ITERATIONS in src/utils/lockedVideo.ts
const normalizeCode = (code) => code.replace(/\s+/g, '').toLowerCase();
const b64url = (bytes) => Buffer.from(bytes).toString('base64url');
const fromB64url = (s) => new Uint8Array(Buffer.from(s, 'base64url'));

async function keyFor(code, salt, usage) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(normalizeCode(code)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' }, material, { name: 'AES-GCM', length: 256 }, false, [usage]);
}

const args = parseArgs();
if (typeof args.code !== 'string' || (typeof args.url !== 'string' && typeof args.check !== 'string')) {
  console.error('Usage: npm run lock-video -- --code "<code>" --url "<video link>"\n       npm run lock-video -- --code "<code>" --check "v1.…"');
  process.exit(1);
}
if (normalizeCode(args.code).length < 8) console.warn('⚠ Codes shorter than 8 characters are easy to guess offline.');

if (typeof args.check === 'string') {
  const [, salt, iv, data] = args.check.split('.');
  try {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64url(iv) }, await keyFor(args.code, fromB64url(salt), 'decrypt'), fromB64url(data));
    console.log(`OK: ${new TextDecoder().decode(plain)}`);
  } catch {
    console.error('✗ This code does not open that string.');
    process.exit(1);
  }
} else {
  const salt = typeof args['same-key-as'] === 'string' ? fromB64url(args['same-key-as'].split('.')[1]) : crypto.getRandomValues(new Uint8Array(16));
  if (typeof args['same-key-as'] === 'string') {
    // Must be the same code too, or the shared key is a different one anyway.
    const [, s0, iv0, d0] = args['same-key-as'].split('.');
    try {
      await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64url(iv0) }, await keyFor(args.code, fromB64url(s0), 'decrypt'), fromB64url(d0));
    } catch {
      console.error('✗ --same-key-as was locked with a different code.');
      process.exit(1);
    }
  }
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFor(args.code, salt, 'encrypt'), new TextEncoder().encode(args.url.trim()));
  console.log(['v1', b64url(salt), b64url(iv), b64url(new Uint8Array(data))].join('.'));
}
