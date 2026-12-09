import moment from 'moment-timezone'

// Timely reminders: learn when a person usually logs a goal type and remind
// shortly before those times, instead of at fixed intervals from the goal start.

export const TZ = 'Europe/Stockholm'
// the history window and how much of it is needed before a pattern is trusted
export const HISTORY_DAYS = 14
export const MIN_ENTRIES = 5
export const MIN_DAYS = 3
// an hour counts as a habit if entries were made in it on at least this many days
export const MIN_DAYS_PER_SLOT = 2
// reminders only inside this window, local time
export const DAY_START_MINUTE = 8 * 60
export const DAY_END_MINUTE = 22 * 60
// remind this long before the usual time
export const LEAD_MINUTES = 10
// slots must be at least this far apart, and a new entry silences slots this close after it
export const MIN_GAP_MINUTES = 60
// a reminder that is still this recent counts as current (cron sends at most two per due time)
export const GRACE_MINUTES = 60

type Entry = { t: Date | string }

// Journal times are stored as the phone's wall clock read as UTC (see "Kända
// problem" in BACKLOG.md), so the stored clock time is the local one. If the app
// starts sending real instants, only this function has to change.
export const entryWallClock = (t: Date | string) =>
  moment.tz(moment.utc(t).format('YYYY-MM-DDTHH:mm:ss'), TZ)

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2
    ? sorted[mid]
    : Math.round((sorted[mid - 1] + sorted[mid]) / 2)
}

/**
 * Usual logging times (minutes after local midnight, sorted) from earlier days.
 * Returns an empty list while there is too little data to see a pattern.
 */
export const typicalSlots = (
  entries: Entry[],
  maxSlots: number,
  today = moment.tz(TZ).startOf('day')
): number[] => {
  const earlier = entries
    .map((e) => entryWallClock(e.t))
    .filter((m) => m.isBefore(today) && m.isSameOrAfter(today.clone().subtract(HISTORY_DAYS, 'days')))

  const days = new Set(earlier.map((m) => m.format('YYYY-MM-DD')))
  if (earlier.length < MIN_ENTRIES || days.size < MIN_DAYS) return []

  // group by clock hour, count distinct days so one busy day is not a habit
  const byHour = new Map<number, { days: Set<string>; minutes: number[] }>()
  for (const m of earlier) {
    const minute = m.hour() * 60 + m.minute()
    if (minute < DAY_START_MINUTE || minute >= DAY_END_MINUTE) continue
    const slot = byHour.get(m.hour()) ?? { days: new Set<string>(), minutes: [] }
    slot.days.add(m.format('YYYY-MM-DD'))
    slot.minutes.push(minute)
    byHour.set(m.hour(), slot)
  }

  const candidates = [...byHour.entries()]
    .filter(([, s]) => s.days.size >= MIN_DAYS_PER_SLOT)
    .map(([hour, s]) => ({
      hour,
      weight: s.days.size,
      // round to 5 minutes so the reminder time looks intentional
      minute: Math.round(median(s.minutes) / 5) * 5,
    }))
    .sort((a, b) => b.weight - a.weight || a.hour - b.hour)

  const chosen: number[] = []
  for (const c of candidates) {
    if (chosen.length >= maxSlots) break
    if (chosen.every((m) => Math.abs(m - c.minute) >= MIN_GAP_MINUTES)) {
      chosen.push(c.minute)
    }
  }
  return chosen.sort((a, b) => a - b)
}

/**
 * The next reminder today, or null when the day's usual times are used up
 * (or there is no pattern yet, which is the caller's cue to use its fixed schedule).
 */
export const nextHabitReminder = ({
  slots,
  todayEntries,
  now = new Date(),
}: {
  slots: number[]
  todayEntries: Entry[]
  now?: Date
}): Date | null => {
  const day = moment.tz(now, TZ).startOf('day')
  const last = todayEntries.length
    ? entryWallClock(todayEntries[todayEntries.length - 1].t)
    : null

  for (const slot of slots) {
    const slotTime = day.clone().add(slot, 'minutes')
    const reminder = slotTime.clone().subtract(LEAD_MINUTES, 'minutes')
    if (last && slotTime.isBefore(last.clone().add(MIN_GAP_MINUTES, 'minutes'))) {
      continue
    }
    if (reminder.isBefore(moment(now).subtract(GRACE_MINUTES, 'minutes'))) {
      continue
    }
    return reminder.toDate()
  }
  return null
}
