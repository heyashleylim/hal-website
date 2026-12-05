/*
 * Telegram alerts for the shop (payments, and anything that needs a person), Alex 2026-12-03 (Slack before).
 * A Telegram bot (TELEGRAM_BOT_TOKEN, from @BotFather) posts each message to every chat in TELEGRAM_CHAT_IDS
 * (comma-separated: a person's chat id, or a group's, which starts with -). Vercel env vars; which alerts go out is
 * set in Shop → Settings. An alert never makes a payment fail: errors are logged and swallowed. Outside production,
 * messages start with [TEST] so a trial payment on a preview is never mistaken for a sale. Plain text (no
 * Markdown), so names and product titles never need escaping.
 */
const pricing = require('./pricing.js');
const config = require('./config.js');

// The bot token, if it looks like one ('123456:ABC…'), else null.
function botToken(env = process.env) {
  const t = String(env.TELEGRAM_BOT_TOKEN || '').trim();
  return /^\d{5,}:[A-Za-z0-9_-]{30,}$/.test(t) ? t : null;
}

// The chats to post to: numeric ids (groups are negative) or @channel names; anything else is ignored.
// `list` = another env var's value (e.g. TELEGRAM_REVIEW_CHAT_IDS for the review alerts); default TELEGRAM_CHAT_IDS.
function chats(env = process.env, list = env.TELEGRAM_CHAT_IDS) {
  return String(list || '').split(',').map((c) => c.trim()).filter((c) => /^-?\d{3,}$|^@[A-Za-z0-9_]{5,}$/.test(c));
}

const configured = (env = process.env) => Boolean(botToken(env) && chats(env).length);

// `chatIds`: post to these chats instead of TELEGRAM_CHAT_IDS (a comma-separated string, like the env var).
async function send(text, { fetchImpl = fetch, env = process.env, chatIds } = {}) {
  const token = botToken(env);
  if (!token) return 0;
  const message = (config.isProduction(env) ? '' : '[TEST] ') + text;
  const results = await Promise.allSettled(chats(env, chatIds == null ? env.TELEGRAM_CHAT_IDS : chatIds).map(async (chat) => {
    const res = await fetchImpl(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chat, text: message.slice(0, 4000), disable_web_page_preview: true }),
      signal: AbortSignal.timeout(4000),
    });
    // Never log the address: it holds the bot token.
    if (res && res.ok === false) throw new Error(`Telegram answered HTTP ${res.status} for chat ${chat}`);
  }));
  for (const r of results) if (r.status === 'rejected') console.error('Telegram alert failed', r.reason && r.reason.message);
  return results.length;
}

// The message sent for a payment received (same spirit as the WooCommerce one). Add-ons are listed after the product.
// `amount`: what was paid (default: what the order charges at checkout); `suffix`: e.g. " — instalment 2 of 3".
function paidText(order, method, items = [], { amount = null, suffix = '' } = {}) {
  const name = (order.billing || {}).name || '';
  const extras = (items || []).filter((i) => i.kind === 'addon').map((i) => ` + ${i.name}`).join('');
  const plan = !suffix && order.plan === 'instalment' && order.plan_terms ? ` — instalment 1 of ${order.plan_terms.count + 1}` : '';
  return `You've got MONEY!\nYAY!! Paid ${pricing.formatMoney(amount == null ? order.due_today : amount, order.currency)} 🎉${method ? ` (${method})` : ''}\n${name} - ${order.product_name}${order.price_option && order.price_option.label ? ` · ${order.price_option.label}` : ''}${extras} [${order.number}]${suffix || plan}`;
}

async function paid(order, method, settings, opts, items = [], extra = {}) {
  if (settings && settings.notifications && settings.notifications.paid === false) return 0;
  return send(paidText(order, method, items, extra), opts);
}

// Something a person must look at: a notice we refused, a second payment for one order, a refund made at the provider…
async function attention(title, lines, opts) {
  return send(`⚠️ Shop: ${title}\n${[].concat(lines).filter(Boolean).join('\n')}`, opts);
}

module.exports = { botToken, chats, configured, send, paidText, paid, attention };
