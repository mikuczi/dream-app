// The follow graph is stored twice, so each side can read its own list:
//   users/{me}/following/{them}   my side: who I follow
//   users/{them}/followers/{me}   their side: who follows them (what their count and list read)
// Both are written in one batch. Follows saved before the followers rule was live (28 Dec 2026)
// only have my side; repairPlan says which ones to write again when the app opens.

/** Can this person follow that one? Never yourself, never nobody. */
export function canFollow(myUid: string | null | undefined, targetUid: string | null | undefined): boolean {
  return Boolean(myUid && targetUid && myUid !== targetUid && targetUid !== 'me')
}

export interface RepairPlan {
  /** People I follow whose followers list should get my entry again (idempotent write) */
  mirror: string[]
  /** I follow myself: an old bug (Follow on your own shared dream). Remove both sides. */
  dropSelf: boolean
}

export function repairPlan(myUid: string, followingUids: string[], alreadyRepaired: ReadonlySet<string> = new Set()): RepairPlan {
  const others = [...new Set(followingUids)].filter(uid => canFollow(myUid, uid))
  return {
    mirror: others.filter(uid => !alreadyRepaired.has(uid)),
    dropSelf: followingUids.includes(myUid),
  }
}

/** "1 follower", "2 followers" */
export function followerLabel(n: number): string {
  return n === 1 ? 'Follower' : 'Followers'
}
