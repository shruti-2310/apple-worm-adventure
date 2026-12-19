const { GAME_NAME } = require('../config/env');
const { track } = require('./analytics');

// Email templates. The game name always comes from GAME_NAME (backend .env), never from a literal.
// The transport is a mock: it logs the message and records an "email_sent" analytics event. A real
// provider (SMTP / SES / Resend) only has to replace send() below; templates and callers stay as they are.
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const shell = (title, body) => `<!doctype html><html><body style="font-family:Arial,sans-serif;background:#f3f8ec;padding:24px">
<div style="max-width:480px;margin:auto;background:#fff;border-radius:16px;padding:24px;border:2px solid #cfe3b8">
<h1 style="margin:0 0 4px;color:#2f7d32;font-size:20px">${esc(GAME_NAME)}</h1>
<h2 style="margin:0 0 12px;font-size:18px">${esc(title)}</h2>${body}
<p style="color:#7a8a6a;font-size:12px;margin-top:20px">You get this because you have an account on ${esc(GAME_NAME)}.</p></div></body></html>`;

const templates = {
  welcome: ({ name, coins }) => ({
    subject: `Welcome to ${GAME_NAME}, ${name}!`,
    text: `Hi ${name},\n\nWelcome to ${GAME_NAME}! Guide your worm, eat the apples and reach the portal.${coins ? ` We put ${coins} coins in your wallet to get you started.` : ''}\n\nHave fun!`,
    html: shell(`Welcome, ${name}!`, `<p>Guide your worm, eat the apples and reach the portal.</p>${coins ? `<p><strong>${esc(coins)} coins</strong> are waiting in your wallet.</p>` : ''}`),
  }),
};

function render(name, data) {
  if (!templates[name]) throw new Error(`Unknown email template: ${name}`);
  return templates[name](data);
}

/** Mock transport: never throws (an email problem must not break signup). */
async function send({ to, template, data, userId = null }) {
  try {
    const mail = render(template, data);
    if (process.env.NODE_ENV !== 'test') console.log(`[email:mock] to=${to} subject="${mail.subject}"`);
    await track(userId, 'email_sent', { template, to });
    return { sent: true, subject: mail.subject };
  } catch (e) {
    console.error('email failed', e.message);
    return { sent: false };
  }
}

module.exports = { render, send, templates: Object.keys(templates) };
