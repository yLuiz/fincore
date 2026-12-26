import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const dummyHash = `${'0'.repeat(32)}:${'0'.repeat(128)}`;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = (await derive(password, salt, 64)) as Buffer;
  return `${salt.toString('hex')}:${key.toString('hex')}`;
}

export async function verifyPassword(
  password: string,
  hash: string | null | undefined,
): Promise<boolean> {
  const [salt, key] = (hash ?? dummyHash).split(':');
  const actual = (await derive(
    password,
    Buffer.from(salt, 'hex'),
    64,
  )) as Buffer;
  return timingSafeEqual(actual, Buffer.from(key, 'hex')) && Boolean(hash);
}
