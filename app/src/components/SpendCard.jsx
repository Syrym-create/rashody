import { Badge } from './ui/badge.jsx'
import { Card, CardContent } from './ui/card.jsx'
import { Button } from './ui/button.jsx'
import { formatMoney } from '../lib/expenses.js'

const dateFormatter = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })

// Показывает категорию, валюту, сумму, дату и непустой комментарий одной траты.
function SpendCard({ category, amount, currency, date, comment = '', installment = false, onEdit, disabled }) {
  return (
    <article className="h-full" aria-label={`${category}, ${formatMoney(amount, currency)}`}>
      <Card className="h-full">
        <CardContent className="grid min-w-0 gap-4">
          <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
            <h3 className="min-w-0 text-base font-semibold [overflow-wrap:anywhere]">{category}</h3>
            <Badge variant="secondary">{installment ? 'Платёж' : currency === 'USD' ? '$' : '₸'}</Badge>
          </div>
          <p className="text-2xl font-bold tracking-tight text-primary tabular-nums [overflow-wrap:anywhere]">{formatMoney(amount, currency)}</p>
          <time dateTime={date} className="text-sm text-muted-foreground">{dateFormatter.format(new Date(`${date}T12:00:00`))}</time>
          {comment.trim() !== '' && <p className="whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]">{comment}</p>}
          {!installment && <Button type="button" variant="outline" className="w-fit" disabled={disabled} onClick={onEdit} aria-haspopup="dialog">Изменить</Button>}
        </CardContent>
      </Card>
    </article>
  )
}

export default SpendCard
