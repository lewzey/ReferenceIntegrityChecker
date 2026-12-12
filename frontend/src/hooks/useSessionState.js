import { useEffect, useState } from 'react'

// Using a hook so it helps to remember a value after page refresh, but not after the browser is closed.
function useSessionState(key, initialValue) {
  const [value, setValue] = useState(() => {
    try {
      const saved = sessionStorage.getItem(key)
      return saved !== null ? JSON.parse(saved) : initialValue
    } catch {
      return initialValue 
    }
  })

  useEffect(() => {
    try {
      sessionStorage.setItem(key, JSON.stringify(value))
    } catch {
      // skip saving if sessionStorage isn't available
    }
  }, [key, value])

  return [value, setValue]
}

export default useSessionState
