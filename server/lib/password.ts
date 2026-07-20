/**
 * Password hashing helpers with bcrypt + plaintext migration fallback
 */

import bcrypt from "bcryptjs";

const SALT_ROUNDS = 10;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

/**
 * Verify password against stored hash or legacy plaintext.
 * Returns { valid, needsRehash } so callers can upgrade plaintext to bcrypt.
 */
export async function verifyPassword(
  password: string,
  stored: string
): Promise<{ valid: boolean; needsRehash: boolean }> {
  if (!stored) {
    return { valid: false, needsRehash: false };
  }

  // bcrypt hashes start with $2a$, $2b$, or $2y$
  if (stored.startsWith("$2")) {
    const valid = await bcrypt.compare(password, stored);
    return { valid, needsRehash: false };
  }

  // Legacy plaintext — accept once, then rehash
  if (stored === password) {
    return { valid: true, needsRehash: true };
  }

  return { valid: false, needsRehash: false };
}
