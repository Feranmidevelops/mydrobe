/*
 * The look a first-time visitor finds on the mannequin, instead of it standing
 * bare. It's the landing page's Medium figure, so the fitting room opens on what
 * they've just seen. Nothing here imports the app: the browser tests read the
 * key too.
 */

/** The starter look's demo pieces: the Oxford stripe shirt and the stone chinos. */
export const STARTER_LOOK = ['demo-oxford-stripe', 'demo-stone-chinos'] as const

/** Set in this browser once the visitor has dressed the mannequin themselves. */
export const DRESSED_BEFORE_KEY = 'mydrobe:dressed-before'

/** Whether this browser has seen the visitor dress the mannequin. Without storage, nobody has. */
export function hasDressedBefore(): boolean {
  try {
    return localStorage.getItem(DRESSED_BEFORE_KEY) !== null
  } catch {
    return false
  }
}

export function rememberDressedBefore() {
  try {
    localStorage.setItem(DRESSED_BEFORE_KEY, '1')
  } catch {
    // Nothing can be kept here; the starter look will simply show again next time.
  }
}
