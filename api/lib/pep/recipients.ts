type Candidate = {
  id: string
  deviceId?: string | null
  features?: Record<string, unknown> | null
  notificationSettings?: { activity?: boolean } | null
}

// `ids` are user ids, and "all" means every participant who has not turned off
// activity notifications. A listed id is always included. One per phone.
export const selectPepRecipients = <T extends Candidate>(
  users: T[],
  ids: string[]
): T[] => {
  const everyone = ids.includes('all')
  const listed = users.filter((u) => ids.includes(u.id))
  const others = everyone
    ? users.filter(
        (u) =>
          !ids.includes(u.id) &&
          String(u.features?.developer) !== 'true' &&
          u.notificationSettings?.activity !== false
      )
    : []
  const devices = new Set<string>()
  return [...listed, ...others].filter((u) => {
    if (!u.deviceId || devices.has(u.deviceId)) return false
    devices.add(u.deviceId)
    return true
  })
}
