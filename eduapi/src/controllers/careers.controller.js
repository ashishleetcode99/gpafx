import { db } from '../data/dbStore.js';

const MAX_RESUME_BYTES = 5 * 1024 * 1024;

const badRequest = (res, message) => res.status(400).json({ success: false, message });

const unavailable = (res, err, message) => {
  console.error(`${message}:`, err.message);
  return res.status(503).json({ success: false, message });
};

/**
 * POST /api/careers (public)
 * Accepts { name, mobile, department, designation, campus, resume } where resume is a base64 PDF data URL.
 */
export const submitApplication = async (req, res) => {
  const field = (key) => String(req.body?.[key] ?? '').trim().slice(0, 100);
  const name = field('name');
  const mobile = field('mobile');
  const department = field('department');
  const designation = field('designation');
  const campus = field('campus');

  if (!/^[A-Za-z\s]{2,}$/.test(name)) return badRequest(res, 'Name must contain only alphabets and spaces.');
  if (!/^\d{10}$/.test(mobile)) return badRequest(res, 'Mobile Number must be exactly 10 digits.');
  if (!department || !designation || !campus) {
    return badRequest(res, 'Department, designation and campus are required.');
  }

  // The browser's file type is not trusted, so check the PDF signature itself
  const resume = Buffer.from(String(req.body.resume ?? '').split(',').pop(), 'base64');
  if (resume.subarray(0, 5).toString('latin1') !== '%PDF-') return badRequest(res, 'Resume must be a PDF file.');
  if (resume.length > MAX_RESUME_BYTES) return badRequest(res, 'Resume must be under 5 MB.');

  try {
    await db.addJobApplication({ name, mobile, department, designation, campus, resume });
    return res.status(201).json({ success: true, message: 'Application received.' });
  } catch (err) {
    return unavailable(res, err, 'Your application could not be saved. Please try again in a moment.');
  }
};

/** GET /api/careers (admin) */
export const getApplications = async (req, res) => {
  try {
    return res.json({ success: true, data: await db.getJobApplications() });
  } catch (err) {
    return unavailable(res, err, 'Applications could not be loaded.');
  }
};

/** GET /api/careers/:id/resume (admin) */
export const downloadResume = async (req, res) => {
  try {
    const application = await db.getJobApplicationWithResume(req.params.id);
    if (!application) return res.status(404).json({ success: false, message: 'Application not found' });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="resume.pdf"');
    res.setHeader('Cache-Control', 'no-store');
    return res.send(application.resume);
  } catch (err) {
    return unavailable(res, err, 'The resume could not be loaded.');
  }
};
