import { useEffect, useState, type RefObject } from 'react'

/**
 * True while `target` can't be seen: scrolled out of its panel, or slid under
 * the stage that stays pinned to the top on phones. It asks what's on top at
 * the target's middle, so anything covering it counts. Checks again on any
 * scroll or resize, and whenever `layout` (anything that moves things) changes.
 */
export function useOutOfReach(target: RefObject<HTMLElement | null>, watching: boolean, layout?: string) {
  const [outOfReach, setOutOfReach] = useState(false)

  useEffect(() => {
    // jsdom, where the unit tests run, can't say what's on top at a point: there, it's never out of reach.
    if (!watching || typeof document.elementFromPoint !== 'function') return
    let frame = 0
    const check = () => {
      frame = 0
      const element = target.current
      if (!element) return
      const { left, top, width, height } = element.getBoundingClientRect()
      const hit = document.elementFromPoint(left + width / 2, top + height / 2)
      setOutOfReach(!hit || !element.contains(hit))
    }
    const schedule = () => {
      frame ||= requestAnimationFrame(check)
    }
    // Scroll events don't bubble, so listen while they're captured to hear the side panel's own scrolling too.
    document.addEventListener('scroll', schedule, { capture: true, passive: true })
    window.addEventListener('resize', schedule)
    schedule()
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('scroll', schedule, { capture: true })
      window.removeEventListener('resize', schedule)
      setOutOfReach(false)
    }
  }, [target, watching, layout])

  return watching && outOfReach
}
