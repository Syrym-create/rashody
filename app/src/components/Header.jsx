// Показывает шапку страницы с заголовком и подзаголовком из props.
function Header({ title, subtitle }) {
  return (
    <header className="mx-auto max-w-4xl px-4 pb-6 pt-10 sm:px-6 sm:pt-14">
      <p className="mb-3 text-sm font-semibold text-burgundy">Личный учёт расходов</p>
      <h1 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
        {title}
      </h1>
      <p className="mt-3 text-base text-gray-600">{subtitle}</p>
    </header>
  )
}

export default Header
