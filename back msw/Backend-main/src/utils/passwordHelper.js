import { pbkdf2, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const derive = promisify(scrypt);
const legacyDerive = promisify(pbkdf2);
const options = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };

export async function encrypt(password) {
  const salt = randomBytes(16).toString("hex");
  const key = await derive(password, salt, 32, options);
  return ["scrypt-v1", salt, key.toString("hex")].join("$");
}

export async function compare(password, hash) {
  if (typeof password !== "string" || typeof hash !== "string") return false;
  const match = /^scrypt-v1\$([a-f0-9]{32})\$([a-f0-9]{64})$/.exec(hash);
  if (match) {
    const key = await derive(password, match[1], 32, options);
    return timingSafeEqual(key, Buffer.from(match[2], "hex"));
  }
  // Existing accounts retain their original verifier until their password changes.
  if (!process.env.PASSWORD_SALT || !/^[a-f0-9]{64}$/.test(hash)) return false;
  const key = await legacyDerive(password, process.env.PASSWORD_SALT, 10, 32, "sha512");
  return timingSafeEqual(key, Buffer.from(hash, "hex"));
}
