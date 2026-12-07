const encoder = new TextEncoder();
export const SESSION_COOKIE = 'absen_session';
const SESSION_SECRET = () => process.env.AUTH_SECRET;

function encodeBase64Url(bytes: Uint8Array) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function decodeBase64Url(value: string) {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (value.length % 4)) % 4);
  const binary = atob(base64);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

async function getSigningKey(secret: string) {
  return globalThis.crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

export async function createSessionToken(username: string, expiresAt: number) {
  const secret = SESSION_SECRET();
  if (!secret || secret.length < 32) throw new Error('AUTH_SECRET must be at least 32 characters.');

  const payload = encodeBase64Url(encoder.encode(JSON.stringify({ username, expiresAt })));
  const key = await getSigningKey(secret);
  const signature = await globalThis.crypto.subtle.sign('HMAC', key, encoder.encode(payload));
  return `${payload}.${encodeBase64Url(new Uint8Array(signature))}`;
}

export async function verifySessionToken(token?: string) {
  const secret = SESSION_SECRET();
  if (!token || !secret || secret.length < 32) return false;

  const [payload, signature, extra] = token.split('.');
  if (!payload || !signature || extra !== undefined) return false;

  try {
    const key = await getSigningKey(secret);
    const valid = await globalThis.crypto.subtle.verify(
      'HMAC',
      key,
      decodeBase64Url(signature),
      encoder.encode(payload)
    );
    if (!valid) return false;

    const session = JSON.parse(new TextDecoder().decode(decodeBase64Url(payload))) as {
      username?: unknown;
      expiresAt?: unknown;
    };
    return (
      typeof session.username === 'string' &&
      typeof session.expiresAt === 'number' &&
      session.expiresAt > Date.now()
    );
  } catch {
    return false;
  }
}
