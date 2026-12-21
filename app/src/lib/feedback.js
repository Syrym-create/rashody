// Проверяет обязательность, длину и буквы в имени.
export function feedbackNameError(value) {
  if (value === "") {
    return "Введите имя.";
  } else if ([...value].length > 80) {
    return "Имя — не более 80 символов.";
  } else if (!/^\p{L}+$/u.test(value)) {
    return "Имя должно содержать только буквы.";
  }
  return "";
}

// Проверяет обязательность адреса почты, пробелы и формат домена.
export function feedbackEmailError(value) {
  if (value === "") {
    return "Введите e-mail.";
  } else if (/\s/u.test(value)) {
    return "E-mail не должен содержать пробелы.";
  }
  const parts = value.split("@");
  const localPart = parts[0];
  const domain = parts[1] || "";
  const localPattern = /^[a-z0-9!#$%&'*+\-/=?^_`{|}~]+(?:\.[a-z0-9!#$%&'*+\-/=?^_`{|}~]+)*$/i;
  const domainPattern = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i;
  if (parts.length !== 2 || !localPattern.test(localPart) || !domainPattern.test(domain)) {
    return "Введите e-mail в формате test@example.com.";
  }
  return "";
}

// Проверяет обязательность номера, количество цифр и ведущий плюс.
export function feedbackPhoneError(value) {
  if (value === "") {
    return "Введите номер телефона.";
  } else if (value.replace(/[^0-9]/g, "").length > 12) {
    return "Номер — не более 12 цифр.";
  } else if (!/^\+[0-9]{1,12}$/.test(value)) {
    return "Введите номер: + и до 12 цифр.";
  }
  return "";
}

// Проверяет длину необязательного сообщения.
export function feedbackMessageError(value) {
  if ([...value].length > 250) {
    return "Сообщение — не более 250 символов.";
  }
  return "";
}

