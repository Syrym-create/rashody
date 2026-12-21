const ports = new Set()
const queue = []
const owner = crypto.randomUUID()
const coordinationError = 'Не удалось согласовать сохранение. Обновите вкладки и повторите. Введённое осталось в форме.'
let currentSource
let revision = 0
let pending = null
let stopped = false

// Читает номер подтверждённой версии, включая записи прежнего экземпляра очереди.
function sourceRevision(source) {
  try {
    const number = source === null ? 0 : JSON.parse(source).storageRevision?.number
    return Number.isSafeInteger(number) && number >= 0 ? number : 0
  } catch {
    return 0
  }
}

// Передаёт всем вкладкам подтверждённую версию данных.
function broadcast(source) {
  for (const port of ports) port.postMessage({ type: 'change', source })
}

// Останавливает запись при потере подтверждения, сохраняя уже записанные данные.
function stopWrites() {
  stopped = true
  if (pending) {
    clearTimeout(pending.timer)
    pending.port.postMessage({ type: 'result', id: pending.id, error: coordinationError })
    pending = null
  }
  for (const request of queue.splice(0)) request.port.postMessage({ type: 'result', id: request.id, error: coordinationError })
}

// Выдаёт разрешение на одну запись, сверяя версию в общей памяти вкладок.
function processQueue() {
  if (pending || stopped) return
  while (queue.length > 0) {
    const request = queue.shift()
    if (!ports.has(request.port)) continue
    if (currentSource === undefined) {
      currentSource = request.expectedSource
      revision = sourceRevision(currentSource)
    }
    if (request.expectedSource !== currentSource) {
      request.port.postMessage({ type: 'result', id: request.id, conflict: true, source: currentSource,
        error: 'Данные изменились в другой вкладке. Список обновлён, введённое осталось в форме. Проверьте данные и повторите сохранение.' })
      continue
    }
    const records = JSON.parse(request.source)
    const source = JSON.stringify({ ...records, storageRevision: { owner, number: revision + 1 } })
    pending = { ...request, source, timer: setTimeout(stopWrites, 10000) }
    request.port.postMessage({ type: 'persist', id: request.id, source, expectedSource: currentSource })
    return
  }
}

// Принимает изменение хранилища извне, игнорируя запоздавшие события своих записей.
function acceptExternal(source) {
  if (source === currentSource || source === pending?.source) return
  try {
    const incoming = source === null ? null : JSON.parse(source).storageRevision
    if (incoming && sourceRevision(source) < revision) return
  } catch {
    // Повреждённое содержимое передаётся вкладкам для блокировки без перезаписи.
  }
  if (pending) stopWrites()
  currentSource = source
  revision = Math.max(revision, sourceRevision(source))
  broadcast(source)
}

// Обрабатывает запрос, подтверждение записи или закрытие вкладки.
function receive(port, message) {
  if (message.type === 'init') {
    if (currentSource === undefined) {
      currentSource = message.source
      revision = sourceRevision(currentSource)
    }
  } else if (message.type === 'save') {
    if (stopped) port.postMessage({ type: 'result', id: message.id, error: coordinationError })
    else {
      queue.push({ ...message, port })
      processQueue()
    }
  } else if (message.type === 'persisted' && pending?.port === port && pending.id === message.id) {
    clearTimeout(pending.timer)
    const request = pending
    pending = null
    if (message.error) {
      port.postMessage({ type: 'result', id: message.id, source: message.source, conflict: message.conflict, error: message.error })
    } else {
      currentSource = request.source
      revision += 1
      port.postMessage({ type: 'result', id: message.id, source: currentSource, error: '' })
      broadcast(currentSource)
    }
    processQueue()
  } else if (message.type === 'external') {
    acceptExternal(message.source)
  } else if (message.type === 'disconnect') {
    ports.delete(port)
    if (pending?.port === port) stopWrites()
    port.close()
    if (ports.size === 0) self.close()
  }
}

// Подключает вкладку к одной локальной очереди сохранения.
self.onconnect = (event) => {
  const port = event.ports[0]
  ports.add(port)
  port.onmessage = ({ data }) => receive(port, data)
  port.start()
}
