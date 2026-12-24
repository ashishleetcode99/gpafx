import crypto from 'node:crypto';
import { db } from '../data/dbStore.js';
import { recordAuditLog } from '../middleware/auth.middleware.js';

const LIMITS = { name: 60, role: 80, quote: 600 };
const LABELS = { name: 'Student name', role: 'Exam or result', quote: 'Review' };

const refuse = (res, message, status = 400) => res.status(status).json({ success: false, message });

const audit = (req, action, id, details) => recordAuditLog({
  action,
  actorId: req.authUser.id,
  actorRole: req.authUser.role,
  targetId: id,
  details,
});

/** The three allowed fields, or { error } when one is missing or too long. */
function readFields(body) {
  const fields = {};
  for (const [key, max] of Object.entries(LIMITS)) {
    const value = typeof body?.[key] === 'string' ? body[key].trim() : '';
    if (!value) return { error: `${LABELS[key]} is required.` };
    if (value.length > max) return { error: `${LABELS[key]} can have at most ${max} characters.` };
    fields[key] = value;
  }
  return { fields };
}

/** Runs a handler and answers 503 when the database could not be read or written. */
const guarded = (message, handler) => async (req, res) => {
  try {
    return await handler(req, res);
  } catch (err) {
    console.error(`${message}:`, err.message);
    return refuse(res, message, 503);
  }
};

/** GET /api/testimonials (public) */
export const getTestimonials = guarded('Testimonials could not be loaded.', async (req, res) =>
  res.json({ success: true, data: await db.getTestimonials() }));

/** POST /api/testimonials { name, role, quote } (admin) */
export const createTestimonial = guarded('The testimonial was not saved. Please try again.', async (req, res) => {
  const { fields, error } = readFields(req.body);
  if (error) return refuse(res, error);
  const testimonial = { id: `tst_${crypto.randomUUID()}`, ...fields };
  await db.changeTestimonials((list) => [testimonial, ...list]);
  audit(req, 'TESTIMONIAL_CREATED', testimonial.id, testimonial.name);
  return res.status(201).json({ success: true, data: testimonial });
});

/** PUT /api/testimonials/:id { name, role, quote } (admin) */
export const updateTestimonial = guarded('The testimonial was not saved. Please try again.', async (req, res) => {
  const { fields, error } = readFields(req.body);
  if (error) return refuse(res, error);
  const testimonial = { id: req.params.id, ...fields };
  const found = await db.changeTestimonials((list) =>
    (list.some((t) => t.id === testimonial.id) ? list.map((t) => (t.id === testimonial.id ? testimonial : t)) : null));
  if (!found) return refuse(res, 'This testimonial no longer exists. Please refresh the page.', 404);
  audit(req, 'TESTIMONIAL_UPDATED', testimonial.id, testimonial.name);
  return res.json({ success: true, data: testimonial });
});

/** DELETE /api/testimonials/:id (admin) */
export const deleteTestimonial = guarded('The testimonial was not deleted. Please try again.', async (req, res) => {
  const { id } = req.params;
  let removed;
  const found = await db.changeTestimonials((list) => {
    removed = list.find((t) => t.id === id);
    return removed ? list.filter((t) => t !== removed) : null;
  });
  if (!found) return refuse(res, 'This testimonial no longer exists. Please refresh the page.', 404);
  audit(req, 'TESTIMONIAL_DELETED', id, removed.name);
  return res.json({ success: true, data: { id } });
});
