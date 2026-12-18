import SpendCard from './components/SpendCard.jsx'

import Header from './components/Header.jsx'
import { useState } from 'react'

const spends = [
  { id: 1, category: 'Еда', amount: 5000, date: '2026-12-12', comment: 'Продукты на неделю' },
  { id: 2, category: 'Такси', amount: 2500, date: '2026-12-13', comment: '' },
  { id: 3, category: 'Кафе', amount: 12000, date: '2026-12-14', comment: 'Ужин' },
  { id: 4, category: 'Дом', amount: 3000, date: '2026-12-14', comment: 'Товары для дома' },
]

// Показывает учебные траты карточками из одного массива.
function App() {
  const [showSpends, setShowSpends] = useState(true)

  return (
    <>
      <Header
        title="Учёт расходов на React"
        subtitle="Четыре примера трат за декабрь"
      />
      <main className="mx-auto max-w-4xl px-4 pb-10 sm:px-6">
        <section aria-labelledby="spends-heading">
          <h2 id="spends-heading" className="mb-4 text-lg font-semibold text-gray-900">Траты</h2>
          <button
            type="button"
            className="mb-4 min-h-11 rounded-lg bg-rose-900 px-4 py-2 text-white"
            aria-expanded={showSpends}
            onClick={() => setShowSpends(!showSpends)}
          >
            {showSpends ? 'Скрыть траты' : 'Показать траты'}
          </button>
          {showSpends && (
            <ul className="m-0 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-3">
            {spends.map((spend) => (
              <li key={spend.id} className="min-w-0">
                <SpendCard
                  category={spend.category}
                  amount={spend.amount}
                  date={spend.date}
                  comment={spend.comment}
                />
              </li>
            ))}
            </ul>
          )}
        </section>
      </main>
      <footer className="mx-auto max-w-4xl px-4 pb-8 text-sm text-gray-600 sm:px-6">
        Учебные примеры · Данные хранятся в массиве
      </footer>
    </>
  )
}

export default App
