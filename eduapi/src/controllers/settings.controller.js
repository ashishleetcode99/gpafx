import { db } from '../data/dbStore.js';

export const getMarquee = (req, res) => {
  return res.json({ success: true, data: db.getMarquee() });
};

export const setMarquee = (req, res) => {
  const { items } = req.body;
  if (!Array.isArray(items)) {
    return res.status(400).json({ success: false, message: "Items array is required" });
  }
  const updated = db.setMarquee(items);
  return res.json({ success: true, message: "Marquee ticker updated", data: updated });
};

export const getCategories = (req, res) => {
  return res.json({ success: true, data: db.getCategories() });
};

export const setCategories = (req, res) => {
  const { categories } = req.body;
  if (!Array.isArray(categories)) {
    return res.status(400).json({ success: false, message: "Categories array is required" });
  }
  const updated = db.setCategories(categories);
  return res.json({ success: true, message: "Exam categories updated", data: updated });
};

export const getPaymentSettings = (req, res) => {
  try {
    const settings = db.getPaymentSettings();
    return res.json({ success: true, data: settings });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const updatePaymentSettings = (req, res) => {
  try {
    const { upiId, payeeName, qrImageUrl, instructions } = req.body;
    const patch = {};
    if (upiId !== undefined) patch.upiId = upiId;
    if (payeeName !== undefined) patch.payeeName = payeeName;
    if (qrImageUrl !== undefined) patch.qrImageUrl = qrImageUrl;
    if (instructions !== undefined) patch.instructions = instructions;

    const updated = db.updatePaymentSettings(patch);
    return res.json({
      success: true,
      message: "Payment settings updated successfully",
      data: updated
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const getExamSettings = (req, res) => {
  try {
    return res.json({ success: true, data: db.getExamSettings() });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const updateExamSettings = (req, res) => {
  try {
    const { teacherCanReleaseResults } = req.body || {};
    const patch = {};
    if (typeof teacherCanReleaseResults === 'boolean') {
      patch.teacherCanReleaseResults = teacherCanReleaseResults;
    }
    const updated = db.updateExamSettings(patch);
    return res.json({
      success: true,
      message: `Teacher result release permission ${updated.teacherCanReleaseResults ? 'enabled' : 'disabled'} by Admin`,
      data: updated,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
