/*
 * Telegram message for each review sent from a form page (/nsmb/review, /lifeartist/review), Alex 2026-12-05.
 * Same bot as the shop alerts (api/_lib/shop/notify.js, TELEGRAM_BOT_TOKEN). Chats: TELEGRAM_REVIEW_CHAT_IDS when set
 * (e.g. a channel for reviews only), else TELEGRAM_CHAT_IDS. [TEST] outside production. Only her name, the program,
 * her two ticks and a link to her page in the admin: never her email or her answers (they stay in the admin).
 * A failed message never fails the review: errors are logged and swallowed.
 */
const telegram = require('../shop/notify.js');
const config = require('../shop/config.js');

// `saved` = what reviews.save returned; `form` = the form (forms.js); `input` = { name, fullName, video }.
function reviewText(form, saved, input, base) {
  const again = saved && saved.texts && saved.texts.new_version > 0 && !saved.texts.added;
  const lines = [
    `📝 ${again ? 'Updated review' : 'New review'}: ${form.title_ko}${saved && saved.cohort ? ` (cohort ${saved.cohort})` : ''}`,
    String(input.name || '').trim(),
  ];
  if (input.video) lines.push('🎥 Open to a video interview');
  if (input.fullName) lines.push('🪪 Full name may be shown');
  if (base && saved && saved.student_id) lines.push(`${base}/admin/students/student?id=${saved.student_id}`);
  return lines.filter(Boolean).join('\n');
}

async function reviewSubmitted(form, saved, input, { env = process.env, fetchImpl } = {}) {
  try {
    let base = null;
    try { base = config.publicBase(env); } catch { /* local without SHOP_PUBLIC_URL: no link */ }
    const chatIds = String(env.TELEGRAM_REVIEW_CHAT_IDS || '').trim() || env.TELEGRAM_CHAT_IDS;
    return await telegram.send(reviewText(form, saved, input, base), { env, chatIds, ...(fetchImpl ? { fetchImpl } : {}) });
  } catch (err) {
    console.error('review: Telegram message failed:', err.message);
    return 0;
  }
}

module.exports = { reviewText, reviewSubmitted };
