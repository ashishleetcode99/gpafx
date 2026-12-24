import nodemailer from 'nodemailer';

const BREVO_URL = 'https://api.brevo.com/v3/smtp/email';

const setting = (name) => (process.env[name] || '').trim();
const hasSmtp = () => Boolean(setting('BREVO_SMTP_LOGIN') && setting('BREVO_SMTP_KEY'));

/** The settings still missing before email can be sent. */
function missingSettings() {
  const missing = [];
  if (!setting('BREVO_API_KEY') && !hasSmtp()) missing.push('BREVO_API_KEY (or BREVO_SMTP_LOGIN and BREVO_SMTP_KEY)');
  if (!setting('BREVO_SENDER_EMAIL')) missing.push('BREVO_SENDER_EMAIL');
  return missing;
}

export const isMailConfigured = () => missingSettings().length === 0;

const sender = () => ({ email: setting('BREVO_SENDER_EMAIL'), name: setting('BREVO_SENDER_NAME') || 'Gyan Prapti Academy' });

/** Sends one email through Brevo, by API key when there is one, else by SMTP. Throws when Brevo refuses it. */
const sendEmail = (message) => (setting('BREVO_API_KEY') ? sendByApi(message) : sendBySmtp(message));

// Render's free plan blocks SMTP port 587, so the live site needs the API key
async function sendBySmtp({ to, subject, html }) {
  const { email, name } = sender();
  const transport = nodemailer.createTransport({
    host: 'smtp-relay.brevo.com',
    port: 587,
    requireTLS: true,
    auth: { user: setting('BREVO_SMTP_LOGIN'), pass: setting('BREVO_SMTP_KEY') },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 10000,
  });
  await transport.sendMail({ from: { address: email, name }, to, subject, html });
}

async function sendByApi({ to, subject, html }) {
  const res = await fetch(BREVO_URL, {
    method: 'POST',
    headers: {
      'api-key': setting('BREVO_API_KEY'),
      'content-type': 'application/json',
      accept: 'application/json',
    },
    body: JSON.stringify({
      sender: sender(),
      to: [{ email: to }],
      subject,
      htmlContent: html,
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) {
    const reply = await res.text();
    throw new Error(`Brevo refused the email (${res.status}): ${reply.slice(0, 300)}`);
  }
}

const COPY = {
  signup: { subject: 'Verify your email', line: 'Use this code to verify your email and create your student account.' },
  login: { subject: 'Your sign-in code', line: 'Use this code to sign in to your account.' },
  reset: { subject: 'Reset your password', line: 'Use this code to set a new password.' },
};

/**
 * Emails a one-time code. Without Brevo details, a development server prints
 * the code in its own window instead; a production server refuses.
 */
export async function sendCode({ to, code, purpose, minutes }) {
  if (!isMailConfigured()) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(`Missing settings: ${missingSettings().join(', ')}`);
    }
    console.log(`✉️ Email is off, missing in eduapi/.env: ${missingSettings().join(', ')}. ${purpose} code for ${to}: ${code}`);
    return;
  }
  const { subject, line } = COPY[purpose];
  await sendEmail({
    to,
    subject: `${subject} - Gyan Prapti Academy`,
    html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;color:#07162c">
<h2 style="margin:0 0 12px"><span style="color:#072167">Gyan</span> <span style="color:#991b1b">Prapti Academy</span></h2>
<p>${line}</p>
<p style="font-size:32px;font-weight:bold;letter-spacing:8px;margin:24px 0">${code}</p>
<p>The code works for ${minutes} minutes. Do not share it with anyone.</p>
<p style="color:#64748b;font-size:13px">If you did not ask for this code, you can ignore this email.</p>
</div>`,
  });
}
