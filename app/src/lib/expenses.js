export const initialCategories = ['Еда', 'Транспорт', 'Дом']

// Возвращает дату в местном часовом поясе без смещения через UTC.
export function localDate(date = new Date()) {
  return `${String(date.getFullYear()).padStart(4, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

// Проверяет существование календарной даты в поддерживаемом формате.
export function validDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && value.slice(0, 4) !== '0000'
    && localDate(new Date(`${value}T12:00:00`)) === value
}

// Форматирует точную целую сумму в тенге или центах без дробных вычислений.
export function formatMoney(amount, currency) {
  if (!Number.isSafeInteger(amount) || !['KZT', 'USD'].includes(currency)) return 'Сумма недоступна'
  const digits = String(Math.abs(amount)).padStart(currency === 'USD' ? 3 : 1, '0')
  const whole = currency === 'USD' ? digits.slice(0, -2) : digits
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  const sign = amount < 0 ? '−' : ''
  return currency === 'USD' ? `${sign}${grouped},${digits.slice(-2)} $` : `${sign}${grouped} ₸`
}

// Преобразует допустимый ввод в положительные целые тенге или центы.
export function parseAmount(value, currency) {
  const raw = value.trim().replace(/[ \u00a0\u202f]/g, '')
  if (!['KZT', 'USD'].includes(currency) || !(currency === 'USD' ? /^\d+([.,]\d{1,2})?$/ : /^\d+$/).test(raw)) return null
  const [whole, fraction = ''] = raw.split(/[.,]/)
  const amount = Number(currency === 'USD' ? whole + fraction.padEnd(2, '0') : whole)
  return !Number.isNaN(amount) && Number.isSafeInteger(amount) && amount > 0 ? amount : null
}

// Считает отдельные итоги валют в целых единицах хранения.
export function totals(expenses) {
  return expenses.reduce((sum, expense) => ({ ...sum, [expense.currency]: sum[expense.currency] + expense.amount }), { KZT: 0, USD: 0 })
}

// Объединяет обычные траты с сохранёнными платежами рассрочки без изменения данных.
export function allExpenses(records) {
  return [
    ...(records.installments || []).map((entry) => ({ ...entry, currency: 'KZT', category: 'Рассрочка', comment: '', installment: true })),
    ...records.expenses,
  ]
}
