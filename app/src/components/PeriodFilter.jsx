import { Button } from './ui/button.jsx'
import { Input } from './ui/input.jsx'
import { Label } from './ui/label.jsx'
import FieldError from './FieldError.jsx'
import { formatMoney, totals } from '../lib/expenses.js'
import { periodError, quickPeriod } from '../lib/period.js'

const periods = [{ days: 1, label: 'За сутки' }, { days: 7, label: '7 дней' }, { days: 14, label: '14 дней' }, { days: 30, label: 'Месяц' }]

// Показывает управляемые границы периода, быстрые кнопки и отдельные итоги валют.
function PeriodFilter({ period, onChange, expenses, today }) {
  const error = periodError(period)
  const sum = totals(expenses)

  // Сохраняет обе границы и признак незавершённой даты из полей браузера.
  function changeDate(event) {
    const fields = event.currentTarget.closest('[data-period-fields]').querySelectorAll('input')
    onChange({ ...period, [event.target.name]: event.target.value, badInput: [...fields].some((field) => field.validity.badInput) })
  }

  return (
    <div className="mb-5 grid gap-3 rounded-xl bg-white p-4 ring-1 ring-foreground/10">
      <div data-period-fields className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {[{ name: 'from', label: 'С' }, { name: 'to', label: 'По' }].map((field) => (
          <div key={field.name} className="grid min-w-0 gap-2">
            <Label htmlFor={`period-${field.name}`}>{field.label}</Label>
            <Input id={`period-${field.name}`} name={field.name} type="date" value={period[field.name]} onChange={changeDate}
              aria-invalid={Boolean(error)} aria-describedby={error ? 'period-error' : undefined} />
          </div>
        ))}
      </div>
      <div aria-label="Быстрый выбор периода" className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {periods.map((entry) => <Button key={entry.days} type="button" variant="outline" onClick={() => onChange(quickPeriod(entry.days, today))}>{entry.label}</Button>)}
        <Button id="reset-period" type="button" variant="secondary" className="col-span-2" onClick={() => onChange({ from: '', to: '', badInput: false })}>Все траты</Button>
      </div>
      <FieldError id="period-error" message={error} />
      {!error && (period.from || period.to) && <p id="period-summary" aria-live="polite" className="text-sm">Итог за период: <strong>{formatMoney(sum.KZT, 'KZT')}</strong>; <strong>{formatMoney(sum.USD, 'USD')}</strong></p>}
    </div>
  )
}

export default PeriodFilter
