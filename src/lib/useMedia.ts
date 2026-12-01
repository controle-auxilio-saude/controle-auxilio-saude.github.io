import { useEffect, useState } from 'react'

export function useMedia(query: string): boolean {
  const [ok, setOk] = useState(() => window.matchMedia?.(query).matches ?? false)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const f = () => setOk(mq.matches)
    mq.addEventListener('change', f)
    f()
    return () => mq.removeEventListener('change', f)
  }, [query])
  return ok
}

export const useDesktop = () => useMedia('(min-width: 1024px)')
