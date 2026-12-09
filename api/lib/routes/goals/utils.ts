import moment from 'moment-timezone'
import { GoalType } from '../../constants.js'
import { Goal, Journal } from '../../db/classes.js'
import JournalModel from '../../db/models/Journal.js'
import {
  HISTORY_DAYS,
  nextHabitReminder,
  typicalSlots,
} from './habits.js'

// Timely reminders are off until TIMELY_REMINDERS=true, so deploying the code
// changes nothing by itself.
const timelyRemindersEnabled = () => process.env.TIMELY_REMINDERS === 'true'

const HABIT_JOURNAL_TYPES: string[] = ['pressureRelease', 'bladderEmptying']

const getGoalReccurence = (goal: Goal) => {
  const goalMinuteOfDay =
    moment(goal.start, 'HH:mm').hour() * 60 +
    moment(goal.start, 'HH:mm').minute()
  return Math.floor((22 * 60 - goalMinuteOfDay) / goal.value)
}

export const getNextReminder = (goal: Goal, journal: Journal[]) => {
  const tz: string = 'Europe/Stockholm'

  if (journal.length === 0) {
    return moment
      .tz(goal.start, 'HH:mm', tz)
      .add(getGoalReccurence(goal), 'minutes')
      .toDate()
  }

  const lastEntry = moment.tz(journal[journal.length - 1].t, tz)

  const nextEntry = lastEntry.add(getGoalReccurence(goal), 'minutes')
  // round to nearest 15 minutes
  const remainder = nextEntry.minute() % 15
  if (remainder > 7) {
    nextEntry.add(15 - remainder, 'minutes')
  } else {
    nextEntry.subtract(remainder, 'minutes')
  }
  nextEntry.second(0).millisecond(0)

  return nextEntry.toDate()
}

export type GoalInfo = {
  progress: number
  recurrence?: number
  reminder?: Date
  reminderSource?: 'habit' | 'schedule'
}

export const getGoalInfo = async (
  userId: string,
  goal: Goal,
  date = new Date()
): Promise<GoalInfo> => {
  if (goal.type === GoalType.journal) {
    const journal = await JournalModel.find(
      {
        userId,
        from: moment(date).startOf('day').toDate(),
        to: moment(date).endOf('day').toDate(),
      },
      {
        type: goal.journalType,
      }
    )

    const base = {
      progress: journal.length,
      recurrence: getGoalReccurence(goal),
    }

    if (timelyRemindersEnabled() && HABIT_JOURNAL_TYPES.includes(goal.journalType)) {
      const history = await JournalModel.find(
        {
          userId,
          from: moment(date).subtract(HISTORY_DAYS + 1, 'days').toDate(),
          to: date,
        },
        { type: goal.journalType }
      )
      const slots = typicalSlots(
        history,
        goal.value,
        moment.tz(date, 'Europe/Stockholm').startOf('day')
      )
      // too little history: fall through to the fixed schedule below
      if (slots.length > 0) {
        return {
          ...base,
          // undefined once the day's usual times are used up: no more reminders today
          reminder:
            nextHabitReminder({ slots, todayEntries: journal, now: date }) ??
            undefined,
          reminderSource: 'habit',
        }
      }
    }

    return {
      ...base,
      reminder: getNextReminder(goal, journal),
      reminderSource: 'schedule',
    }
  }
  return {
    progress: 0,
  }
}
