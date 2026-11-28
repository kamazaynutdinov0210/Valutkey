# Reminders and rotation scheduling

VaultKey reminders are derived from each entry's own rotation rule. There is no server-side scheduler and no reminder text stored outside your device.

## Rotation model

An entry stores `rotation = { every, unit, lastRotatedAt }`, where `unit` is `day`, `week`, or `month`. The due date is `lastRotatedAt` plus that interval, computed with local calendar-date arithmetic so daylight-saving changes cannot shift it. Month intervals clamp to the end of shorter months (for example, January 31 plus one month is February 28 or 29).

- **Soon:** due within 7 days. Due today counts as soon; the whole day remains.
- **Overdue:** the due date is before today.
- **Later:** further than 7 days away.

`src/reminders/schedule.ts` provides `rotationStatus`, `dueEntries`, `dueCount`, and `nextDueAtMs`. The shell uses `dueEntries` for the badge and reminder lists. A rotation is restarted only when the password changes or is rotated, not when the title or interval is edited.

## Snoozing and disabling

- **Snooze 7d** sets `snoozedUntil = Date.now() + 7 * 86_400_000`. Until that timestamp, the entry is reported as `later`; the original due date is kept.
- A password change or rotation clears `snoozedUntil` and sets a new `lastPasswordChangeAt`.
- `reminderEnabled: false` turns reminders off for that entry. The default (field absent or `true`) keeps them on.
- Deleted (`deletedAt`) and archived (`archivedAt`) entries are excluded from due lists, the badge, health, and dashboard totals.

## Notifications

In-app reminders work regardless of notification permission. Browser notifications are opt-in and shown at most once per day with a generic message that never names an entry. If "closed-app reminders" is enabled and the browser supports periodic background sync, `src/pwa/background.ts` keeps only the next due date in the device-local `meta` store; the service worker compares it with today and shows the same generic notice. That date is never included in a backup or sync file and is cleared when the option is turned off.

## Time and privacy

Calendar arithmetic uses local year/month/day values. Epoch-millisecond timestamps are used for `lastRotatedAt`, `snoozedUntil`, and the closed-app hint. Dates are formatted in the browser's local time zone. Nothing about reminders is sent to a server.

## Limitations

- Browsers do not guarantee background execution; in-app reminders are the reliable fallback.
- Clock changes on the device can change how soon a reminder appears.
- No server-side scheduling, cloud notification, or automatic password change is performed.
