import { useId, useRef, useState } from 'react'
import { Button } from './ui/button.jsx'
import { Card, CardContent } from './ui/card.jsx'
import { Input } from './ui/input.jsx'
import { Label } from './ui/label.jsx'
import BudgetValues from './BudgetValues.jsx'
import FieldError from './FieldError.jsx'
import { formatMoney, localDate, parseAmount } from '../lib/expenses.js'

// Позволяет сохранить, изменить или убрать лимит одной категории текущего месяца.
function BudgetCard({ category, month, limit, spent, otherTotal, onSave, disabled }) {
  const id = useId()
  const inputRef = useRef(null)
  const [amount, setAmount] = useState(limit === null ? '' : formatMoney(limit, 'KZT').replace(/ ₸$/, ''))
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [saving, setSaving] = useState(false)
  const savingRef = useRef(false)

  // Сохраняет лимит только для месяца, которому принадлежит открытая форма.
  async function updateLimit(nextAmount) {
    if (savingRef.current) return
    setStatus('')
    if (localDate().slice(0, 7) !== month) {
      setError('Начался новый месяц. Задайте лимит заново.')
    } else {
      savingRef.current = true
      setSaving(true)
      try {
        if (await onSave(category, month, nextAmount)) {
          setAmount(nextAmount === null ? '' : formatMoney(nextAmount, 'KZT').replace(/ ₸$/, ''))
          setError('')
          setStatus(nextAmount === null ? 'Лимит убран' : 'Лимит сохранён')
        }
      } finally {
        savingRef.current = false
        setSaving(false)
      }
    }
  }

  // Проверяет положительный лимит и точность общего бюджета перед сохранением.
  function handleSubmit(event) {
    event.preventDefault()
    if (savingRef.current) return
    const nextAmount = parseAmount(amount, 'KZT')
    const message = nextAmount === null ? 'Введите положительный лимит в целых тенге, например 10 000.'
      : !Number.isSafeInteger(otherTotal + nextAmount) ? 'Общий бюджет слишком велик для точного расчёта.' : ''
    setStatus('')
    setError(message)
    if (message) inputRef.current.focus()
    else updateLimit(nextAmount)
  }

  return (
    <article aria-label={`Бюджет: ${category}`} className="min-w-0">
      <Card className="h-full">
        <CardContent className="grid gap-4">
          <h3 className="font-semibold [overflow-wrap:anywhere]">{category}</h3>
          <BudgetValues limit={limit} spent={spent} />
          <form onSubmit={handleSubmit} noValidate className="grid gap-3">
            <fieldset className="contents" disabled={disabled || saving}>
            <Label htmlFor={id} className="leading-snug [overflow-wrap:anywhere]">Лимит: {category}, ₸</Label>
            <Input ref={inputRef} id={id} name="limit" type="text" inputMode="numeric" placeholder="10 000" disabled={disabled}
              value={amount} onChange={(event) => { setAmount(event.target.value); setError(''); setStatus('') }}
              aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} />
            <FieldError id={`${id}-error`} message={error} />
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={disabled}>Сохранить</Button>
              <Button type="button" variant="outline" disabled={disabled || limit === null} onClick={() => updateLimit(null)}>Убрать лимит</Button>
            </div>
            </fieldset>
          </form>
          <p role="status" className="text-sm text-primary empty:hidden">{status}</p>
        </CardContent>
      </Card>
    </article>
  )
}

export default BudgetCard
