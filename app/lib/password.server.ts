import crypto from 'node:crypto';

const SALT_BYTES = 16;
const KEY_LENGTH = 64;
const SALT_HEX_PATTERN = /^[0-9a-f]{32}$/;
const KEY_HEX_PATTERN = /^[0-9a-f]{128}$/;

function scryptAsync(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, KEY_LENGTH, (err, derivedKey) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(derivedKey);
    });
  });
}

/**
 * Hashes a plaintext password using Node's native async scrypt.
 * Output format: <salt_hex>:<hash_hex>
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(SALT_BYTES).toString('hex');
  const hash = (await scryptAsync(password, salt)).toString('hex');
  return `${salt}:${hash}`;
}

/**
 * Verifies a plaintext password against a stored scrypt hash.
 */
export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  try {
    const parts = storedHash.split(':');
    if (parts.length !== 2) return false;

    const [salt, key] = parts;
    if (!SALT_HEX_PATTERN.test(salt) || !KEY_HEX_PATTERN.test(key)) return false;

    const keyBuffer = Buffer.from(key, 'hex');
    if (keyBuffer.length !== KEY_LENGTH) return false;

    const derivedKey = await scryptAsync(password, salt);
    if (keyBuffer.length !== derivedKey.length) return false;

    return crypto.timingSafeEqual(keyBuffer, derivedKey);
  } catch {
    return false;
  }
}
