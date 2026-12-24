import crypto from 'node:crypto';
import { db } from '../data/dbStore.js';
import { isLive } from '../data/courseAccess.js';
import { couponUses, normalizeCode, priceFor } from '../data/pricing.js';
import { recordAuditLog } from '../middleware/auth.middleware.js';

const audit = (req, action, coupon) => recordAuditLog({
  action,
  actorId: req.authUser.id,
  actorRole: req.authUser.role,
  targetId: coupon.id,
  details: coupon.code,
});

const refuse = (res, message, status = 400) => res.status(status).json({ success: false, message });

const withUses = (coupon) => ({ ...coupon, uses: couponUses(coupon.code).length });

/** POST /api/coupons/check { courseId, code }: the price this student would pay. */
export const checkCoupon = (req, res) => {
  const course = db.getCourseByIdOrSlug(req.body?.courseId);
  if (!isLive(course)) return refuse(res, 'Course not found', 404);
  if (!normalizeCode(req.body?.code)) return refuse(res, 'Enter a coupon code.');
  const price = priceFor(course, req.body.code, req.authUser.id);
  if (price.error) return refuse(res, price.error);
  return res.json({ success: true, data: price });
};

export const getCoupons = (req, res) => res.json({ success: true, data: db.getCoupons().map(withUses) });

/** POST /api/coupons. `value` is a percentage, or paise for a fixed discount. */
export const createCoupon = (req, res) => {
  const { type, courseIds = [], expiresOn, maxUses } = req.body || {};
  const code = normalizeCode(req.body?.code);
  const value = Number(req.body?.value);

  if (!/^[A-Z0-9]{3,20}$/.test(code)) return refuse(res, 'The code needs 3 to 20 letters or numbers, without spaces.');
  if (db.getCouponByCode(code)) return refuse(res, 'This code already exists.', 409);
  if (!['PERCENT', 'FLAT'].includes(type)) return refuse(res, 'Choose percent or rupees.');
  if (type === 'PERCENT' && !(Number.isInteger(value) && value >= 1 && value <= 100)) return refuse(res, 'Enter a percentage from 1 to 100.');
  if (type === 'FLAT' && !(Number.isInteger(value) && value >= 100 && value % 100 === 0)) return refuse(res, 'Enter the discount in whole rupees.');
  if (!Array.isArray(courseIds) || courseIds.some((id) => !db.getCourseByIdOrSlug(id))) return refuse(res, 'Choose courses from the list.');
  if (expiresOn && (!/^\d{4}-\d{2}-\d{2}$/.test(expiresOn) || Number.isNaN(Date.parse(expiresOn)))) return refuse(res, 'Choose a valid last date.');
  if (maxUses && !(Number.isInteger(Number(maxUses)) && Number(maxUses) > 0)) return refuse(res, 'Enter how many times the coupon can be used.');

  const coupon = db.addCoupon({
    id: `cpn_${crypto.randomUUID()}`,
    code,
    type,
    value,
    courseIds: courseIds.map((id) => db.getCourseByIdOrSlug(id).id),
    expiresOn: expiresOn || null,
    maxUses: maxUses ? Number(maxUses) : null,
    active: true,
    createdAt: new Date().toISOString(),
  });
  audit(req, 'COUPON_CREATED', coupon);
  return res.status(201).json({ success: true, message: 'Coupon created', data: withUses(coupon) });
};

/** PATCH /api/coupons/:id { active } */
export const setCouponActive = (req, res) => {
  if (typeof req.body?.active !== 'boolean') return refuse(res, 'Send active as true or false.');
  const coupon = db.updateCoupon(req.params.id, { active: req.body.active });
  if (!coupon) return refuse(res, 'Coupon not found', 404);
  audit(req, coupon.active ? 'COUPON_ENABLED' : 'COUPON_DISABLED', coupon);
  return res.json({ success: true, data: withUses(coupon) });
};
