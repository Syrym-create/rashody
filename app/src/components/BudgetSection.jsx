import BudgetCard from './BudgetCard.jsx'
import BudgetValues from './BudgetValues.jsx'
import { totals } from '../lib/expenses.js'

// Считает бюджет всего месяца и показывает лимиты всех имеющихся категорий.
function BudgetSection({ categories, budgets, expenses, month, onSave, disabled, storageError }) {
  const entries = budgets.filter((entry) => entry.month === month)
  const monthExpenses = expenses.filter((expense) => expense.currency === 'KZT' && expense.date.slice(0, 7) === month)
  const total = entries.reduce((sum, entry) => sum + entry.amount, 0)
  const monthLabel = new Date(`${month}-01T12:00:00`).toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })

  return (
    <section aria-labelledby="budget-heading" className="grid min-w-0 gap-4">
      <div>
        <h2 id="budget-heading" className="text-xl font-semibold">Бюджет месяца</h2>
        <p className="mt-2 text-sm text-muted-foreground">{monthLabel}</p>
        <p className="mt-1 text-sm text-muted-foreground">Бюджет в ₸. Траты в $ не учитываются.</p>
      </div>
      <div id="budget-summary" className="rounded-xl bg-white p-4 ring-1 ring-foreground/10">
        <BudgetValues limit={entries.length === 0 ? null : total} spent={totals(monthExpenses).KZT} summary />
        <p className="mt-3 text-sm text-muted-foreground">Траты категорий без лимита и рассрочка тоже уменьшают общий остаток.</p>
      </div>
      {storageError && <p role="alert" className="text-sm text-destructive">{storageError}</p>}
      <div id="budget-categories" className="grid min-w-0 gap-4 md:grid-cols-2">
        {categories.map((category) => {
          const limit = entries.find((entry) => entry.category === category)?.amount ?? null
          return <BudgetCard key={`${month}-${category}`} category={category} month={month} limit={limit} otherTotal={total - (limit ?? 0)}
            spent={totals(monthExpenses.filter((expense) => !expense.installment && expense.category === category)).KZT}
            onSave={onSave} disabled={disabled} />
        })}
      </div>
    </section>
  )
}

export default BudgetSection
