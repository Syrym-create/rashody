import { useState } from 'react'
import { Button } from './ui/button.jsx'
import { excelWorkbook } from '../lib/excel.js'
import { localDate } from '../lib/expenses.js'

// Скачивает сохранённые расходы выбранного периода в настоящую книгу Excel.
function ExportButton({ expenses, invalidPeriod, disabled }) {
  const [result, setResult] = useState(null)
  const status = result?.expenses === expenses && result.invalidPeriod === invalidPeriod ? result.message : ''

  // Связывает сообщение с теми данными и периодом, для которых запрошена выгрузка.
  function setStatus(message) {
    setResult({ message, expenses, invalidPeriod })
  }

  // Готовит файл локально и сообщает об ошибке без изменения данных страницы.
  function exportExcel() {
    setStatus('')
    if (invalidPeriod) {
      setStatus('Проверьте даты периода: дата «С» должна быть не позже даты «По».')
    } else if (expenses.length === 0) {
      setStatus('Нет трат для выгрузки')
    } else {
      let objectUrl
      const link = document.createElement('a')
      try {
        objectUrl = URL.createObjectURL(excelWorkbook(expenses))
        link.href = objectUrl
        link.download = `rashody-${localDate()}.xlsx`
        document.body.append(link)
        link.click()
        setStatus('Файл передан браузеру для скачивания')
      } catch (error) {
        const known = error instanceof Error && /^(Файл слишком|Слишком много|Название или|В тексте есть|Сумма слишком)/.test(error.message)
        setStatus(known ? error.message : 'Не удалось подготовить файл Excel. Попробуйте ещё раз или выберите меньший период.')
      } finally {
        link.remove()
        if (objectUrl) window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60000)
      }
    }
  }

  return (
    <div className="mb-4 grid gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <Button id="export-excel" type="button" variant="outline" onClick={exportExcel} disabled={disabled} aria-describedby="export-note">Скачать Excel</Button>
        <p id="export-note" className="text-sm text-muted-foreground">Выгружаются траты за выбранный период</p>
      </div>
      <p id="export-status" role="status" className="text-sm empty:hidden">{status}</p>
    </div>
  )
}

export default ExportButton
