import crypto from 'crypto';

export const CODE_MINUTES = 10;
export const RESEND_SECONDS = 60;
const MAX_WRONG_TRIES = 5;
const MAX_SENDS_PER_HOUR = 5;
const HOUR = 60 * 60 * 1000;

// Kept in memory: after a server restart people simply ask for a new code.
const codes = new Map(); // key -> { hash, expiresAt, wrongTries, payload }
const sends = new Map(); // "purpose:email" -> times of recent sends

const hashCode = (code) => crypto.createHash('sha256').update(code).digest();

function removeOld() {
  const now = Date.now();
  for (const [key, entry] of codes) if (entry.expiresAt <= now) codes.delete(key);
  for (const [key, times] of sends) if (times.at(-1) <= now - HOUR) sends.delete(key);
}

/** Counts a send for this email. Returns the seconds to wait when it is too soon, else 0. */
export function reserveSend(purpose, email) {
  removeOld();
  const now = Date.now();
  const key = `${purpose}:${email}`;
  const recent = (sends.get(key) || []).filter((t) => t > now - HOUR);
  const waitMs = Math.max(
    recent.length ? recent.at(-1) + RESEND_SECONDS * 1000 - now : 0,
    recent.length >= MAX_SENDS_PER_HOUR ? recent[0] + HOUR - now : 0,
  );
  if (waitMs > 0) return Math.ceil(waitMs / 1000);
  sends.set(key, [...recent, now]);
  return 0;
}

/** Undoes reserveSend when the email could not be sent, so the person can retry at once. */
export function releaseSend(purpose, email) {
  sends.get(`${purpose}:${email}`)?.pop();
  if (!sends.get(`${purpose}:${email}`)?.length) sends.delete(`${purpose}:${email}`);
}

export function createCode(key, payload = null) {
  const code = String(crypto.randomInt(100000, 1000000));
  codes.set(key, { hash: hashCode(code), expiresAt: Date.now() + CODE_MINUTES * 60 * 1000, wrongTries: 0, payload });
  return code;
}

export const dropCode = (key) => codes.delete(key);

/** Uses up a correct code and returns { payload }. Returns null for a wrong or expired one. */
export function useCode(key, code) {
  const entry = codes.get(key);
  if (!entry || entry.expiresAt <= Date.now()) return null;
  if (!crypto.timingSafeEqual(entry.hash, hashCode(String(code).trim()))) {
    entry.wrongTries += 1;
    if (entry.wrongTries >= MAX_WRONG_TRIES) codes.delete(key);
    return null;
  }
  codes.delete(key);
  return { payload: entry.payload };
}
