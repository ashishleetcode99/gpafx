import { createHash } from 'node:crypto';

// The browser shrinks photos first, so a normal one is far below this
const MAX_LENGTH = 700000;
const DATA_IMAGE = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/;

/** Splits a stored photo into its type and bytes, or returns null for a link or anything else. */
export function readDataImage(value) {
  const match = DATA_IMAGE.exec(value || '');
  return match && { type: match[1], bytes: Buffer.from(match[2], 'base64') };
}

/** Checks a photo sent by a user: an uploaded image, an https link, or '' to remove it. Returns { image } or { error }. */
export function cleanImage(input) {
  const image = String(input ?? '').trim();
  if (image.length > MAX_LENGTH) return { error: 'This photo is too big. Choose a smaller one.' };
  if (image && !DATA_IMAGE.test(image) && !/^https:\/\/[^\s"'<>]+$/.test(image)) return { error: 'Choose a JPG, PNG or WebP photo.' };
  return { image };
}

/** Changes whenever the photo does, so browsers can keep a photo without showing an old one. */
export const imageVersion = (image) => createHash('sha1').update(image).digest('hex').slice(0, 12);
