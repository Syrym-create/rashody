const amountFormatter = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 })
const dateFormatter = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })

// Показывает категорию, сумму, дату и непустой комментарий одной траты.
function SpendCard({ category, amount, date, comment = '' }) {
  const formattedAmount = Number.isSafeInteger(amount) && amount > 0
    ? `${amountFormatter.format(amount).replace(/\u00a0/g, ' ')} ₸`
    : 'Сумма не указана'
  const expenseDate = new Date(`${date}T00:00:00`)
  const validDate = !Number.isNaN(expenseDate.getTime())
  const trimmedComment = typeof comment === 'string' ? comment.trim() : ''

  return (
    <article className="h-full rounded-2xl border border-gray-200 bg-white p-5 [overflow-wrap:anywhere]">
      <h3 className="text-lg font-semibold text-gray-900">{category}</h3>
      <p className="mt-4 text-3xl font-bold tracking-tight text-burgundy tabular-nums">{formattedAmount}</p>
      <p className="mt-3 text-sm text-gray-600">
        {validDate ? <time dateTime={date}>{dateFormatter.format(expenseDate)}</time> : 'Дата не указана'}
      </p>
      {trimmedComment && <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-gray-700">{trimmedComment}</p>}
    </article>
  )
}

export default SpendCard
