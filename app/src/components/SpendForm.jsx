import { useLayoutEffect, useRef, useState } from 'react'
import { Button } from './ui/button.jsx'
import { Input } from './ui/input.jsx'
import { Label } from './ui/label.jsx'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog.jsx'
import FieldError from './FieldError.jsx'
import { formatMoney, parseAmount, totals, validDate } from '../lib/expenses.js'

const fieldClass = 'min-h-11 w-full min-w-0 rounded-lg border border-input bg-white px-3 py-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive'

// Показывает диалог с управляемой формой и сохраняет настройки между открытиями.
function SpendForm({ categories, expenses, onSave, onAddCategory, disabled, storageError, open, onOpenChange, editingExpense, defaults, returnFocus }) {
  const [fields, setFields] = useState(() => editingExpense ? {
    amount: formatMoney(editingExpense.amount, editingExpense.currency).replace(/ [₸$]$/, ''),
    currency: editingExpense.currency, category: editingExpense.category,
    date: editingExpense.date, comment: editingExpense.comment,
  } : { ...defaults, amount: '', comment: '' })
  const [errors, setErrors] = useState({})
  const [categoryOpen, setCategoryOpen] = useState(false)
  const [newCategory, setNewCategory] = useState('')
  const [categoryStatus, setCategoryStatus] = useState('')
  const [saving, setSaving] = useState(false)
  const savingRef = useRef(false)
  const amountRef = useRef(null)
  const categoryRef = useRef(null)
  const newCategoryRef = useRef(null)
  const focusCategoryRef = useRef(false)

  // Возвращает фокус к выбранной категории после завершения записи.
  useLayoutEffect(() => {
    if (!saving && focusCategoryRef.current) {
      focusCategoryRef.current = false
      categoryRef.current?.focus()
    }
  }, [saving])

  // Обновляет одно поле и убирает его прежнюю ошибку.
  function changeField(event) {
    const { name, value } = event.target
    setFields({ ...fields, [name]: value })
    setErrors({ ...errors, [name]: '', ...(name === 'currency' ? { amount: '' } : {}) })
  }

  // Проверяет поля и передаёт трату на сохранение без закрытия при ошибке.
  async function handleSubmit(event) {
    event.preventDefault()
    if (savingRef.current) return
    const form = event.currentTarget
    const amount = parseAmount(fields.amount, fields.currency)
    const nextErrors = {}
    if (amount === null) {
      nextErrors.amount = fields.currency === 'USD'
        ? 'Введите положительную сумму в долларах, не более двух знаков после запятой.'
        : 'Введите положительную сумму в целых тенге, например 5 000.'
    } else if (!Number.isSafeInteger(totals(expenses.filter((expense) => expense.installment || expense.id !== editingExpense?.id))[fields.currency] + amount)) {
      nextErrors.amount = 'Сумма слишком велика для точного расчёта итога.'
    }
    if (!['KZT', 'USD'].includes(fields.currency)) nextErrors.currency = 'Выберите валюту.'
    if (!categories.includes(fields.category)) nextErrors.category = 'Выберите категорию.'
    if (!validDate(fields.date)) nextErrors.date = 'Укажите корректную дату.'
    setErrors(nextErrors)
    const firstInvalid = ['amount', 'currency', 'category', 'date'].find((name) => nextErrors[name])
    if (firstInvalid) {
      form.elements.namedItem(firstInvalid).focus()
    } else {
      savingRef.current = true
      setSaving(true)
      try {
        if (await onSave({ ...fields, amount, comment: fields.comment.trim() })) {
          setFields({ ...fields, amount: '', comment: '' })
          onOpenChange(false)
        }
      } finally {
        savingRef.current = false
        setSaving(false)
      }
    }
  }

  // Создаёт категорию или выбирает существующую, не отправляя форму траты.
  async function saveCategory() {
    if (savingRef.current) return
    const name = newCategory.trim()
    setCategoryStatus('')
    if (name === '') {
      setErrors({ ...errors, newCategory: 'Введите название категории.' })
      newCategoryRef.current.focus()
    } else {
      savingRef.current = true
      setSaving(true)
      try {
        const saved = await onAddCategory(name)
        if (saved !== null) {
          setFields({ ...fields, category: saved })
          setErrors({ ...errors, newCategory: '', category: '' })
          setNewCategory('')
          setCategoryOpen(false)
          setCategoryStatus('Категория выбрана')
          focusCategoryRef.current = true
        }
      } finally {
        savingRef.current = false
        setSaving(false)
      }
    }
  }

  // Сохраняет категорию по Enter, не добавляя незавершённую трату.
  function handleCategoryKey(event) {
    if (event.key === 'Enter') {
      event.preventDefault()
      saveCategory()
    }
  }

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => { if (!savingRef.current) onOpenChange(nextOpen) }}>
      <DialogContent initialFocus={amountRef} finalFocus={returnFocus} className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader className="pr-12">
          <DialogTitle className="text-xl font-semibold">{editingExpense ? 'Изменить трату' : 'Добавить трату'}</DialogTitle>
          <DialogDescription>Запишите сумму, категорию и дату.</DialogDescription>
        </DialogHeader>
        {storageError && <p role="alert" className="text-sm text-destructive">{storageError}</p>}
        <form onSubmit={handleSubmit} noValidate className="grid min-w-0 gap-4">
          <fieldset className="contents" disabled={disabled || saving}>
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_5rem] gap-3">
            <div className="grid min-w-0 content-start gap-2">
              <Label htmlFor="spend-amount">Сумма</Label>
              <Input ref={amountRef} id="spend-amount" name="amount" type="text" required
                inputMode={fields.currency === 'USD' ? 'decimal' : 'numeric'} placeholder={fields.currency === 'USD' ? '12,50' : '5 000'}
                value={fields.amount} onChange={changeField} aria-invalid={Boolean(errors.amount)} aria-describedby={errors.amount ? 'amount-error' : undefined} />
              <FieldError id="amount-error" message={errors.amount} />
            </div>
            <div className="grid min-w-0 content-start gap-2">
              <Label htmlFor="spend-currency">Валюта</Label>
              <select id="spend-currency" name="currency" className={fieldClass} value={fields.currency} onChange={changeField}
                aria-invalid={Boolean(errors.currency)} aria-describedby={errors.currency ? 'currency-error' : undefined}>
                <option value="KZT" aria-label="Тенге">₸</option>
                <option value="USD" aria-label="Доллары США">$</option>
              </select>
              <FieldError id="currency-error" message={errors.currency} />
            </div>
          </div>
          <div className="grid min-w-0 gap-2">
            <Label htmlFor="spend-category">Категория</Label>
            <select ref={categoryRef} id="spend-category" name="category" required className={fieldClass} value={fields.category} onChange={changeField}
              aria-invalid={Boolean(errors.category)} aria-describedby={errors.category ? 'category-error' : undefined}>
              {categories.map((category) => <option key={category} value={category}>{category}</option>)}
            </select>
            <FieldError id="category-error" message={errors.category} />
            <Button type="button" variant="ghost" className="w-fit max-w-full justify-start whitespace-normal text-left text-primary"
              aria-expanded={categoryOpen} aria-controls="category-entry" onClick={() => setCategoryOpen(!categoryOpen)}>Добавить категорию</Button>
            {categoryOpen && (
              <div id="category-entry" className="grid min-w-0 gap-3 rounded-lg bg-muted p-3">
                <Label htmlFor="new-category">Название категории</Label>
                <Input ref={newCategoryRef} id="new-category" type="text" value={newCategory} onKeyDown={handleCategoryKey}
                  onChange={(event) => { setNewCategory(event.target.value); setErrors({ ...errors, newCategory: '' }) }}
                  aria-invalid={Boolean(errors.newCategory)} aria-describedby={errors.newCategory ? 'new-category-error' : undefined} />
                <FieldError id="new-category-error" message={errors.newCategory} />
                <Button type="button" variant="outline" className="w-full whitespace-normal" onClick={saveCategory}>Сохранить категорию</Button>
              </div>
            )}
            <p role="status" className="text-sm text-primary empty:hidden">{categoryStatus}</p>
          </div>
          <div className="grid min-w-0 gap-2">
            <Label htmlFor="spend-date">Дата</Label>
            <Input id="spend-date" name="date" type="date" required value={fields.date} onChange={changeField}
              aria-invalid={Boolean(errors.date)} aria-describedby={errors.date ? 'date-error' : undefined} />
            <FieldError id="date-error" message={errors.date} />
          </div>
          <div className="grid min-w-0 gap-2">
            <Label htmlFor="spend-comment" className="flex-wrap leading-snug">Комментарий <span className="font-normal text-muted-foreground">необязательно</span></Label>
            <textarea id="spend-comment" name="comment" rows="2" className={`${fieldClass} resize-y`} placeholder="На что потратили?"
              value={fields.comment} onChange={changeField} />
          </div>
          <div className="grid grid-cols-1 gap-2 border-t border-border pt-4 sm:flex sm:justify-end">
            <DialogClose render={<Button type="button" variant="outline" />}>Отмена</DialogClose>
            <Button type="submit" disabled={disabled}>{editingExpense ? 'Сохранить' : 'Добавить'}</Button>
          </div>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export default SpendForm
