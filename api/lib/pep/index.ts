import moment from 'moment-timezone'
import { Activity, GoalType } from '../constants.js'
import BoutModel from '../db/models/Bout.js'
import GoalModel from '../db/models/Goal.js'
import JournalModel from '../db/models/Journal.js'
import {
  goalPep,
  lunchActivityPep,
  lunchPep,
  morningPep,
  type DayActivity,
  type MorningActivity,
} from './messages.js'

const TZ = 'Europe/Stockholm'
const BASELINE_DAYS = 7
// watch data this recent counts as having a watch
const WATCH_DAYS = 7
const LUNCH_GOAL_TYPES = ['pressureRelease', 'bladderEmptying']
// the lunch message looks at 06:00-12:15
const MORNING_FROM = { hour: 6, minute: 0 }
const MORNING_TO = { hour: 12, minute: 15 }

// Who gets peppy notifications: comma separated user ids and/or "all". Empty = off.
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

// bouts are clipped to the window, so earlier days compare like with like
const activityForMorning = async (
  userId: string,
  day: moment.Moment
): Promise<MorningActivity> => {
  const from = day.clone().startOf('day').set(MORNING_FROM)
  const to = day.clone().startOf('day').set(MORNING_TO)
  // a bout that started earlier can reach into the window
  const bouts = await BoutModel.find({
    userId,
    from: from.clone().subtract(12, 'hours').toDate(),
    to: to.toDate(),
  })
  let wornMinutes = 0
  let activeMinutes = 0
  let longestSitMinutes = 0
  for (const bout of bouts) {
    const start = new Date(bout.t).getTime()
    const end = start + bout.minutes * 60_000
    const minutes =
      (Math.min(end, to.valueOf()) - Math.max(start, from.valueOf())) / 60_000
    if (minutes <= 0) continue
    wornMinutes += minutes
    if (bout.activity === Activity.sedentary) {
      longestSitMinutes = Math.max(longestSitMinutes, minutes)
    } else {
      activeMinutes += minutes
    }
  }
  return { wornMinutes, activeMinutes, longestSitMinutes }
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

const todaysGoals = async (userId: string, today: moment.Moment) => {
  const goals = await GoalModel.find({ userId })
  return Promise.all(
    goals
      .filter((goal) => goal.type === GoalType.journal)
      .map(async ({ journalType, value }) => {
        const entries = await JournalModel.find(
          {
            userId,
            from: today.clone().startOf('day').toDate(),
            to: today.clone().endOf('day').toDate(),
          },
          { type: journalType }
        )
        return { journalType, value, progress: entries.length }
      })
  )
}

// journal times are the phone's wall clock stored as UTC
const journalDay = (now: Date) =>
  moment.utc(moment.tz(now, TZ).format('YYYY-MM-DD'))

export const buildGoalPeps = async (userId: string, now = new Date()) => {
  const today = journalDay(now)
  const peps = []
  for (const goal of await todaysGoals(userId, today)) {
    const message = goalPep(goal, goal.progress, today.dayOfYear())
    if (message) peps.push({ journalType: goal.journalType, message })
  }
  return peps
}

const hasWatch = async (userId: string, now: Date) => {
  const bouts = await BoutModel.find({
    userId,
    from: moment(now).subtract(WATCH_DAYS, 'days').toDate(),
    to: now,
  })
  return bouts.length > 0
}

// only for people with a goal or a watch in use
export const buildLunchPep = async (userId: string, now = new Date()) => {
  const local = moment.tz(now, TZ)
  const today = journalDay(now)
  const goals = await todaysGoals(userId, today)
  const hasGoal = goals.some(
    (g) => LUNCH_GOAL_TYPES.includes(g.journalType) && g.value > 0
  )
  if (!hasGoal && !(await hasWatch(userId, now))) return null

  const earlier = Array.from({ length: BASELINE_DAYS }, (_, i) =>
    local.clone().subtract(i + 1, 'days')
  )
  const activityMessage = lunchActivityPep(
    await activityForMorning(userId, local),
    await Promise.all(earlier.map((day) => activityForMorning(userId, day)))
  )
  if (activityMessage) return activityMessage

  return lunchPep(goals, today.dayOfYear())
}
