// Peppy notifications: fixed texts filled in with the person's own numbers.
// Pure functions, so they can be tested without a database.

export type PepMessage = { title: string; body: string }

// less recorded time than this means the watch was barely worn
export const MIN_WORN_MINUTES = 240
// days needed before yesterday can be compared with "usual"
const MIN_BASELINE_DAYS = 3

export type DayActivity = { wornMinutes: number; activeMinutes: number }

const pick = <T>(variants: T[], seed: number) =>
  variants[Math.abs(seed) % variants.length]

export const morningPep = (
  yesterday: DayActivity,
  earlierDays: DayActivity[],
  seed: number
): PepMessage | null => {
  if (yesterday.wornMinutes < MIN_WORN_MINUTES) return null

  const minutes = Math.round(yesterday.activeMinutes)
  const baseline = earlierDays.filter((d) => d.wornMinutes >= MIN_WORN_MINUTES)
  const usual =
    baseline.length >= MIN_BASELINE_DAYS
      ? Math.round(
          baseline.reduce((sum, d) => sum + d.activeMinutes, 0) / baseline.length
        )
      : null
  // a difference counts if it is at least 10 minutes and 20 %
  const margin = usual === null ? 0 : Math.max(10, usual * 0.2)

  if (usual !== null && minutes - usual >= margin) {
    return {
      title: '🦅 Vilken dag igår!',
      body: pick(
        [
          `Du var aktiv i ${minutes} minuter, ${minutes - usual} mer än vanligt. Snyggt!`,
          `${minutes} aktiva minuter igår, klart över ditt snitt. Du flög fram!`,
        ],
        seed
      ),
    }
  }

  // too few minutes to be worth quoting, or clearly less than usual
  if (minutes < 5 || (usual !== null && usual - minutes >= margin)) {
    return {
      title: '🐢 Ny dag, nya tag',
      body: pick(
        [
          'Gårdagen var lugn, och det är helt okej. En liten runda idag gör skillnad.',
          'Lite lugnare igår. Börja smått idag, varje minut räknas.',
        ],
        seed
      ),
    }
  }

  return {
    title: '🫎 Bra jobbat igår!',
    body: pick(
      [
        `Du var aktiv i ${minutes} minuter. Fortsätt så!`,
        `${minutes} aktiva minuter igår. Du håller igång fint.`,
      ],
      seed
    ),
  }
}

const GOAL_TEXTS: Record<string, (count: number) => string[]> = {
  pressureRelease: (n) => [
    `Du har klarat dagens mål för tryckavlastning (${n}). Snyggt!`,
    `Alla dagens tryckavlastningar är gjorda (${n}). Din kropp tackar dig!`,
  ],
  bladderEmptying: (n) => [
    `Du har klarat dagens mål för blåstömning (${n}). Bra jobbat!`,
    `Målet för blåstömning är nått idag (${n}). Starkt!`,
  ],
}

export const goalPep = (
  goal: { journalType: string; value: number },
  progress: number,
  seed: number
): PepMessage | null => {
  const texts = GOAL_TEXTS[goal.journalType]
  if (!texts || !(goal.value > 0) || progress < goal.value) return null
  return { title: '🎉 Målet nått!', body: pick(texts(goal.value), seed) }
}

const COUNT_NAMES: Record<string, string> = {
  pressureRelease: 'tryckavlastningar',
  bladderEmptying: 'blåstömningar',
}

// Looks ahead rather than back, and never says that someone is behind.
// Used when the morning's watch data gives nothing to praise or is not synced.
export const lunchPep = (
  goals: { journalType: string; value: number; progress: number }[],
  seed: number
): PepMessage | null => {
  const known = goals.filter((g) => COUNT_NAMES[g.journalType] && g.value > 0)
  const open = known.filter((g) => g.progress < g.value)
  // everything is already done: leave the person alone
  if (known.length > 0 && open.length === 0) return null

  const started = open.find((g) => g.progress > 0)
  if (started) {
    return {
      title: '🫎 Halvvägs genom dagen!',
      body: `Du har gjort ${started.progress} av ${started.value} ${COUNT_NAMES[started.journalType]}. Bra start!`,
    }
  }

  const general = [
    {
      title: '🦅 Lunchdags!',
      body: 'En liten runda efter maten ger ny energi.',
    },
  ]
  if (open.some((g) => g.journalType === 'pressureRelease')) {
    general.push({
      title: '🐢 En paus för dig',
      body: 'Passa på att tryckavlasta nu, det är du värd.',
    })
  }
  return pick(general, seed)
}

// a morning needs this much recorded time before it says anything
export const MIN_MORNING_WORN_MINUTES = 120
// sitting still for at most this long at a stretch is worth praising
const SHORT_SIT_MINUTES = 45

export type MorningActivity = DayActivity & { longestSitMinutes: number }

// Praises one thing about the morning so far, or nothing. Compares with the
// same hours on earlier days.
export const lunchActivityPep = (
  today: MorningActivity,
  earlierDays: MorningActivity[]
): PepMessage | null => {
  if (today.wornMinutes < MIN_MORNING_WORN_MINUTES) return null

  const baseline = earlierDays.filter(
    (d) => d.wornMinutes >= MIN_MORNING_WORN_MINUTES
  )
  const average = (value: (d: MorningActivity) => number) =>
    baseline.length >= MIN_BASELINE_DAYS
      ? Math.round(baseline.reduce((sum, d) => sum + value(d), 0) / baseline.length)
      : null

  const active = Math.round(today.activeMinutes)
  const usualActive = average((d) => d.activeMinutes)
  if (
    usualActive !== null &&
    active - usualActive >= Math.max(10, usualActive * 0.2)
  ) {
    return {
      title: '🦅 Vilken förmiddag!',
      body: `Du har varit aktiv i ${active} minuter hittills, ${active - usualActive} mer än du brukar vid den här tiden.`,
    }
  }

  const longest = Math.round(today.longestSitMinutes)
  if (longest <= SHORT_SIT_MINUTES) {
    return {
      title: '🫎 Snyggt rörligt!',
      body: `Du har som längst suttit still ${longest} minuter i sträck i förmiddags. Fortsätt så!`,
    }
  }
  const usualLongest = average((d) => d.longestSitMinutes)
  if (usualLongest !== null && usualLongest - longest >= 20) {
    return {
      title: '🫎 Bra avbrutet!',
      body: `Ditt längsta stillasittande i förmiddags var ${usualLongest - longest} minuter kortare än vanligt.`,
    }
  }
  return null
}
