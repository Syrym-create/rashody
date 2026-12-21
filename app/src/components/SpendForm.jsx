import { useState } from 'react'

// Показывает управляемые поля и передаёт проверенную трату в App.
function SpendForm({ onAdd }) {
  const [category, setCategory] = useState('')
  const [amount, setAmount] = useState('')
  const [comment, setComment] = useState('')
  const [errors, setErrors] = useState({})
  const fieldClass = 'mt-3 min-h-11 w-full min-w-0 rounded-lg border border-gray-200 bg-white px-4 py-2 text-base text-gray-900'

  // Проверяет поля, добавляет трату с сегодняшней датой и очищает форму.
  function handleSubmit(event) {
    event.preventDefault()
    const trimmedCategory = category.trim()
    const trimmedAmount = amount.trim()
    const numericAmount = Number(trimmedAmount)
    const nextErrors = {}

    if (trimmedCategory === '') {
      nextErrors.category = 'Введите категорию.'
    }
    if (trimmedAmount === '' || Number.isNaN(numericAmount) || !Number.isSafeInteger(numericAmount) || numericAmount <= 0) {
      nextErrors.amount = 'Введите целую сумму больше нуля.'
    }

    setErrors(nextErrors)
    if (nextErrors.category) {
      event.currentTarget.elements.namedItem('category').focus()
    } else if (nextErrors.amount) {
      event.currentTarget.elements.namedItem('amount').focus()
    } else {
      const today = new Date()
      const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
      onAdd({ category: trimmedCategory, amount: numericAmount, comment: comment.trim(), date })
      setCategory('')
      setAmount('')
      setComment('')
    }
  }

  return (
    <section className="mb-6 rounded-2xl border border-gray-200 bg-white p-5" aria-labelledby="add-spend-heading">
      <h2 id="add-spend-heading" className="mb-4 text-lg font-semibold text-gray-900">Добавить трату</h2>
      <form className="grid grid-cols-1 gap-4" onSubmit={handleSubmit} noValidate>
        <label className="min-w-0 text-sm text-gray-700" htmlFor="spend-category">
          Категория
          <input id="spend-category" name="category" type="text" className={fieldClass}
            value={category} onChange={(event) => setCategory(event.target.value)}
            aria-invalid={Boolean(errors.category)} aria-describedby={errors.category ? 'category-error' : undefined} />
          {errors.category && <span id="category-error" className="mt-3 block text-sm text-burgundy" role="alert">{errors.category}</span>}
        </label>
        <label className="min-w-0 text-sm text-gray-700" htmlFor="spend-amount">
          Сумма, ₸
          <input id="spend-amount" name="amount" type="number" min="1" step="1" inputMode="numeric" className={fieldClass}
            value={amount} onChange={(event) => setAmount(event.target.value)}
            aria-invalid={Boolean(errors.amount)} aria-describedby={errors.amount ? 'amount-error' : undefined} />
          {errors.amount && <span id="amount-error" className="mt-3 block text-sm text-burgundy" role="alert">{errors.amount}</span>}
        </label>
        <label className="min-w-0 text-sm text-gray-700" htmlFor="spend-comment">
          Комментарий (необязательно)
          <input id="spend-comment" name="comment" type="text" className={fieldClass}
            value={comment} onChange={(event) => setComment(event.target.value)} />
        </label>
        <button type="submit" className="min-h-11 rounded-lg bg-burgundy px-4 py-2 text-base font-semibold text-white">
          Добавить
        </button>
      </form>
    </section>
  )
}

export default SpendForm
