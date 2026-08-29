import { readState } from './database.js';

// Telegram transfer reminders and a morning digest.
//
// Configuration (all optional — without a bot token + chat id the notifier
// is disabled):
//   TTM_TELEGRAM_BOT_TOKEN  bot token from @BotFather
//   TTM_TELEGRAM_CHAT_ID    chat/group id the messages go to
//   TTM_REMINDER_LEAD_HOURS hours before a due transfer to remind (default 3)
//   TTM_DIGEST_HOUR         local hour (0-23) for the morning digest (default 8)
//
// Sent notifications are recorded in the notifications_sent table so a
// container restart never re-sends a reminder.

function localDateParts(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false,
  }).formatToParts(date).reduce((acc, part) => ({ ...acc, [part.type]: part.value }), {});
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    hour: Number(parts.hour) % 24,
  };
}

function formatTime(date, timeZone) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone, hour: 'numeric', minute: '2-digit',
  }).format(date);
}

function formatDay(date, timeZone) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone, weekday: 'short', month: 'short', day: 'numeric',
  }).format(date);
}

function formatRelative(ms) {
  const totalMinutes = Math.round(Math.abs(ms) / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
}

function escapeHtml(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function createNotifier(db, options = {}) {
  const {
    botToken,
    chatId,
    leadHours = 3,
    digestHour = 8,
    timeZone,                 // defaults to the server's zone
    fetchImpl = fetch,
    now = () => new Date(),
    log = console,
  } = options;

  const enabled = Boolean(botToken && chatId);
  const markSent = db.prepare('INSERT OR IGNORE INTO notifications_sent(key, sent_at) VALUES (?, ?)');

  // Returns true only the first time a key is claimed.
  function claim(key) {
    return markSent.run(key, new Date().toISOString()).changes === 1;
  }

  async function send(text) {
    const response = await fetchImpl(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML' }),
    });
    if (!response.ok) {
      const body = await response.text().catch(() => '');
      throw new Error(`Telegram sendMessage failed (${response.status}): ${body.slice(0, 200)}`);
    }
  }

  function transferLabel(session, index) {
    const isFinal = index === session.transfers.length - 1;
    return isFinal
      ? `final transfer (quarantine finishes)`
      : `transfer ${index + 1} of ${session.transfers.length}`;
  }

  function collectMessages(currentTime) {
    const state = readState(db);
    const messages = [];
    const nowMs = currentTime.getTime();
    const leadMs = leadHours * 3_600_000;

    for (const session of state.sessions) {
      if (session.status !== 'active') continue;
      const index = session.transfers.findIndex((transfer) => transfer.status !== 'completed');
      if (index === -1) continue;
      const transfer = session.transfers[index];
      const scheduledMs = new Date(transfer.scheduledDate).getTime();
      const name = escapeHtml(session.name);
      const label = transferLabel(session, index);

      if (nowMs > scheduledMs) {
        if (claim(`overdue:${transfer.id}`)) {
          messages.push(
            `🚨 <b>${name}</b>: ${label} is OVERDUE by ${formatRelative(nowMs - scheduledMs)} ` +
            `(was due ${formatTime(new Date(scheduledMs), timeZone)}, ${formatDay(new Date(scheduledMs), timeZone)}).`
          );
        }
      } else if (scheduledMs - nowMs <= leadMs) {
        if (claim(`due:${transfer.id}`)) {
          messages.push(
            `⏰ <b>${name}</b>: ${label} due at ${formatTime(new Date(scheduledMs), timeZone)} ` +
            `(in ${formatRelative(scheduledMs - nowMs)}).` +
            (transfer.hydrogenPeroxideBath ? ' 💧 H2O2 bath required.' : '')
          );
        }
      }
    }

    // Morning digest
    const local = localDateParts(currentTime, timeZone);
    if (local.hour >= digestHour && claim(`digest:${local.date}`)) {
      const dueToday = [];
      let overdueCount = 0;
      for (const session of state.sessions) {
        if (session.status !== 'active') continue;
        const index = session.transfers.findIndex((transfer) => transfer.status !== 'completed');
        if (index === -1) continue;
        const transfer = session.transfers[index];
        const scheduled = new Date(transfer.scheduledDate);
        if (scheduled.getTime() < nowMs) {
          overdueCount += 1;
          dueToday.push(`• 🚨 <b>${escapeHtml(session.name)}</b> — ${transferLabel(session, index)} OVERDUE`);
        } else if (localDateParts(scheduled, timeZone).date === local.date) {
          dueToday.push(
            `• <b>${escapeHtml(session.name)}</b> — ${transferLabel(session, index)} at ${formatTime(scheduled, timeZone)}` +
            (transfer.hydrogenPeroxideBath ? ' 💧' : '')
          );
        }
      }

      const holdingQty = state.fish
        .filter((fish) => fish.status === 'alive' && fish.holdingSince &&
          !state.sessions.some((session) => session.status === 'active' && session.fishIds.includes(fish.id)))
        .reduce((sum, fish) => sum + fish.quantity, 0);
      const activeSessions = state.sessions.filter((session) => session.status === 'active').length;

      const lines = [`🐟 <b>TTM morning digest</b> — ${formatDay(currentTime, timeZone)}`];
      lines.push(dueToday.length > 0 ? dueToday.join('\n') : 'No transfers due today.');
      const footer = [];
      footer.push(`${activeSessions} active session${activeSessions === 1 ? '' : 's'}`);
      if (holdingQty > 0) footer.push(`${holdingQty} fish in the holding tank`);
      if (overdueCount > 0) footer.push(`${overdueCount} transfer${overdueCount === 1 ? '' : 's'} overdue`);
      lines.push(footer.join(' · '));
      messages.push(lines.join('\n\n'));
    }

    return messages;
  }

  async function checkNow(currentTime = now()) {
    if (!enabled) return 0;
    const messages = collectMessages(currentTime);
    for (const message of messages) {
      try {
        await send(message);
      } catch (error) {
        log.error('Telegram notification failed:', error.message);
      }
    }
    return messages.length;
  }

  function start(intervalMs = 60_000) {
    if (!enabled) {
      log.log('Telegram notifications disabled (set TTM_TELEGRAM_BOT_TOKEN and TTM_TELEGRAM_CHAT_ID to enable)');
      return () => {};
    }
    log.log('Telegram notifications enabled');
    void checkNow();
    const timer = setInterval(() => void checkNow(), intervalMs);
    timer.unref?.();
    return () => clearInterval(timer);
  }

  return { enabled, checkNow, start };
}
