import { goalPep, morningPep } from '../lib/pep/messages'

const day = (activeMinutes: number, wornMinutes = 600) => ({
  activeMinutes,
  wornMinutes,
})
const usual = [day(50), day(50), day(50)]

describe('morningPep', () => {
  it('cheers a day clearly above usual', () => {
    expect(morningPep(day(74), usual, 0)?.body).toContain('74 minuter, 24 mer')
  })

  it('praises an ordinary day', () => {
    expect(morningPep(day(52), usual, 0)?.title).toContain('Bra jobbat')
  })

  it('is gentle after a quiet day, without quoting numbers', () => {
    const message = morningPep(day(20), usual, 0)
    expect(message?.title).toContain('Ny dag')
    expect(message?.body).not.toMatch(/\d/)
  })

  it('does not compare when there is too little history', () => {
    expect(morningPep(day(74), [day(10)], 0)?.title).toContain('Bra jobbat')
  })

  it('ignores earlier days when the watch was barely worn', () => {
    const barelyWorn = [day(0, 30), day(0, 30), day(0, 30)]
    expect(morningPep(day(74), barelyWorn, 0)?.title).toContain('Bra jobbat')
  })

  it('stays quiet when the watch was barely worn yesterday', () => {
    expect(morningPep(day(1, 76), usual, 0)).toBeNull()
  })
})

describe('goalPep', () => {
  const goal = { journalType: 'pressureRelease', value: 3 }

  it('waits until the goal is reached', () => {
    expect(goalPep(goal, 2, 0)).toBeNull()
    expect(goalPep(goal, 3, 0)?.body).toContain('tryckavlastning')
  })

  it('skips unknown goal types and empty goals', () => {
    expect(goalPep({ journalType: 'painLevel', value: 1 }, 5, 0)).toBeNull()
    expect(goalPep({ ...goal, value: 0 }, 0, 0)).toBeNull()
  })
})
