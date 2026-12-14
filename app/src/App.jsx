import SpendCard from './components/SpendCard.jsx'

const spends = [
  { id: 1, category: 'Еда', amount: 5000, date: '2026-12-12', comment: 'Продукты на неделю' },
  { id: 2, category: 'Такси', amount: 2500, date: '2026-12-13', comment: '' },
  { id: 3, category: 'Кафе', amount: 12000, date: '2026-12-14', comment: 'Ужин' },
]

// Показывает учебные траты карточками из одного массива.
function App() {
  return (
    <>
      <header className="mx-auto max-w-4xl px-4 pb-6 pt-10 sm:px-6 sm:pt-14">
        <p className="mb-3 text-sm font-semibold text-burgundy">Личный учёт расходов</p>
        <h1 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
          Учёт расходов на React
        </h1>
        <p className="mt-3 text-base text-gray-600">Три примера трат за декабрь</p>
      </header>
      <main className="mx-auto max-w-4xl px-4 pb-10 sm:px-6">
        <section aria-labelledby="spends-heading">
          <h2 id="spends-heading" className="mb-4 text-lg font-semibold text-gray-900">Траты</h2>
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
        </section>
      </main>
      <footer className="mx-auto max-w-4xl px-4 pb-8 text-sm text-gray-600 sm:px-6">
        Учебные примеры · Данные хранятся в массиве
      </footer>
    </>
  )
}

export default App
