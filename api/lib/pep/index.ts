import moment from 'moment-timezone'
import { Activity, GoalType } from '../constants.js'
import BoutModel from '../db/models/Bout.js'
import GoalModel from '../db/models/Goal.js'
import JournalModel from '../db/models/Journal.js'
import { goalPep, morningPep, type DayActivity } from './messages.js'

const TZ = 'Europe/Stockholm'
const BASELINE_DAYS = 7

// Only these users get peppy notifications (comma separated ids). Empty = off.
export const pepUserIds = () =>
  (process.env.PEP_USER_IDS ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean)

const activityForDay = async (
  userId: string,
  day: moment.Moment
): Promise<DayActivity> => {
  const bouts = await BoutModel.find({
    userId,
    from: day.clone().startOf('day').toDate(),
    to: day.clone().endOf('day').toDate(),
  })
  let wornMinutes = 0
  let activeMinutes = 0
  for (const bout of bouts) {
    wornMinutes += bout.minutes
    if (bout.activity !== Activity.sedentary) activeMinutes += bout.minutes
  }
  return { wornMinutes, activeMinutes }
}

export const buildMorningPep = async (userId: string, now = new Date()) => {
  const yesterday = moment.tz(now, TZ).subtract(1, 'day')
  const earlier = Array.from({ length: BASELINE_DAYS }, (_, i) =>
    yesterday.clone().subtract(i + 1, 'days')
  )
  return morningPep(
    await activityForDay(userId, yesterday),
    await Promise.all(earlier.map((day) => activityForDay(userId, day))),
    yesterday.dayOfYear()
  )
}

export const buildGoalPeps = async (userId: string, now = new Date()) => {
  // journal times are the phone's wall clock stored as UTC
  const today = moment.utc(moment.tz(now, TZ).format('YYYY-MM-DD'))
  const goals = await GoalModel.find({ userId })
  const peps = []
  for (const goal of goals) {
    if (goal.type !== GoalType.journal) continue
    const entries = await JournalModel.find(
      {
        userId,
        from: today.clone().startOf('day').toDate(),
        to: today.clone().endOf('day').toDate(),
      },
      { type: goal.journalType }
    )
    const message = goalPep(goal, entries.length, today.dayOfYear())
    if (message) peps.push({ journalType: goal.journalType, message })
  }
  return peps
}
