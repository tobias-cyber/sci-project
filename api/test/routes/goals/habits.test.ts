import moment from 'moment-timezone'
import {
  entryWallClock,
  nextHabitReminder,
  typicalSlots,
} from '../../../lib/routes/goals/habits'

// entries are stored as local wall clock read as UTC
const entry = (day: string, time: string) => ({ t: new Date(`${day}T${time}:00Z`) })
const today = moment.tz('2026-12-09', 'Europe/Stockholm').startOf('day')
const local = (time: string) =>
  moment.tz(`2026-12-09T${time}:00`, 'Europe/Stockholm').toDate()

// logs 09:00 and 15:00 on five earlier days
const regular = ['02', '03', '04', '05', '08'].flatMap((d) => [
  entry(`2026-12-${d}`, '09:05'),
  entry(`2026-12-${d}`, '15:00'),
])

describe('typicalSlots', () => {
  it('finds the usual times', () => {
    expect(typicalSlots(regular, 3, today)).toEqual([9 * 60 + 5, 15 * 60])
  })

  it('keeps only as many slots as the goal asks for', () => {
    expect(typicalSlots(regular, 1, today)).toHaveLength(1)
  })

  it('needs enough entries and days', () => {
    expect(typicalSlots(regular.slice(0, 4), 3, today)).toEqual([])
    const oneDay = Array.from({ length: 8 }, () => entry('2026-12-08', '10:00'))
    expect(typicalSlots(oneDay, 3, today)).toEqual([])
  })

  it('ignores today and entries outside the window', () => {
    const noise = [entry('2026-12-09', '13:00'), entry('2026-10-01', '13:00')]
    expect(typicalSlots([...regular, ...noise, ...noise, ...noise], 3, today)).toEqual([
      9 * 60 + 5,
      15 * 60,
    ])
  })

  it('does not set slots closer than an hour', () => {
    const close = ['02', '03', '04', '05'].flatMap((d) => [
      entry(`2026-12-${d}`, '10:10'),
      entry(`2026-12-${d}`, '10:50'),
      entry(`2026-12-${d}`, '10:40'),
    ])
    expect(typicalSlots(close, 3, today)).toHaveLength(1)
  })

  it('skips hours outside 08-22', () => {
    const night = ['02', '03', '04', '05', '06'].map((d) => entry(`2026-12-${d}`, '23:30'))
    expect(typicalSlots(night, 3, today)).toEqual([])
  })
})

describe('nextHabitReminder', () => {
  const slots = [9 * 60 + 5, 15 * 60]

  it('reminds ten minutes before the next usual time', () => {
    const now = new Date(local('08:00'))
    expect(nextHabitReminder({ slots, todayEntries: [], now })).toEqual(local('08:55'))
  })

  it('skips a slot that is not current any more', () => {
    const now = new Date(local('11:00'))
    expect(nextHabitReminder({ slots, todayEntries: [], now })).toEqual(local('14:50'))
  })

  it('keeps a slot that is just past due', () => {
    const now = new Date(local('09:20'))
    expect(nextHabitReminder({ slots, todayEntries: [], now })).toEqual(local('08:55'))
  })

  it('skips a slot right after the person has logged', () => {
    const now = new Date(local('08:40'))
    const todayEntries = [entry('2026-12-09', '08:30')]
    expect(nextHabitReminder({ slots, todayEntries, now })).toEqual(local('14:50'))
  })

  it('returns null when the day is used up', () => {
    const now = new Date(local('18:00'))
    expect(nextHabitReminder({ slots, todayEntries: [], now })).toBeNull()
  })
})

describe('entryWallClock', () => {
  it('reads the stored clock time as local time', () => {
    expect(entryWallClock(new Date('2026-12-09T09:05:00Z')).format('HH:mm')).toBe('09:05')
  })
})
