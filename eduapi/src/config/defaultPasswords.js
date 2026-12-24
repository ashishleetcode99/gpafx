import crypto from 'crypto';

// These were once the built-in passwords for the seeded accounts and are public
// in the Git history. They still work for local development only.
const DEV_PASSWORDS = {
  admin: 'GpaAdmin@2026!',
  teacher: 'GpaFaculty@2026!',
  student: 'GpaStudent@2026!',
};

export const RETIRED_PASSWORDS = Object.values(DEV_PASSWORDS);

const isProduction = () => process.env.NODE_ENV === 'production';

export function isRetiredPassword(password) {
  return RETIRED_PASSWORDS.includes(String(password));
}

/** Password chosen by the site owner through the environment, or null. */
export function configuredPassword(role) {
  const value = process.env[`INITIAL_${String(role).toUpperCase()}_PASSWORD`];
  return value && !isRetiredPassword(value) ? value : null;
}

/** Password for an account that has none yet. Unguessable in production unless configured. */
export function initialPassword(role) {
  return configuredPassword(role)
    || (isProduction() ? crypto.randomBytes(32).toString('hex') : DEV_PASSWORDS[role] || DEV_PASSWORDS.student);
}

export function isBlockedLogin(password) {
  return isProduction() && isRetiredPassword(password);
}
