import { db } from '../data/dbStore.js';

export const submitContact = async (req, res) => {
  try {
    const field = (key, max) => String(req.body?.[key] ?? '').trim().slice(0, max);
    const name = field('name', 100);
    const email = field('email', 200);
    const phone = field('phone', 20);
    const message = field('message', 5000);
    if (!name || !email || !message) {
      return res.status(400).json({ success: false, message: "Name, email, and message are required" });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ success: false, message: "Please enter a valid email address" });
    }

    const recorded = await db.addContactMessage({ name, email, message, phone });
    return res.status(201).json({
      success: true,
      message: "Thank you for reaching out! Our admissions & mentor team will contact you shortly.",
      data: recorded
    });
  } catch (err) {
    console.error('Contact message was not saved:', err.message);
    return res.status(503).json({ success: false, message: "Your message could not be saved. Please try again in a moment." });
  }
};

export const getContactSubmissions = (req, res) => {
  return res.json({ success: true, data: db.getContactMessages() });
};
