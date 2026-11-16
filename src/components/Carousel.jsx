import React, { useCallback, useEffect, useState } from 'react'

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

// Sliding carousel standing in for the source's Owl Carousel instances. Autoplays, pauses on
// hover/focus, and supports arrow keys. `renderDots` lets each instance draw its own pager;
// controls are visually hidden by default (the source shows none) but appear on keyboard focus.
export default function Carousel({ items, renderItem, label, interval = 6000, className = '', renderDots }) {
  const [index, setIndex] = useState(0)
  const [hold, setHold] = useState(false)
  const count = items.length
  const go = useCallback(n => setIndex((n + count) % count), [count])

  useEffect(() => {
    if (hold || count < 2 || reducedMotion()) return
    const id = setTimeout(() => go(index + 1), interval)
    return () => clearTimeout(id)
  }, [index, hold, count, interval, go])

  const hidden = 'sr-only focus:not-sr-only focus:absolute focus:top-3 focus:z-20 focus:rounded focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:font-bold focus:text-brand'
  return <section aria-roledescription="carousel" aria-label={label} className={`relative ${className}`}
    onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)}
    onKeyDown={e => { if (e.key === 'ArrowLeft') go(index - 1); if (e.key === 'ArrowRight') go(index + 1) }}>
    <button type="button" onClick={() => go(index - 1)} className={`${hidden} focus:left-3`}>Previous slide</button>
    <div className="overflow-hidden">
      <div className="flex transition-transform duration-700 ease-out" style={{ transform: `translateX(-${index * 100}%)` }}>
        {items.map((item, i) => <div key={i} role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${count}`}
          aria-hidden={i !== index} inert={i !== index ? '' : undefined} className="w-full shrink-0">
          {renderItem(item, i)}
        </div>)}
      </div>
    </div>
    <button type="button" onClick={() => go(index + 1)} className={`${hidden} focus:right-3`}>Next slide</button>
    {renderDots?.(index, go)}
  </section>
}
