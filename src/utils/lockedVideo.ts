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

// One key derivation per (code, salt): episodes locked with the same salt
// (`--same-key-as` in the tool) share it, so opening all of them costs one
// PBKDF2 run, not one per episode — that's what makes a phone slow here.
const keys = new Map<string, Promise<CryptoKey>>();
const keyFor = (code: string, salt: string) => {
  const id = `${salt}:${normalizeCode(code)}`;
  let key = keys.get(id);
  if (!key) {
    key = crypto.subtle
      .importKey('raw', new TextEncoder().encode(normalizeCode(code)), 'PBKDF2', false, ['deriveKey'])
      .then((material) =>
        crypto.subtle.deriveKey(
          { name: 'PBKDF2', salt: fromB64url(salt), iterations: LOCK_ITERATIONS, hash: 'SHA-256' },
          material,
          { name: 'AES-GCM', length: 256 },
          false,
          ['decrypt'],
        ),
      );
    keys.set(id, key);
  }
  return key;
};

/** The video link, or null if the code is wrong (or the string is malformed). */
export async function unlockVideo(locked: string, code: string): Promise<string | null> {
  const [version, salt, iv, data] = locked.split('.');
  if (version !== 'v1' || !salt || !iv || !data || !crypto?.subtle) return null;
  try {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64url(iv) }, await keyFor(code, salt), fromB64url(data));
    return new TextDecoder().decode(plain);
  } catch {
    return null; // wrong code: AES-GCM's integrity check fails
  }
}

/** Every locked episode this code opens: { episode number → video link }. */
export async function unlockAll(episodes: { number: number; lockedVideo?: string }[], code: string): Promise<Record<number, string>> {
  const opened = await Promise.all(
    episodes.filter((ep) => ep.lockedVideo).map(async (ep) => [ep.number, await unlockVideo(ep.lockedVideo!, code)] as const),
  );
  return Object.fromEntries(opened.filter(([, url]) => url)) as Record<number, string>;
}

// One code for the whole series, remembered per device once entered, so a
// returning viewer isn't asked again.
const STORAGE_KEY = 'titanic-access-code';

export const rememberedCode = (): string | null => {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
};

export const rememberCode = (code: string) => {
  try {
    localStorage.setItem(STORAGE_KEY, code);
  } catch {
    // Private mode / storage off: they'll just be asked again next time.
  }
};

export const forgetCode = () => {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // nothing stored
  }
};
