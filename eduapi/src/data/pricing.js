import { db } from './dbStore.js';

// Course prices and discounts, always in paise. The browser only sends a code, never an amount.

export const normalizeCode = (code) => String(code || '').trim().toUpperCase();

/** Orders that hold a use of the coupon. A rejected payment gives its use back. */
export const couponUses = (code) =>
  (db.data.enrollments || []).filter((e) => e.couponCode === code && e.status !== 'REJECTED');

// The last day counts in full, in India time
const isExpired = (coupon) => Boolean(coupon.expiresOn) && Date.now() > Date.parse(`${coupon.expiresOn}T23:59:59.999+05:30`);

/** Price of a course for one student. Returns { listPrice, discount, amount, couponCode } or { error }. */
export function priceFor(course, code, userId) {
  const listPrice = course.price || 0;
  const wanted = normalizeCode(code);
  if (!wanted) return { listPrice, discount: 0, amount: listPrice, couponCode: '' };

  const coupon = db.getCouponByCode(wanted);
  if (!coupon || !coupon.active) return { error: 'This coupon code is not valid.' };
  if (isExpired(coupon)) return { error: 'This coupon has expired.' };
  if (coupon.courseIds?.length && !coupon.courseIds.includes(course.id)) {
    return { error: 'This coupon does not work for this course.' };
  }
  const uses = couponUses(coupon.code);
  if (uses.some((e) => e.userId === userId)) return { error: 'You have already used this coupon.' };
  if (coupon.maxUses && uses.length >= coupon.maxUses) return { error: 'This coupon has been fully used.' };

  // Discounts are whole rupees, so the student can pay the exact amount
  const raw = coupon.type === 'PERCENT' ? Math.floor((listPrice * coupon.value) / 10000) * 100 : coupon.value;
  const discount = Math.min(raw, listPrice);
  return { listPrice, discount, amount: listPrice - discount, couponCode: coupon.code };
}
