import { Card, CardContent } from './ui/card.jsx'
import { formatMoney, totals } from '../lib/expenses.js'

// Показывает независимые итоги валют за текущий календарный месяц.
function MonthlySummary({ expenses, month }) {
  const sum = totals(expenses)
  const monthLabel = new Date(`${month}-01T12:00:00`).toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })

  return (
    <section aria-labelledby="monthly-heading" className="min-w-0">
      <Card>
        <CardContent className="flex flex-col gap-5 py-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="monthly-heading" className="text-base font-semibold">Итог за текущий месяц</h2>
            <p className="mt-2 text-sm text-muted-foreground">{monthLabel}</p>
          </div>
          <div aria-live="polite" className="grid min-w-0 gap-1 text-primary tabular-nums [overflow-wrap:anywhere] sm:max-w-1/2 sm:text-right">
            <output id="month-total" aria-label="Итог в тенге" className="text-4xl font-bold tracking-tight">{formatMoney(sum.KZT, 'KZT')}</output>
            <output id="month-total-usd" aria-label="Итог в долларах" className="text-2xl font-semibold">{formatMoney(sum.USD, 'USD')}</output>
          </div>
        </CardContent>
      </Card>
    </section>
  )
}

export default MonthlySummary
