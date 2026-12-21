import { allExpenses, initialCategories, totals, validDate } from './expenses.js'
import { saveSharedStorage, subscribeSharedStorage } from './storage-channel.js'

const storageKey = 'rashody'

// Создаёт пустые данные без учебных записей и без обращения к хранилищу.
function emptyRecords() {
  return { categories: [...initialCategories], expenses: [] }
}

// Проверяет категории и обычные траты, включая старые записи без валюты.
function validExpenses(records) {
  return records !== null && typeof records === 'object' && Array.isArray(records.categories) && Array.isArray(records.expenses)
    && initialCategories.every((category) => records.categories.includes(category))
    && records.categories.every((category) => typeof category === 'string' && category.trim() !== '')
    && new Set(records.categories.map((category) => category.trim().toLocaleLowerCase('ru-RU'))).size === records.categories.length
    && records.expenses.every((expense) => expense !== null && typeof expense === 'object'
      && Number.isSafeInteger(expense.amount) && expense.amount > 0
      && records.categories.includes(expense.category) && validDate(expense.date)
      && typeof expense.comment === 'string' && (expense.currency === undefined || ['KZT', 'USD'].includes(expense.currency)))
}

// Проверяет сохранённые рассрочки, не допуская двух платежей одного месяца.
function validInstallments(installments) {
  return installments === undefined || (Array.isArray(installments) && installments.every((entry, index) => entry !== null
    && typeof entry === 'object' && typeof entry.month === 'string' && validDate(`${entry.month}-01`)
    && validDate(entry.date) && entry.date.slice(0, 7) === entry.month
    && Number.isSafeInteger(entry.amount) && entry.amount > 0
    && !installments.slice(0, index).some((other) => other.month === entry.month)))
}

// Проверяет лимиты, их уникальность и точность общей суммы каждого месяца.
function validBudgets(budgets, categories) {
  return budgets === undefined || (Array.isArray(budgets) && budgets.every((entry, index) => entry !== null
    && typeof entry === 'object' && typeof entry.month === 'string' && validDate(`${entry.month}-01`)
    && categories.includes(entry.category) && Number.isSafeInteger(entry.amount) && entry.amount > 0
    && !budgets.slice(0, index).some((other) => other.month === entry.month && other.category === entry.category))
    && budgets.every((entry) => Number.isSafeInteger(budgets.filter((other) => other.month === entry.month)
      .reduce((sum, other) => sum + other.amount, 0))))
}

// Читает совместимые данные, не перезаписывая отсутствующее или повреждённое хранилище.
export function readStorage(source) {
  try {
    const saved = source === undefined ? localStorage.getItem(storageKey) : source
    if (saved === null) return { records: emptyRecords(), source: saved, error: '', blocked: false }
    const parsed = JSON.parse(saved)
    if (!validExpenses(parsed) || !validInstallments(parsed.installments) || !validBudgets(parsed.budgets, parsed.categories)) {
      throw new Error('Invalid saved records')
    }
    const usedIds = new Set()
    const records = {
      ...parsed,
      expenses: parsed.expenses.map((expense) => {
        const id = typeof expense.id === 'string' && expense.id !== '' && !usedIds.has(expense.id) ? expense.id : crypto.randomUUID()
        usedIds.add(id)
        return { ...expense, id, currency: expense.currency === undefined ? 'KZT' : expense.currency }
      }),
    }
    if (!Object.values(totals(allExpenses(records))).every(Number.isSafeInteger)) throw new Error('Invalid saved totals')
    return { records, source: saved, error: '', blocked: false }
  } catch {
    return {
      records: emptyRecords(), source, blocked: true,
      error: 'Не удалось прочитать сохранённые данные. Они не изменены. Добавление недоступно: проверьте разрешение браузера на хранение данных или восстановите сохранённые записи.',
    }
  }
}

// Получает подтверждённую версию непосредственно от общего координатора вкладок.
export function subscribeStorage(listener) {
  return subscribeSharedStorage((source) => listener(readStorage(source)))
}

// Согласует версию перед записью, сохраняя расходы только в localStorage.
export function writeStorage(records, expectedSource) {
  return saveSharedStorage(records, expectedSource)
}
