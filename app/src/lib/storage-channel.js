const storageKey = 'rashody'
const listeners = new Set()
const requests = new Map()
const coordinationError = 'Не удалось согласовать сохранение. Обновите вкладки и повторите. Введённое осталось в форме.'
let worker = null
let failed = false

// Завершает ожидание при недоступности общей очереди без небезопасной записи напрямую.
function failRequests() {
  failed = true
  for (const resolve of requests.values()) resolve({ error: coordinationError })
  requests.clear()
}

// Записывает разрешённую версию и подтверждает успех только после localStorage.setItem.
function persist(message) {
  let source
  try {
    source = localStorage.getItem(storageKey)
    if (source !== message.expectedSource) {
      worker.port.postMessage({ type: 'persisted', id: message.id, source, conflict: true,
        error: 'Данные изменились в другой вкладке. Введённое осталось в форме. Проверьте список и повторите сохранение.' })
    } else {
      localStorage.setItem(storageKey, message.source)
      worker.port.postMessage({ type: 'persisted', id: message.id })
    }
  } catch {
    worker.port.postMessage({ type: 'persisted', id: message.id,
      error: 'Не удалось сохранить данные. Проверьте свободное место и разрешение браузера на хранение данных. Введённое осталось в форме.' })
  }
}

// Подключает вкладку к общей очереди, которая не хранит данные вне браузера.
function connect() {
  if (failed) throw new Error(coordinationError)
  if (worker) return worker
  worker = new SharedWorker(new URL('./storage-coordinator.worker.js', import.meta.url), { type: 'module', name: 'rashody-storage-v1' })
  worker.onerror = (event) => { event.preventDefault(); failRequests() }
  worker.port.onmessageerror = failRequests
  worker.port.onmessage = ({ data }) => {
    if (data.type === 'persist') persist(data)
    else if (data.type === 'change') {
      for (const listener of listeners) listener(data.source)
    } else if (data.type === 'result') {
      const resolve = requests.get(data.id)
      requests.delete(data.id)
      resolve?.(data)
    }
  }
  worker.port.start()
  try {
    worker.port.postMessage({ type: 'init', source: localStorage.getItem(storageKey) })
  } catch {
    // При отказе чтения данные не объявляются пустыми: запись заблокирует экран.
  }
  return worker
}

// Передаёт последовательной очереди исходную и предлагаемую версии без изменения хранилища.
export async function saveSharedStorage(records, expectedSource) {
  try {
    const port = connect().port
    const id = crypto.randomUUID()
    return await new Promise((resolve) => {
      requests.set(id, resolve)
      port.postMessage({ type: 'save', id, expectedSource, source: JSON.stringify(records) })
    })
  } catch {
    return { error: coordinationError }
  }
}

// Подписывает экран на подтверждённые изменения других вкладок.
export function subscribeSharedStorage(listener) {
  listeners.add(listener)
  try { connect() } catch { /* Ошибка будет показана при попытке сохранения. */ }
  return () => listeners.delete(listener)
}

// Передаёт общему координатору ручное изменение или очистку хранилища.
function handleExternalStorage(event) {
  if (worker && event.storageArea === localStorage && (event.key === storageKey || event.key === null)) {
    worker.port.postMessage({ type: 'external', source: event.newValue })
  }
}

// Освобождает порт закрытой вкладки и отменяет оставшееся ожидание.
function disconnect() {
  if (worker) {
    worker.port.postMessage({ type: 'disconnect' })
    worker.port.close()
    worker = null
  }
  failRequests()
}

// Восстанавливает соединение при возврате страницы из кеша браузера.
function handlePageShow(event) {
  if (!event.persisted) return
  failed = false
  try {
    connect()
    const source = localStorage.getItem(storageKey)
    for (const listener of listeners) listener(source)
  } catch {
    failRequests()
  }
}

window.addEventListener('storage', handleExternalStorage)
window.addEventListener('pagehide', disconnect)
window.addEventListener('pageshow', handlePageShow)

if (import.meta.hot) import.meta.hot.dispose(() => {
  window.removeEventListener('storage', handleExternalStorage)
  window.removeEventListener('pagehide', disconnect)
  window.removeEventListener('pageshow', handlePageShow)
  disconnect()
})
