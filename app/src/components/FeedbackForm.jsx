import { useLayoutEffect, useRef, useState } from 'react'
import { Button } from './ui/button.jsx'
import { Card, CardContent } from './ui/card.jsx'
import { Input } from './ui/input.jsx'
import { Label } from './ui/label.jsx'
import FieldError from './FieldError.jsx'
import { feedbackNameError, feedbackEmailError, feedbackPhoneError, feedbackMessageError } from '../lib/feedback.js'

const fields = [
  { name: 'name', label: 'Имя', type: 'text', autoComplete: 'name', validate: feedbackNameError },
  { name: 'email', label: 'E-mail', type: 'email', autoComplete: 'email', validate: feedbackEmailError },
  { name: 'phone', label: 'Номер', type: 'tel', autoComplete: 'tel', validate: feedbackPhoneError },
  { name: 'message', label: 'Сообщение', validate: feedbackMessageError },
]
const emptyFields = { name: '', email: '', phone: '', message: '' }

// Проверяет локальную обратную связь без сохранения и передачи личных данных.
function FeedbackForm() {
  const [values, setValues] = useState(emptyFields)
  const [errors, setErrors] = useState({})
  const [status, setStatus] = useState('')
  const phoneRef = useRef(null)
  const selectionRef = useRef(null)

  // Возвращает курсор на прежнее место с учётом добавленного плюса.
  useLayoutEffect(() => {
    if (selectionRef.current) {
      phoneRef.current.setSelectionRange(...selectionRef.current)
      selectionRef.current = null
    }
  }, [values.phone])

  // Обновляет поле, добавляет плюс к цифрам номера и проверяет только это поле.
  function changeField(event, field) {
    const input = event.currentTarget
    let value = input.value
    if (!event.nativeEvent.isComposing && field.name === 'phone' && /^[0-9]{1,12}$/.test(value)) {
      value = `+${value}`
      if (input.selectionStart !== null) selectionRef.current = [input.selectionStart + 1, input.selectionEnd + 1, input.selectionDirection]
    }
    setValues((previous) => ({ ...previous, [field.name]: value }))
    setStatus('')
    if (!event.nativeEvent.isComposing) setErrors((previous) => ({ ...previous, [field.name]: field.validate(value.trim()) }))
  }

  // Проверяет все поля и показывает подтверждение только при допустимом вводе.
  function handleSubmit(event) {
    event.preventDefault()
    const nextErrors = Object.fromEntries(fields.map((field) => [field.name, field.validate(values[field.name].trim())]))
    setErrors(nextErrors)
    setStatus('')
    const firstInvalid = fields.find((field) => nextErrors[field.name] !== '')
    if (firstInvalid) event.currentTarget.elements.namedItem(firstInvalid.name).focus()
    else {
      setValues(emptyFields)
      setStatus('Спасибо, сообщение получено')
    }
  }

  return (
    <section aria-labelledby="feedback-heading" className="min-w-0">
      <Card>
        <CardContent className="grid gap-4">
          <h2 id="feedback-heading" className="text-xl font-semibold">Обратная связь</h2>
          <form id="feedback-form" noValidate onSubmit={handleSubmit} className="grid gap-4">
            {fields.map((field) => (
              <div key={field.name} className="grid min-w-0 gap-2">
                <Label htmlFor={`feedback-${field.name}`}>{field.label}</Label>
                {field.name === 'message' ? (
                  <textarea id={`feedback-${field.name}`} name={field.name} rows="4" value={values[field.name]}
                    onChange={(event) => changeField(event, field)} onCompositionEnd={(event) => changeField(event, field)}
                    aria-invalid={Boolean(errors[field.name])} aria-describedby={errors[field.name] ? `feedback-${field.name}-error` : undefined}
                    className="min-h-11 w-full min-w-0 resize-y rounded-lg border border-input bg-white px-3 py-2 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive" />
                ) : (
                  <Input id={`feedback-${field.name}`} name={field.name} type={field.type} autoComplete={field.autoComplete}
                    ref={field.name === 'phone' ? phoneRef : undefined} value={values[field.name]}
                    onChange={(event) => changeField(event, field)} onCompositionEnd={(event) => changeField(event, field)}
                    aria-invalid={Boolean(errors[field.name])} aria-describedby={errors[field.name] ? `feedback-${field.name}-error` : undefined} />
                )}
                <FieldError id={`feedback-${field.name}-error`} message={errors[field.name]} />
              </div>
            ))}
            <Button type="submit" className="w-fit">Отправить</Button>
          </form>
          <p id="feedback-status" role="status" className="text-sm text-primary empty:hidden">{status}</p>
        </CardContent>
      </Card>
    </section>
  )
}

export default FeedbackForm
