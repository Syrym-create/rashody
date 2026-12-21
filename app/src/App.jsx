import { useEffect, useRef, useState } from 'react'
import { PlusIcon } from 'lucide-react'
import Header from './components/Header.jsx'
import MonthlySummary from './components/MonthlySummary.jsx'
import SpendCard from './components/SpendCard.jsx'
import SpendForm from './components/SpendForm.jsx'
import PeriodFilter from './components/PeriodFilter.jsx'
import BudgetSection from './components/BudgetSection.jsx'
import InstallmentSection from './components/InstallmentSection.jsx'
import ExportButton from './components/ExportButton.jsx'
import FeedbackForm from './components/FeedbackForm.jsx'
import { Button } from './components/ui/button.jsx'
import { allExpenses, localDate } from './lib/expenses.js'
import { readStorage, subscribeStorage, writeStorage } from './lib/storage.js'
import { filterExpenses, periodError } from './lib/period.js'
import { useCurrentDate } from './lib/useCurrentDate.js'

// Показывает расходы и связывает формы с сохранением данных в браузере.
function App() {
  const [storage, setStorage] = useState(readStorage)
  const [status, setStatus] = useState('')
  const [period, setPeriod] = useState({ from: '', to: '', badInput: false })
  const [dialogOpen, setDialogOpen] = useState(false)
  const [formSession, setFormSession] = useState(0)
  const [editingExpense, setEditingExpense] = useState(null)
  const [defaults, setDefaults] = useState(() => ({ currency: 'KZT', category: storage.records.categories[0], date: localDate() }))
  const addButtonRef = useRef(null)
  const openerRef = useRef(null)
  const today = useCurrentDate()
  const month = today.slice(0, 7)
  const expenses = allExpenses(storage.records).sort((first, second) => second.date.localeCompare(first.date))
  const monthlyExpenses = expenses.filter((expense) => expense.date.slice(0, 7) === month)
  const visibleExpenses = filterExpenses(expenses, period)

  // Сохраняет введённое и сообщение об ошибке при подтверждённом обновлении списка.
  useEffect(() => subscribeStorage((incoming) => {
    setStorage((previous) => ({ ...incoming,
      error: incoming.blocked ? incoming.error : previous.blocked ? '' : previous.error,
    }))
  }), [])

  // Сохраняет новые данные и меняет экран только после успешной записи.
  async function saveRecords(records) {
    if (storage.blocked) return false
    const result = await writeStorage(records, storage.source)
    if (result.error) {
      const current = result.source === undefined ? storage : readStorage(result.source)
      setStorage({ ...current, error: current.blocked ? current.error : result.error })
      setStatus('')
      return false
    } else {
      setStorage(readStorage(result.source))
      return true
    }
  }

  // Заменяет выбранную запись или добавляет новую, сохраняя остальные настройки.
  async function saveExpense(expense) {
    if (editingExpense) {
      const current = storage.records.expenses.find((entry) => entry.id === editingExpense.id)
      if (!current || ['amount', 'currency', 'category', 'date', 'comment'].some((field) => current[field] !== editingExpense[field])) {
        setStorage({ ...storage, error: 'Эта трата изменена в другой вкладке или больше недоступна. Введённое осталось в форме. Откройте актуальную запись заново.' })
        return false
      }
    }
    const nextExpense = { ...expense, id: editingExpense?.id ?? crypto.randomUUID() }
    const nextExpenses = editingExpense
      ? storage.records.expenses.map((entry) => entry.id === editingExpense.id ? nextExpense : entry)
      : [nextExpense, ...storage.records.expenses]
    if (!await saveRecords({ ...storage.records, expenses: nextExpenses })) return false
    setDefaults({ currency: expense.currency, category: expense.category, date: expense.date })
    setStatus(editingExpense ? 'Трата изменена' : 'Трата добавлена')
    return true
  }

  // Сохраняет новую категорию или возвращает существующую без дубликата.
  async function addCategory(name) {
    const existing = storage.records.categories.find((category) => category.toLocaleLowerCase('ru-RU') === name.toLocaleLowerCase('ru-RU'))
    if (existing) return existing
    if (!await saveRecords({ ...storage.records, categories: [...storage.records.categories, name] })) return null
    return name
  }

  // Открывает диалог добавления или изменения и запоминает кнопку возврата фокуса.
  function openExpense(expense, event) {
    openerRef.current = event.currentTarget
    setEditingExpense(expense)
    setFormSession((previous) => previous + 1)
    setDialogOpen(true)
    setStatus('')
  }

  // Возвращает фокус к исходной кнопке или к добавлению, если запись скрыта фильтром.
  function returnFocus() {
    return openerRef.current?.isConnected ? openerRef.current : addButtonRef.current
  }

  // Сохраняет или удаляет лимит одной категории, не меняя другие месяцы.
  async function saveBudget(category, budgetMonth, amount) {
    if (localDate().slice(0, 7) !== budgetMonth) return false
    const remaining = (storage.records.budgets || []).filter((entry) => !(entry.month === budgetMonth && entry.category === category))
    const budgets = amount === null ? remaining : [...remaining, { month: budgetMonth, category, amount }]
    return saveRecords({ ...storage.records, budgets })
  }

  // Заменяет или удаляет платёж месяца, сохраняя дату первого сохранения.
  async function saveInstallment(installmentMonth, amount) {
    if (localDate().slice(0, 7) !== installmentMonth) return false
    const previous = (storage.records.installments || []).find((entry) => entry.month === installmentMonth)
    const remaining = (storage.records.installments || []).filter((entry) => entry.month !== installmentMonth)
    const installments = amount === null ? remaining : [{ month: installmentMonth, date: previous?.date ?? localDate(), amount }, ...remaining]
    return saveRecords({ ...storage.records, installments })
  }

  return (
    <>
      <Header title="Расходы" subtitle="Личный учёт расходов" />
      <main className="mx-auto grid max-w-5xl gap-8 px-4 pb-8 sm:px-6">
        {storage.error && <p className="rounded-xl border border-destructive/30 bg-white p-4 text-sm text-destructive" role="alert">{storage.error}</p>}
        <MonthlySummary expenses={monthlyExpenses} month={month} />
        <InstallmentSection key={month} month={month} entry={(storage.records.installments || []).find((entry) => entry.month === month)}
          expenses={expenses} onSave={saveInstallment} disabled={storage.blocked} storageError={storage.error} />
        <BudgetSection categories={storage.records.categories} budgets={storage.records.budgets || []} expenses={expenses}
          month={month} onSave={saveBudget} disabled={storage.blocked} storageError={storage.error} />
        <section aria-labelledby="spends-heading" className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 id="spends-heading" className="text-xl font-semibold">Список трат</h2>
            <Button ref={addButtonRef} id="add-expense" type="button" size="xl" disabled={storage.blocked} aria-haspopup="dialog" aria-expanded={dialogOpen && !editingExpense}
              onClick={(event) => openExpense(null, event)}><PlusIcon aria-hidden="true" />Добавить трату</Button>
          </div>
          <SpendForm key={formSession} categories={storage.records.categories} expenses={expenses} onSave={saveExpense} onAddCategory={addCategory}
            disabled={storage.blocked} storageError={storage.error} open={dialogOpen} onOpenChange={setDialogOpen}
            editingExpense={editingExpense} defaults={defaults} returnFocus={returnFocus} />
          <p id="save-status" role="status" className="mb-4 text-sm text-primary empty:hidden">{status}</p>
          <PeriodFilter period={period} onChange={setPeriod} expenses={visibleExpenses} today={today} />
          <ExportButton expenses={visibleExpenses} invalidPeriod={Boolean(periodError(period))} disabled={storage.blocked} />
          {visibleExpenses.length === 0 ? (
            <p id="empty-state" className="rounded-2xl border border-dashed border-border bg-white px-4 py-12 text-center text-muted-foreground">{expenses.length === 0 ? 'Пока нет трат' : 'За этот период трат нет'}</p>
          ) : (
            <ul aria-label="Траты" className="grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
              {visibleExpenses.map((expense) => (
                <li key={expense.installment ? `installment-${expense.month}` : `expense-${expense.id}`} className="min-w-0">
                  <SpendCard category={expense.category} amount={expense.amount} currency={expense.currency}
                    date={expense.date} comment={expense.comment} installment={expense.installment} disabled={storage.blocked}
                    onEdit={(event) => openExpense(expense, event)} />
                </li>
              ))}
            </ul>
          )}
        </section>
        <FeedbackForm />
      </main>
      <footer className="mx-auto max-w-5xl px-4 pb-8 text-sm text-muted-foreground sm:px-6">
        <p className="border-t border-border pt-5">Данные сохраняются в этом браузере.</p>
      </footer>
    </>
  )
}

export default App
