// Показывает текст ошибки рядом с соответствующим полем формы.
function FieldError({ id, message }) {
  return message ? <p id={id} role="alert" className="text-sm leading-relaxed text-destructive [overflow-wrap:anywhere]">{message}</p> : null
}

export default FieldError
