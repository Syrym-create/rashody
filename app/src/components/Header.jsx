// Показывает название и назначение страницы из props.
function Header({ title, subtitle }) {
  return (
    <header className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-8 sm:flex-row sm:items-baseline sm:justify-between sm:px-6 sm:pt-12">
      <h1 className="text-4xl font-bold tracking-tight text-primary">{title}</h1>
      <p className="text-sm text-muted-foreground">{subtitle}</p>
    </header>
  )
}

export default Header
