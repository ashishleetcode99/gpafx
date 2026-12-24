// Import this before anything else in a test. It keeps the test away from the
// real MongoDB, data.json and Brevo, and collects the emails instead.
import fs from 'node:fs';
import nodemailer from 'nodemailer';

process.env.MONGODB_URI = 'mongodb://127.0.0.1:1/test?serverSelectionTimeoutMS=200';
process.env.BREVO_API_KEY = 'test-key';
process.env.BREVO_SENDER_EMAIL = 'sender@example.com';
fs.writeFileSync = () => {};

const realFetch = globalThis.fetch;
export const brevo = {
  emails: [],
  smtp: [],
  failing: false,
  sentTo: (email) => brevo.emails.filter((m) => m.to[0].email === email),
  lastCode: (email) => brevo.sentTo(email).at(-1)?.htmlContent.match(/>(\d{6})</)[1],
};

// Set to '' rather than deleted, so a real eduapi/.env cannot fill them in
process.env.BREVO_SMTP_LOGIN = '';
process.env.BREVO_SMTP_KEY = '';
nodemailer.createTransport = (options) => ({
  sendMail: async (mail) => { brevo.smtp.push({ options, mail }); },
});

globalThis.fetch = async (url, options) => {
  if (!String(url).startsWith('https://api.brevo.com/')) return realFetch(url, options);
  if (brevo.failing) return new Response('{"code":"unauthorized"}', { status: 401 });
  brevo.emails.push({ ...JSON.parse(options.body), apiKey: options.headers['api-key'] });
  return new Response('{"messageId":"1"}', { status: 201 });
};
