import { localDate, validDate } from './expenses.js'

// Возвращает подсказку для неверных дат или обратного диапазона.
export function periodError(period) {
  if ((period.from !== '' && !validDate(period.from)) || (period.to !== '' && !validDate(period.to)) || period.badInput) {
    return 'Укажите корректные даты периода.'
  }
  return period.from !== '' && period.to !== '' && period.from > period.to ? 'Дата «С» должна быть не позже даты «По».' : ''
}

// Выбирает последние календарные дни, включая сегодняшний день.
export function quickPeriod(days, today = localDate()) {
  const start = new Date(`${today}T12:00:00`)
  start.setDate(start.getDate() - days + 1)
  return { from: localDate(start), to: today, badInput: false }
}

// Оставляет записи внутри включённых границ или весь список при ошибке.
export function filterExpenses(expenses, period) {
  return periodError(period) ? expenses : expenses.filter((expense) => (!period.from || expense.date >= period.from) && (!period.to || expense.date <= period.to))
}
