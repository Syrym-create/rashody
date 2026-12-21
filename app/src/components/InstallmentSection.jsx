import { useRef, useState } from 'react'
import { Button } from './ui/button.jsx'
import { Card, CardContent } from './ui/card.jsx'
import { Input } from './ui/input.jsx'
import { Label } from './ui/label.jsx'
import FieldError from './FieldError.jsx'
import { formatMoney, localDate, parseAmount, totals } from '../lib/expenses.js'

// Управляет одним платежом рассрочки текущего месяца без создания повторов.
function InstallmentSection({ month, entry, expenses, onSave, disabled, storageError }) {
  const [amount, setAmount] = useState(entry ? formatMoney(entry.amount, 'KZT').replace(/ ₸$/, '') : '')
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [saving, setSaving] = useState(false)
  const savingRef = useRef(false)
  const inputRef = useRef(null)

  // Проверяет месяц и сохраняет замену или удаление текущего платежа.
  async function updateInstallment(nextAmount) {
    if (savingRef.current) return
    setStatus('')
    if (localDate().slice(0, 7) !== month) {
      setError('Начался новый месяц. Укажите платёж заново.')
    } else {
      savingRef.current = true
      setSaving(true)
      try {
        if (await onSave(month, nextAmount)) {
          setAmount(nextAmount === null ? '' : formatMoney(nextAmount, 'KZT').replace(/ ₸$/, ''))
          setError('')
          setStatus(nextAmount === null ? 'Рассрочка убрана' : 'Платёж сохранён')
        }
      } finally {
        savingRef.current = false
        setSaving(false)
      }
    }
  }

  // Проверяет положительную сумму и переполнение с исключением прежнего платежа.
  function handleSubmit(event) {
    event.preventDefault()
    if (savingRef.current) return
    const nextAmount = parseAmount(amount, 'KZT')
    const previousTotal = totals(expenses.filter((expense) => !(expense.installment && expense.month === month))).KZT
    const message = nextAmount === null ? 'Введите положительную сумму в целых тенге, например 15 000.'
      : !Number.isSafeInteger(previousTotal + nextAmount) ? 'Сумма слишком велика для точного расчёта итога.' : ''
    setStatus('')
    setError(message)
    if (message) inputRef.current.focus()
    else updateInstallment(nextAmount)
  }

  return (
    <section aria-labelledby="installment-heading" className="min-w-0">
      <Card>
        <CardContent className="grid gap-4">
          <h2 id="installment-heading" className="text-xl font-semibold">Рассрочка</h2>
          <p className="text-sm text-muted-foreground">Платёж за текущий месяц входит в общий итог и бюджет.</p>
          <p id="installment-saved" aria-live="polite" className="font-semibold text-primary">{entry ? formatMoney(entry.amount, 'KZT') : 'Не задана'}</p>
          {storageError && <p role="alert" className="text-sm text-destructive">{storageError}</p>}
          <form id="installment-form" onSubmit={handleSubmit} noValidate className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end">
            <fieldset className="contents" disabled={disabled || saving}>
            <div className="grid min-w-0 gap-2">
              <Label htmlFor="installment-amount">Платёж за месяц, ₸</Label>
              <Input ref={inputRef} id="installment-amount" type="text" inputMode="numeric" placeholder="15 000" disabled={disabled}
                value={amount} onChange={(event) => { setAmount(event.target.value); setError(''); setStatus('') }}
                aria-invalid={Boolean(error)} aria-describedby={error ? 'installment-error' : undefined} />
            </div>
            <Button type="submit" disabled={disabled}>Сохранить</Button>
            <Button id="remove-installment" type="button" variant="outline" disabled={disabled || !entry} onClick={() => updateInstallment(null)}>Убрать</Button>
            </fieldset>
          </form>
          <FieldError id="installment-error" message={error} />
          <p id="installment-status" role="status" className="text-sm text-primary empty:hidden">{status}</p>
        </CardContent>
      </Card>
    </section>
  )
}

export default InstallmentSection
