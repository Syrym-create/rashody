import { formatMoney as money, totals } from './expenses.js'

// Создаёт локальный ZIP-архив книги Excel без библиотек и сети.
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

// Собирает лист расходов с точными суммами и безопасными текстовыми ячейками.
export function excelWorkbook(expenses) {
  // Резервируем строки для заголовка, итогов и пояснения о больших суммах.
  if (expenses.length > 1048571) throw new Error("Слишком много трат для одного листа Excel. Выберите меньший период.");
  const ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const declaration = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  // Кодирует текст для XML, сохраняя специальные символы и ограничения ячейки.
  const xmlText = (value) => {
    if (value.length > 32767 || (value.match(/\n/g) || []).length > 253) {
      throw new Error("Название или комментарий слишком длинный для ячейки Excel. Выберите другой период или сократите текст.");
    }
    // Сохраняем буквальные _xHHHH_, затем кодируем недопустимые в XML символы.
    let text = value.replace(/_x[0-9a-f]{4}_/gi, (match) => `_x005F_${match.slice(1)}`);
    // eslint-disable-next-line no-control-regex -- Кодируем управляющие символы, запрещённые форматом XML.
    text = text.replace(/[\x00-\x08\x0b-\x0d\x0e-\x1f\ufffe\uffff]/g,
      (char) => `_x${char.charCodeAt(0).toString(16).padStart(4, "0").toUpperCase()}_`);
    for (const char of text) {
      const code = char.codePointAt(0);
      if (code >= 0xd800 && code <= 0xdfff) throw new Error("В тексте есть неподдерживаемый символ. Исправьте текст или выберите другой период.");
    }
    return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  };
  // Создаёт текстовую ячейку без возможности выполнения формулы.
  const textCell = (ref, value, style = 0) =>
    `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${xmlText(value)}</t></is></c>`;
  let exactText = false;
  // Сохраняет обычную сумму числом, а слишком длинную для Excel — точным текстом.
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
  const styles = `<styleSheet xmlns="${ns}"><numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0"/><numFmt numFmtId="165" formatCode="#,##0.00"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF7C203A"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="7">${formats}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  return excelArchive([
    ["[Content_Types].xml", `${declaration}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`],
    ["_rels/.rels", `${declaration}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `${declaration}<workbook xmlns="${ns}" xmlns:r="${rel}"><sheets><sheet name="Расходы" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels", `${declaration}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml", declaration + styles],
    ["xl/worksheets/sheet1.xml", declaration + sheet]
  ]);
}

