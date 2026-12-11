import 'server-only';
import { scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);
const KEY_LENGTH = 64;

export async function verifyPassword(password: string, storedHash: string) {
  const [algorithm, salt, savedKey, extra] = storedHash.split('$');
  if (algorithm !== 'scrypt' || !salt || !savedKey || extra !== undefined) return false;

  try {
    const expected = Buffer.from(savedKey, 'base64url');
    if (expected.length !== KEY_LENGTH) return false;
    const actual = (await scrypt(password, salt, KEY_LENGTH)) as Buffer;
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}
