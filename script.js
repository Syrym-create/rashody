"use strict";

const STORAGE_KEY = "rashody";
const initialCategories = ["Еда", "Транспорт", "Дом"];
const byId = (id) => document.getElementById(id);
const expenseForm = byId("expense-form");
let data = { categories: [...initialCategories], expenses: [] };
let storageBlocked = false;
let budgetMonth = "";
let installmentMonth = "";
let editingExpense = null;

function allExpenses(source = data) {
  return [...(source.installments || []).map((entry) => ({
    amount: entry.amount, currency: "KZT", category: "Рассрочка", date: entry.date, comment: "", installment: true
  })), ...source.expenses];
}

function localDate(date = new Date()) {
  return `${String(date.getFullYear()).padStart(4, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function validDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && value.slice(0, 4) !== "0000" &&
    localDate(new Date(`${value}T12:00:00`)) === value;
}

function money(amount, currency) {
  const digits = String(amount).padStart(currency === "USD" ? 3 : 1, "0");
  const whole = currency === "USD" ? digits.slice(0, -2) : digits;
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return currency === "USD" ? `${grouped},${digits.slice(-2)} $` : `${grouped} ₸`;
}

function parseAmount(value, currency) {
  const raw = value.trim().replace(/[ \u00a0\u202f]/g, "");
  if (!(currency === "USD" ? /^\d+([.,]\d{1,2})?$/ : /^\d+$/).test(raw)) return null;
  const [whole, fraction = ""] = raw.split(/[.,]/);
  const amount = Number(currency === "USD" ? whole + fraction.padEnd(2, "0") : whole);
  return Number.isSafeInteger(amount) && amount > 0 ? amount : null;
}

function totals(expenses) {
  return expenses.reduce((sum, expense) => {
    sum[expense.currency] += expense.amount;
    return sum;
  }, { KZT: 0, USD: 0 });
}

function renderTotals(prefix, expenses) {
  const sum = totals(expenses);
  byId(`${prefix}-total`).textContent = money(sum.KZT, "KZT");
  byId(`${prefix}-total-usd`).textContent = money(sum.USD, "USD");
}

function fieldError(id, message) {
  const field = byId(id);
  field.setAttribute("aria-invalid", String(Boolean(message)));
  byId(`${id}-error`).textContent = message;
  byId(`${id}-error`).hidden = !message;
}

function save(next) {
  if (storageBlocked) return false;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    data = next;
    byId("storage-error").hidden = true;
    return true;
  } catch {
    byId("storage-error").textContent = "Не удалось сохранить данные. Проверьте свободное место и разрешение браузера на хранение данных. Введённое осталось в форме.";
    byId("storage-error").hidden = false;
    return false;
  }
}

function load() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === null) return;
    const parsed = JSON.parse(saved);
    if (!parsed || !Array.isArray(parsed.categories) || !Array.isArray(parsed.expenses) ||
      !initialCategories.every((name) => parsed.categories.includes(name)) ||
      !parsed.categories.every((name) => typeof name === "string" && name.trim()) ||
      !parsed.expenses.every((expense) => expense && Number.isSafeInteger(expense.amount) && expense.amount > 0 &&
        parsed.categories.includes(expense.category) && typeof expense.date === "string" && validDate(expense.date) &&
        typeof expense.comment === "string" && (expense.currency === undefined || ["KZT", "USD"].includes(expense.currency)))) {
      throw new Error("Invalid saved data");
    }
    parsed.expenses = parsed.expenses.map((expense) => ({ ...expense, currency: expense.currency === undefined ? "KZT" : expense.currency }));
    if (parsed.installments !== undefined && (!Array.isArray(parsed.installments) ||
      !parsed.installments.every((entry, index, entries) => entry &&
        typeof entry.month === "string" && validDate(`${entry.month}-01`) &&
        typeof entry.date === "string" && validDate(entry.date) && entry.date.slice(0, 7) === entry.month &&
        Number.isSafeInteger(entry.amount) && entry.amount > 0 &&
        !entries.slice(0, index).some((other) => other.month === entry.month)))) {
      throw new Error("Invalid saved installments");
    }
    if (!Object.values(totals(allExpenses(parsed))).every(Number.isSafeInteger)) throw new Error("Invalid saved total");
    if (parsed.budgets !== undefined && (!Array.isArray(parsed.budgets) ||
      !parsed.budgets.every((entry, index, entries) => entry &&
        typeof entry.month === "string" && validDate(`${entry.month}-01`) &&
        parsed.categories.includes(entry.category) && Number.isSafeInteger(entry.amount) && entry.amount > 0 &&
        !entries.slice(0, index).some((other) => other.month === entry.month && other.category === entry.category)) ||
      !parsed.budgets.every((entry) => Number.isSafeInteger(parsed.budgets
        .filter((other) => other.month === entry.month).reduce((sum, other) => sum + other.amount, 0))))) {
      throw new Error("Invalid saved budgets");
    }
    data = parsed;
    storageBlocked = false;
  } catch {
    storageBlocked = true;
    byId("storage-error").textContent = "Не удалось прочитать сохранённые данные. Они не изменены. Добавление недоступно: проверьте разрешение браузера на хранение данных или восстановите сохранённые записи.";
    byId("storage-error").hidden = false;
    expenseForm.querySelectorAll("input, select, textarea, button").forEach((field) => { field.disabled = true; });
    byId("budget-categories").querySelectorAll("input, button").forEach((field) => { field.disabled = true; });
  }
}

function renderCategories(selected = byId("category").value) {
  byId("category").replaceChildren(...data.categories.map((name) => new Option(name, name)));
  byId("category").value = data.categories.includes(selected) ? selected : data.categories[0];
}

function render() {
  byId("export-excel").disabled = storageBlocked;
  byId("export-status").textContent = "";
  const today = localDate();
  const combined = allExpenses();
  byId("month-label").textContent = new Date().toLocaleDateString("ru-RU", { month: "long", year: "numeric" });
  renderTotals("month", combined.filter((expense) => expense.date.slice(0, 7) === today.slice(0, 7)));
  renderInstallment();
  renderBudget();

  const from = byId("period-from").value;
  const to = byId("period-to").value;
  const invalidFrom = Boolean(from) && !validDate(from);
  const invalidTo = Boolean(to) && !validDate(to);
  const reversed = from && to && from > to;
  const invalidPeriod = invalidFrom || invalidTo || reversed;
  byId("period-error").textContent = reversed ? "Дата «С» должна быть не позже даты «По»." : "Укажите корректные даты периода.";
  byId("period-error").hidden = !invalidPeriod;
  byId("period-from").setAttribute("aria-invalid", String(Boolean(invalidFrom || reversed)));
  byId("period-to").setAttribute("aria-invalid", String(Boolean(invalidTo || reversed)));
  byId("period-summary").hidden = invalidPeriod || !(from || to);

  const expenses = combined.filter((expense) => invalidPeriod ||
    ((!from || expense.date >= from) && (!to || expense.date <= to)))
    .sort((a, b) => b.date.localeCompare(a.date));
  renderTotals("period", expenses);
  byId("empty-state").hidden = expenses.length > 0;
  byId("empty-state").textContent = combined.length ? "За этот период трат нет" : "Пока нет трат";
  byId("expense-list").replaceChildren(...expenses.map((expense) => {
    const item = document.createElement("li");
    item.className = "expense";
    const category = document.createElement("p");
    category.className = "expense-category";
    category.textContent = expense.category;
    const amount = document.createElement("p");
    amount.className = "expense-amount";
    amount.textContent = money(expense.amount, expense.currency);
    const date = document.createElement("time");
    date.className = "expense-date";
    date.dateTime = expense.date;
    date.textContent = expense.date.split("-").reverse().join(".");
    item.append(category, amount, date);
    if (expense.comment) {
      const comment = document.createElement("p");
      comment.className = "expense-comment";
      comment.textContent = expense.comment;
      item.append(comment);
    }
    if (!expense.installment) {
      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "secondary expense-edit";
      edit.textContent = "Изменить";
      edit.setAttribute("aria-label", `Изменить трату: ${expense.category}, ${money(expense.amount, expense.currency)}, ${date.textContent}`);
      edit.disabled = storageBlocked;
      edit.addEventListener("click", () => startExpenseEdit(expense));
      item.append(edit);
    }
    return item;
  }));
}

function clearExpenseErrors() {
  ["amount", "currency", "category", "date", "new-category"].forEach((id) => fieldError(id, ""));
}

function startExpenseEdit(expense) {
  if (storageBlocked || !data.expenses.includes(expense)) return;
  editingExpense = expense;
  byId("entry-heading").textContent = "Изменить трату";
  byId("save-expense").textContent = "Сохранить";
  byId("cancel-edit").hidden = false;
  byId("currency").value = expense.currency;
  byId("currency").dispatchEvent(new Event("change"));
  byId("amount").value = money(expense.amount, expense.currency).replace(/ [₸$]$/, "");
  byId("category").value = expense.category;
  byId("date").value = expense.date;
  byId("comment").value = expense.comment;
  byId("save-status").textContent = "";
  clearExpenseErrors();
  byId("entry-heading").scrollIntoView({ block: "start" });
  byId("amount").focus({ preventScroll: true });
}

function endExpenseEdit() {
  editingExpense = null;
  byId("entry-heading").textContent = "Добавить трату";
  byId("save-expense").textContent = "Добавить";
  byId("cancel-edit").hidden = true;
  byId("amount").value = "";
  byId("comment").value = "";
  clearExpenseErrors();
}

byId("cancel-edit").addEventListener("click", () => {
  endExpenseEdit();
  byId("save-status").textContent = "";
  byId("amount").focus();
});

expenseForm.addEventListener("submit", (event) => {
  event.preventDefault();
  byId("save-status").textContent = "";
  const wasEditing = editingExpense !== null;
  if (wasEditing && !data.expenses.includes(editingExpense)) {
    byId("save-status").textContent = "Запись больше недоступна. Откройте её заново из списка.";
    return;
  }
  const currency = byId("currency").value;
  const amount = parseAmount(byId("amount").value, currency);
  const category = byId("category").value;
  const date = byId("date").value;
  const amountError = amount === null
    ? currency === "USD" ? "Введите положительную сумму в долларах, не более двух знаков после запятой." : "Введите положительную сумму в целых тенге, например 5 000."
    : !Number.isSafeInteger(totals(allExpenses().filter((expense) => expense !== editingExpense))[currency] + amount)
      ? "Сумма слишком велика для точного расчёта итога." : "";
  fieldError("amount", amountError);
  fieldError("currency", ["KZT", "USD"].includes(currency) ? "" : "Выберите валюту.");
  fieldError("category", data.categories.includes(category) ? "" : "Выберите категорию.");
  fieldError("date", validDate(date) ? "" : "Укажите корректную дату.");
  const firstInvalid = expenseForm.querySelector('[aria-invalid="true"]:not(#new-category)');
  if (firstInvalid) {
    firstInvalid.focus();
    return;
  }
  const expense = { ...editingExpense, amount, currency, category, date, comment: byId("comment").value.trim() };
  const expenses = wasEditing
    ? data.expenses.map((item) => item === editingExpense ? expense : item)
    : [expense, ...data.expenses];
  if (!save({ ...data, expenses })) return;
  if (wasEditing) endExpenseEdit();
  else {
    byId("amount").value = "";
    byId("comment").value = "";
  }
  render();
  byId("save-status").textContent = wasEditing ? "Трата изменена" : "Трата добавлена";
  byId("amount").focus();
});

byId("currency").addEventListener("change", () => {
  byId("amount").inputMode = byId("currency").value === "USD" ? "decimal" : "numeric";
  byId("amount").placeholder = byId("currency").value === "USD" ? "12,50" : "5 000";
  fieldError("amount", "");
  fieldError("currency", "");
});

byId("save-category").addEventListener("click", () => {
  const name = byId("new-category").value.trim();
  fieldError("new-category", name ? "" : "Введите название категории.");
  if (!name) {
    byId("new-category").focus();
    return;
  }
  const existing = data.categories.find((category) => category.toLocaleLowerCase("ru-RU") === name.toLocaleLowerCase("ru-RU"));
  if (!existing && !save({ ...data, categories: [...data.categories, name] })) return;
  renderCategories(existing || name);
  renderBudget();
  fieldError("category", "");
  byId("new-category").value = "";
  byId("category-details").open = false;
  byId("category").focus();
});

byId("new-category").addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    byId("save-category").click();
  }
});

byId("period-from").addEventListener("change", render);
byId("period-to").addEventListener("change", render);
byId("reset-period").addEventListener("click", () => {
  byId("period-from").value = "";
  byId("period-to").value = "";
  render();
});

document.querySelectorAll("[data-days]").forEach((button) => {
  button.addEventListener("click", () => {
    const end = new Date();
    const start = new Date(end);
    start.setDate(start.getDate() - Number(button.dataset.days) + 1);
    byId("period-from").value = localDate(start);
    byId("period-to").value = localDate(end);
    render();
  });
});

// XLSX — ZIP с XML-файлами. Записываем без сжатия, без библиотек и сетевых запросов.
function excelArchive(files) {
  const encoder = new TextEncoder();
  const parts = [], directory = [];
  let offset = 0, directorySize = 0;
  const crcTable = Array.from({ length: 256 }, (_, index) => {
    let value = index;
    for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0);
    return value >>> 0;
  });
  for (const [filename, content] of files) {
    const name = encoder.encode(filename), bytes = encoder.encode(content);
    if (offset + 30 + name.length + bytes.length > 0xffffffff) throw new Error("Файл слишком велик для выгрузки.");
    let crc = 0xffffffff;
    for (const byte of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
    crc = (crc ^ 0xffffffff) >>> 0;
    const header = new Uint8Array(30 + name.length);
    const local = new DataView(header.buffer);
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true);
    local.setUint16(12, 0x0021, true); // 1 января 1980 — допустимая дата ZIP.
    local.setUint32(14, crc, true);
    local.setUint32(18, bytes.length, true);
    local.setUint32(22, bytes.length, true);
    local.setUint16(26, name.length, true);
    header.set(name, 30);
    const entry = new Uint8Array(46 + name.length);
    const central = new DataView(entry.buffer);
    central.setUint32(0, 0x02014b50, true);
    central.setUint16(4, 20, true);
    central.setUint16(6, 20, true);
    central.setUint16(8, 0x0800, true);
    central.setUint16(14, 0x0021, true);
    central.setUint32(16, crc, true);
    central.setUint32(20, bytes.length, true);
    central.setUint32(24, bytes.length, true);
    central.setUint16(28, name.length, true);
    central.setUint32(42, offset, true);
    entry.set(name, 46);
    parts.push(header, bytes);
    directory.push(entry);
    directorySize += entry.length;
    offset += header.length + bytes.length;
  }
  if (offset + directorySize + 22 > 0xffffffff) throw new Error("Файл слишком велик для выгрузки.");
  const end = new Uint8Array(22);
  const view = new DataView(end.buffer);
  view.setUint32(0, 0x06054b50, true);
  view.setUint16(8, files.length, true);
  view.setUint16(10, files.length, true);
  view.setUint32(12, directorySize, true);
  view.setUint32(16, offset, true);
  return new Blob([...parts, ...directory, end], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

function excelWorkbook(expenses) {
  // Резервируем строки для заголовка, итогов и пояснения о больших суммах.
  if (expenses.length > 1048571) throw new Error("Слишком много трат для одного листа Excel. Выберите меньший период.");
  const ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const declaration = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const xmlText = (value) => {
    if (value.length > 32767 || (value.match(/\n/g) || []).length > 253) {
      throw new Error("Название или комментарий слишком длинный для ячейки Excel. Выберите другой период или сократите текст.");
    }
    // Сохраняем буквальные _xHHHH_, затем кодируем недопустимые в XML символы.
    let text = value.replace(/_x[0-9a-f]{4}_/gi, (match) => `_x005F_${match.slice(1)}`);
    text = text.replace(/[\x00-\x08\x0b-\x0d\x0e-\x1f\ufffe\uffff]/g,
      (char) => `_x${char.charCodeAt(0).toString(16).padStart(4, "0").toUpperCase()}_`);
    for (const char of text) {
      const code = char.codePointAt(0);
      if (code >= 0xd800 && code <= 0xdfff) throw new Error("В тексте есть неподдерживаемый символ. Исправьте текст или выберите другой период.");
    }
    return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  };
  const textCell = (ref, value, style = 0) =>
    `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${xmlText(value)}</t></is></c>`;
  let exactText = false;
  const amountCell = (ref, amount, currency, summary = false) => {
    if (!Number.isSafeInteger(amount) || amount < 0) throw new Error("Сумма слишком велика для точной выгрузки.");
    const digits = String(amount);
    // Excel ограничивает числовую точность 15 значащими цифрами.
    if (digits.length > 15) {
      exactText = true;
      return textCell(ref, money(amount, currency), summary ? 4 : 0);
    }
    const cents = digits.padStart(3, "0");
    const value = currency === "USD" ? `${cents.slice(0, -2)}.${cents.slice(-2)}` : digits;
    const style = (currency === "USD" ? 3 : 2) + (summary ? 3 : 0);
    return `<c r="${ref}" s="${style}"><v>${value}</v></c>`;
  };
  const rows = [`<row r="1">${["Дата", "Категория", "Сумма", "Валюта", "Комментарий"]
    .map((label, index) => textCell(`${"ABCDE"[index]}1`, label, 1)).join("")}</row>`];
  expenses.forEach((expense, index) => {
    const row = index + 2;
    rows.push(`<row r="${row}">${textCell(`A${row}`, expense.date.split("-").reverse().join("."))}${textCell(`B${row}`, expense.category)}${amountCell(`C${row}`, expense.amount, expense.currency)}${textCell(`D${row}`, expense.currency === "USD" ? "$" : "₸")}${textCell(`E${row}`, expense.comment)}</row>`);
  });
  const sum = totals(expenses);
  const totalRow = expenses.length + 3;
  rows.push(`<row r="${totalRow}">${textCell(`B${totalRow}`, "Итого, ₸", 4)}${amountCell(`C${totalRow}`, sum.KZT, "KZT", true)}</row>`);
  rows.push(`<row r="${totalRow + 1}">${textCell(`B${totalRow + 1}`, "Итого, $", 4)}${amountCell(`C${totalRow + 1}`, sum.USD, "USD", true)}</row>`);
  if (exactText) rows.push(`<row r="${totalRow + 2}" ht="45" customHeight="1">${textCell(`A${totalRow + 2}`, "Большие суммы сохранены текстом, чтобы Excel не округлял цифры. Для расчётов преобразуйте их с учётом точности Excel.")}</row>`);
  const sheet = `<worksheet xmlns="${ns}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/><cols><col min="1" max="1" width="14" customWidth="1"/><col min="2" max="2" width="26" customWidth="1"/><col min="3" max="3" width="25" customWidth="1"/><col min="4" max="4" width="10" customWidth="1"/><col min="5" max="5" width="55" customWidth="1"/></cols><sheetData>${rows.join("")}</sheetData><autoFilter ref="A1:E${expenses.length + 1}"/>${exactText ? `<mergeCells count="1"><mergeCell ref="A${totalRow + 2}:E${totalRow + 2}"/></mergeCells>` : ""}</worksheet>`;
  const formats = [
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>',
    '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>',
    ...[164, 165].map((id) => `<xf numFmtId="${id}" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"/></xf>`),
    '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>',
    ...[164, 165].map((id) => `<xf numFmtId="${id}" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"/></xf>`)
  ].join("");
  const styles = `<styleSheet xmlns="${ns}"><numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0"/><numFmt numFmtId="165" formatCode="#,##0.00"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF047857"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="7">${formats}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  return excelArchive([
    ["[Content_Types].xml", `${declaration}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`],
    ["_rels/.rels", `${declaration}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `${declaration}<workbook xmlns="${ns}" xmlns:r="${rel}"><sheets><sheet name="Расходы" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels", `${declaration}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml", declaration + styles],
    ["xl/worksheets/sheet1.xml", declaration + sheet]
  ]);
}

byId("export-excel").addEventListener("click", () => {
  const status = byId("export-status");
  status.textContent = "";
  status.className = "";
  const fail = (message) => { status.className = "error"; status.textContent = message; };
  if (storageBlocked) { fail("Выгрузка недоступна: сохранённые данные не удалось прочитать."); return; }
  const from = byId("period-from").value, to = byId("period-to").value;
  if ((from && !validDate(from)) || (to && !validDate(to)) || (from && to && from > to) ||
    byId("period-from").validity.badInput || byId("period-to").validity.badInput) {
    fail("Проверьте даты периода: дата «С» должна быть не позже даты «По».");
    return;
  }
  const expenses = allExpenses().filter((expense) => (!from || expense.date >= from) && (!to || expense.date <= to))
    .sort((a, b) => b.date.localeCompare(a.date));
  if (!expenses.length) { status.textContent = "Нет трат для выгрузки"; return; }
  let objectUrl;
  const link = document.createElement("a");
  try {
    const workbook = excelWorkbook(expenses);
    objectUrl = URL.createObjectURL(workbook);
    link.href = objectUrl;
    link.download = `rashody-${localDate()}.xlsx`;
    document.body.append(link);
    link.click();
    status.textContent = "Файл передан браузеру для скачивания";
  } catch (error) {
    const known = error instanceof Error && /^(Файл слишком|Слишком много|Название или|В тексте есть|Сумма слишком)/.test(error.message);
    fail(known ? error.message : "Не удалось подготовить файл Excel. Попробуйте ещё раз или выберите меньший период.");
  } finally {
    link.remove();
    if (objectUrl) setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
  }
});

function renderInstallment() {
  const month = localDate().slice(0, 7);
  const entry = (data.installments || []).find((item) => item.month === month);
  if (installmentMonth !== month) {
    installmentMonth = month;
    byId("installment-amount").value = entry ? String(entry.amount) : "";
    fieldError("installment-amount", "");
    byId("installment-status").textContent = "";
  }
  byId("installment-saved").textContent = entry ? money(entry.amount, "KZT") : "Не задана";
  byId("installment-form").querySelectorAll("input, button").forEach((field) => { field.disabled = storageBlocked; });
  byId("remove-installment").disabled = storageBlocked || !entry;
}

function updateInstallment(remove = false) {
  byId("installment-status").textContent = "";
  const today = localDate();
  const month = today.slice(0, 7);
  if (installmentMonth !== month) {
    render();
    byId("installment-status").textContent = "Начался новый месяц. Укажите платёж заново.";
    return;
  }
  const previous = (data.installments || []).find((entry) => entry.month === month);
  const amount = remove ? null : parseAmount(byId("installment-amount").value, "KZT");
  const installments = (data.installments || []).filter((entry) => entry.month !== month);
  if (!remove) {
    const message = amount === null ? "Введите положительную сумму в целых тенге, например 15 000."
      : !Number.isSafeInteger(totals(allExpenses({ ...data, installments })).KZT + amount)
        ? "Сумма слишком велика для точного расчёта итога." : "";
    fieldError("installment-amount", message);
    if (message) { byId("installment-amount").focus(); return; }
    installments.unshift({ month, date: previous ? previous.date : today, amount });
  }
  if (!save({ ...data, installments })) return;
  byId("installment-amount").value = remove ? "" : String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  fieldError("installment-amount", "");
  render();
  byId("installment-status").textContent = remove ? "Рассрочка убрана" : "Платёж сохранён";
}

byId("installment-form").addEventListener("submit", (event) => {
  event.preventDefault();
  updateInstallment();
});
byId("remove-installment").addEventListener("click", () => updateInstallment(true));

function budgetValues(container, limit, spent) {
  const stats = document.createElement("dl");
  stats.className = "budget-values grid-cols-1! sm:grid-cols-3!";
  for (const [label, value] of [["Лимит", limit === null ? "Не задан" : money(limit, "KZT")],
    ["Потрачено", money(spent, "KZT")], ["Осталось", limit === null ? "—" : money(limit - spent, "KZT")]]) {
    const group = document.createElement("div");
    const term = document.createElement("dt");
    term.textContent = label === "Лимит" && container.id === "budget-summary" ? "Бюджет" : label;
    const valueNode = document.createElement("dd");
    valueNode.textContent = value;
    group.append(term, valueNode);
    stats.append(group);
  }
  const warning = document.createElement("p");
  warning.className = "budget-warning";
  warning.textContent = limit === null ? (container.id === "budget-summary" ? "Бюджет не задан" : "Лимит не задан")
    : spent > limit ? `Перерасход на ${money(spent - limit, "KZT")}` : spent === limit ? "Лимит исчерпан" : "";
  container.replaceChildren(stats, warning);
}

function renderBudget() {
  const month = localDate().slice(0, 7);
  const list = byId("budget-categories");
  const changedMonth = budgetMonth !== month;
  const rebuild = changedMonth || list.children.length !== data.categories.length;
  byId("budget-month").textContent = new Date().toLocaleDateString("ru-RU", { month: "long", year: "numeric" });
  const entries = (data.budgets || []).filter((entry) => entry.month === month);
  const expenses = allExpenses().filter((expense) => expense.currency === "KZT" && expense.date.slice(0, 7) === month);
  const total = entries.reduce((sum, entry) => sum + entry.amount, 0);
  budgetValues(byId("budget-summary"), entries.length ? total : null, totals(expenses).KZT);
  if (rebuild) {
    budgetMonth = month;
    byId("budget-status").textContent = "";
    list.replaceChildren(...data.categories.map((category, index) => {
      const card = document.createElement("article");
      card.className = "budget-card";
      const heading = document.createElement("h3");
      heading.textContent = category;
      const values = document.createElement("div");
      values.id = `budget-values-${index}`;
      values.setAttribute("aria-live", "polite");
      const form = document.createElement("form");
      form.className = "budget-form";
      form.noValidate = true;
      const field = document.createElement("div");
      field.className = "field";
      const label = document.createElement("label");
      label.htmlFor = `budget-limit-${index}`;
      label.textContent = `Лимит: ${category}, ₸`;
      const input = document.createElement("input");
      input.id = label.htmlFor;
      input.type = "text";
      input.inputMode = "numeric";
      input.placeholder = "10 000";
      const entry = entries.find((item) => item.category === category);
      input.value = entry ? String(entry.amount).replace(/\B(?=(\d{3})+(?!\d))/g, " ") : "";
      const error = document.createElement("p");
      error.id = `${input.id}-error`;
      error.className = "error";
      error.setAttribute("role", "alert");
      error.hidden = true;
      input.setAttribute("aria-describedby", error.id);
      field.append(label, input, error);
      const submit = document.createElement("button");
      submit.type = "submit";
      submit.textContent = "Сохранить";
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "secondary";
      remove.textContent = "Убрать лимит";
      const update = (amount) => {
        byId("budget-status").textContent = "";
        // Не применять ввод из формы прошлого месяца после полуночи.
        if (localDate().slice(0, 7) !== month) {
          renderBudget();
          byId("budget-status").textContent = "Начался новый месяц. Задайте лимиты заново.";
          return;
        }
        const budgets = (data.budgets || []).filter((item) => !(item.month === month && item.category === category));
        if (amount !== null) budgets.push({ month, category, amount });
        if (!save({ ...data, budgets })) return;
        input.value = amount === null ? "" : String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
        fieldError(input.id, "");
        renderBudget();
        byId("budget-status").textContent = `${category}: ${amount === null ? "лимит убран" : "лимит сохранён"}.`;
      };
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        byId("budget-status").textContent = "";
        const amount = parseAmount(input.value, "KZT");
        const otherTotal = (data.budgets || []).filter((item) => item.month === month && item.category !== category)
          .reduce((sum, item) => sum + item.amount, 0);
        const message = amount === null ? "Введите положительный лимит в целых тенге, например 10 000."
          : !Number.isSafeInteger(otherTotal + amount) ? "Общий бюджет слишком велик для точного расчёта." : "";
        fieldError(input.id, message);
        if (message) { input.focus(); return; }
        update(amount);
      });
      remove.addEventListener("click", () => update(null));
      form.append(field, submit, remove);
      card.append(heading, values, form);
      return card;
    }));
  }
  data.categories.forEach((category, index) => {
    const entry = entries.find((item) => item.category === category);
    budgetValues(byId(`budget-values-${index}`), entry ? entry.amount : null,
      totals(expenses.filter((expense) => !expense.installment && expense.category === category)).KZT);
    const card = list.children[index];
    card.querySelectorAll("input, button").forEach((field) => { field.disabled = storageBlocked; });
    card.querySelector('button[type="button"]').disabled = storageBlocked || !entry;
  });
}

// Проверяет обязательность, длину и буквы в имени.
function feedbackNameError(value) {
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
function feedbackEmailError(value) {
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
function feedbackPhoneError(value) {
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
function feedbackMessageError(value) {
  if ([...value].length > 250) {
    return "Сообщение — не более 250 символов.";
  }
  return "";
}

const feedbackFields = [
  ["feedback-name", feedbackNameError],
  ["feedback-contact", feedbackEmailError],
  ["feedback-phone", feedbackPhoneError],
  ["feedback-message", feedbackMessageError]
];

// Добавляет плюс перед допустимыми цифрами номера и сохраняет выделение.
function maskFeedbackPhone(field) {
  if (/^[0-9]{1,12}$/.test(field.value)) {
    const selectionStart = field.selectionStart;
    const selectionEnd = field.selectionEnd;
    const selectionDirection = field.selectionDirection;
    field.value = `+${field.value}`;
    if (selectionStart !== null && selectionEnd !== null) {
      field.setSelectionRange(selectionStart + 1, selectionEnd + 1, selectionDirection);
    }
  }
}

// Проверяет изменённое поле и убирает прежнее подтверждение формы.
function updateFeedbackField(event) {
  if (event.isComposing) return;
  const field = event.target;
  for (const [id, validate] of feedbackFields) {
    if (field.id === id) {
      if (id === "feedback-phone") {
        maskFeedbackPhone(field);
      }
      fieldError(id, validate(field.value.trim()));
      byId("feedback-status").textContent = "";
      return;
    }
  }
}

// Проверяет все поля и подтверждает заполнение формы только без ошибок.
function submitFeedback(event) {
  event.preventDefault();
  let firstInvalidId = "";
  byId("feedback-status").textContent = "";
  for (const [id, validate] of feedbackFields) {
    const message = validate(byId(id).value.trim());
    fieldError(id, message);
    if (message !== "" && firstInvalidId === "") {
      firstInvalidId = id;
    }
  }
  if (firstInvalidId !== "") {
    byId(firstInvalidId).focus();
  } else {
    event.currentTarget.reset();
    byId("feedback-status").textContent = "Спасибо, сообщение получено";
  }
}

byId("feedback-form").addEventListener("submit", submitFeedback);
byId("feedback-form").addEventListener("input", updateFeedbackField);
byId("feedback-form").addEventListener("compositionend", updateFeedbackField);

load();
renderCategories();
byId("date").value = localDate();
render();
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) render();
});
