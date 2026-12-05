// Episodes that play only with an access code. The site is static (GitHub
// Pages), so there's no server to check a code against. Instead the video
// link itself is stored encrypted, with a key derived from the code: without
// the code the link can't be recovered from the site's files, and a wrong code
// simply fails to decrypt. Locked strings are made by `npm run lock-video`
// (tools/lock-video.mjs), which must stay in step with this file.
//
// Format: "v1.<salt>.<iv>.<ciphertext>", base64url parts; key = PBKDF2-SHA256
// (ITERATIONS rounds, 16-byte salt) of the normalized code; AES-256-GCM.
//
// Limits, by design of a static site: whoever has the code can pass on the
// code or the decrypted link; and a short code can be guessed offline, so use
// 8+ characters, not 4 digits.

export const LOCK_ITERATIONS = 200_000;

/** Codes are typed by people: ignore case and spaces. */
export const normalizeCode = (code: string) => code.replace(/\s+/g, '').toLowerCase();

const fromB64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** The video link, or null if the code is wrong (or the string is malformed). */
export async function unlockVideo(locked: string, code: string): Promise<string | null> {
  const [version, salt, iv, data] = locked.split('.');
  if (version !== 'v1' || !salt || !iv || !data || !crypto?.subtle) return null;
  try {
    const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(normalizeCode(code)), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: fromB64url(salt), iterations: LOCK_ITERATIONS, hash: 'SHA-256' },
      material,
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt'],
    );
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64url(iv) }, key, fromB64url(data));
    return new TextDecoder().decode(plain);
  } catch {
    return null; // wrong code: AES-GCM's integrity check fails
  }
}

// Remembered per device once entered, so a returning viewer isn't asked again.
const storageKey = (episode: number) => `titanic-episode-code-${episode}`;

export const rememberedCode = (episode: number): string | null => {
  try {
    return localStorage.getItem(storageKey(episode));
  } catch {
    return null;
  }
};

export const rememberCode = (episode: number, code: string) => {
  try {
    localStorage.setItem(storageKey(episode), code);
  } catch {
    // Private mode / storage off: they'll just be asked again next time.
  }
};

export const forgetCode = (episode: number) => {
  try {
    localStorage.removeItem(storageKey(episode));
  } catch {
    // nothing stored
  }
};
