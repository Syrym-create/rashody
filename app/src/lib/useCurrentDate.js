import { useEffect, useState } from 'react'
import { localDate } from './expenses.js'

// Обновляет местную дату при возврате на страницу и при смене суток.
export function useCurrentDate() {
  const [today, setToday] = useState(localDate)
  useEffect(() => {
    // Перечитывает дату без изменения расходов и настроек прошлого месяца.
    function refresh() {
      setToday(localDate())
    }
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    const timer = window.setInterval(refresh, 30000)
    return () => {
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
      window.clearInterval(timer)
    }
  }, [])
  return today
}
