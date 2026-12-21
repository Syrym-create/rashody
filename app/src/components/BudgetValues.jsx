import { formatMoney } from '../lib/expenses.js'

// Показывает лимит, расход, остаток и текстовое предупреждение о перерасходе.
function BudgetValues({ limit, spent, summary = false }) {
  const values = [
    { label: summary ? 'Бюджет' : 'Лимит', value: limit === null ? 'Не задан' : formatMoney(limit, 'KZT') },
    { label: 'Потрачено', value: formatMoney(spent, 'KZT') },
    { label: 'Осталось', value: limit === null ? '—' : formatMoney(limit - spent, 'KZT') },
  ]
  const warning = limit === null ? (summary ? 'Бюджет не задан' : 'Лимит не задан')
    : spent > limit ? `Перерасход на ${formatMoney(spent - limit, 'KZT')}` : spent === limit ? 'Лимит исчерпан' : ''

  return (
    <div aria-live="polite" className="min-w-0">
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {values.map((entry) => <div key={entry.label} className="min-w-0"><dt className="text-sm text-muted-foreground">{entry.label}</dt><dd className="mt-1 font-semibold tabular-nums [overflow-wrap:anywhere]">{entry.value}</dd></div>)}
      </dl>
      {warning && <p className="mt-3 text-sm font-medium text-primary">{warning}</p>}
    </div>
  )
}

export default BudgetValues
