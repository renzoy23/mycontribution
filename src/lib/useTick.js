import { useEffect, useState } from 'react'

// The current time, refreshed every `ms` (for countdowns).
export function useTick(ms = 500) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(id)
  }, [ms])
  return now
}

// 272000 -> '4:32'
export const formatClock = ms => {
  const total = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}
