import { selectPepRecipients } from '../lib/pep/recipients'

const user = (id: string, extra = {}) => ({
  id,
  deviceId: `phone-${id}`,
  features: {},
  notificationSettings: { activity: true },
  ...extra,
})
const users = [
  user('a'),
  user('dev', { features: { developer: true } }),
  user('off', { notificationSettings: { activity: false } }),
  user('nophone', { deviceId: null }),
  user('same', { deviceId: 'phone-a' }),
]
const picked = (ids: string[]) => selectPepRecipients(users, ids).map((u) => u.id)

describe('selectPepRecipients', () => {
  it('is off without ids', () => {
    expect(picked([])).toEqual([])
  })

  it('picks only listed users', () => {
    expect(picked(['dev'])).toEqual(['dev'])
  })

  it('with "all" skips developers, opt-outs and duplicate phones', () => {
    expect(picked(['all'])).toEqual(['a'])
  })

  it('keeps a listed developer together with "all"', () => {
    expect(picked(['all', 'dev'])).toEqual(['dev', 'a'])
  })
})
