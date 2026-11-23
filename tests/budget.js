// Выполнять после check.js в отдельном тестовом профиле. Данные тестовые.
(() => {
  const passed = [];
  const check = (condition, name) => { if (!condition) throw new Error(name); passed.push(name); };
  const month = localDate().slice(0, 7);
  const form = (index) => document.querySelectorAll('.budget-form')[index];
  const stats = (index) => byId(`budget-values-${index}`).textContent;
  const summary = () => byId('budget-summary').textContent;
  function limit(index, value) {
    form(index).querySelector('input').value = value;
    form(index).requestSubmit();
  }
  function add(amount, category = 'Еда', currency = 'KZT', date = localDate()) {
    byId('amount').value = amount;
    byId('category').value = category;
    byId('currency').value = currency;
    byId('date').value = date;
    expenseForm.requestSubmit();
  }
  check(data.budgets === undefined && summary().includes('Бюджет не задан'), 'Старые данные без бюджетов');
  limit(0, '10 000'); limit(1, '5 000'); limit(2, '15 000');
  check(summary().includes('30 000 ₸') && summary().includes('19 500 ₸') && summary().includes('10 500 ₸'), 'Пример 1: общие суммы');
  check(stats(0).includes('5 000 ₸') && stats(1).includes('2 500 ₸') && stats(2).includes('3 000 ₸'), 'Пример 1: остатки категорий');
  add('6000');
  check(stats(0).includes('-1 000 ₸') && stats(0).includes('Перерасход на 1 000 ₸') && summary().includes('4 500 ₸') && !summary().includes('Перерасход'), 'Пример 2: перерасход категории');
  limit(0, '12000');
  check(stats(0).includes('1 000 ₸') && !stats(0).includes('Перерасход') && summary().includes('32 000 ₸'), 'Пример 3: изменение лимита');
  add('2500', 'Транспорт');
  check(stats(1).includes('Осталось0 ₸') && stats(1).includes('Лимит исчерпан'), 'Пример 4: исчерпание');
  limit(0, '10000'); add('3000', 'Дом');
  check(summary().includes('30 000 ₸') && summary().includes('31 000 ₸') && summary().includes('-1 000 ₸') && summary().includes('Перерасход на 1 000 ₸'), 'Пример 5: общий перерасход');
  const before = JSON.stringify(data);
  for (const value of ['', '0', '-100', '1,5', '1.5', 'abc', 'NaN', 'Infinity', '9007199254740992', '9007199254740991']) {
    limit(0, value);
    check(JSON.stringify(data) === before && !byId('budget-limit-0-error').hidden && byId('budget-limit-0').value === value && !byId('budget-status').textContent, `Неверный лимит и переполнение: ${value}`);
  }
  const originalSet = Storage.prototype.setItem;
  const stored = localStorage.getItem('rashody');
  try {
    Storage.prototype.setItem = () => { throw new Error('Отказ записи'); };
    limit(0, '13000');
    check(JSON.stringify(data) === before && byId('budget-limit-0').value === '13000' && !byId('storage-error').hidden && !byId('budget-status').textContent, 'Отказ сохранения лимита');
    form(0).querySelector('button[type="button"]').click();
    check(JSON.stringify(data) === before, 'Отказ удаления лимита');
  } finally { Storage.prototype.setItem = originalSet; }
  check(localStorage.getItem('rashody') === stored, 'Хранилище не меняется при отказе');
  byId('new-category').value = 'Без лимита'; byId('save-category').click();
  check(stats(4).includes('Лимит не задан') && stats(4).includes('Потрачено0 ₸'), 'Новая категория без лимита и трат');
  const oldBudgets = data.budgets;
  data = { ...data, expenses: [], budgets: [] }; budgetMonth = ''; render();
  limit(0, '10000'); add('3000'); add('2000', 'Без лимита');
  check(summary().includes('5 000 ₸') && stats(0).includes('7 000 ₸') && stats(4).includes('Потрачено2 000 ₸') && stats(4).includes('Осталось—'), 'Пример 6: траты без лимита');
  const unchanged = summary();
  const prior = new Date(); prior.setDate(0);
  add('12,50', 'Еда', 'USD'); add('100', 'Еда', 'KZT', localDate(prior));
  add('100', 'Еда', 'KZT', `${new Date().getFullYear() - 1}${localDate().slice(4)}`);
  check(summary() === unchanged, 'Пример 7: валюта, другой месяц и год');
  document.querySelector('[data-days="1"]').click();
  check(summary() === unchanged, 'Фильтр периода не меняет бюджет');
  byId('reset-period').click();
  form(0).querySelector('button[type="button"]').click();
  check(summary().includes('Бюджет не задан') && summary().includes('Осталось—') && !summary().includes('Перерасход') && stats(0).includes('Лимит не задан'), 'Удалён последний лимит');
  limit(0, '10000');
  const RealDate = Date;
  try {
    const next = new RealDate(RealDate.now()); next.setFullYear(next.getFullYear() + 1); next.setMonth(0, 1);
    globalThis.Date = class extends RealDate { constructor(...args) { super(...(args.length ? args : [next.getTime()])); } };
    document.dispatchEvent(new Event('visibilitychange'));
    check(summary().includes('Бюджет не задан') && byId('budget-limit-0').value === '' && data.budgets.some((entry) => entry.month === month), 'Новый месяц и год: старые лимиты сохранены, новые пустые');
    limit(0, '20000');
    check(data.budgets.length === 2, 'Раздельное сохранение месяцев');
  } finally { globalThis.Date = RealDate; }
  render();
  const saved = localStorage.getItem('rashody');
  for (const budgets of [null, {}, [{month, category:'Еда', amount:0}], [{month:'2026-13', category:'Еда', amount:100}],
    [{month, category:'Еда', amount:100}, {month, category:'Еда', amount:200}],
    [{month, category:'Еда', amount:Number.MAX_SAFE_INTEGER}, {month, category:'Дом', amount:1}]]) {
    const invalid = JSON.stringify({...data, budgets}); localStorage.setItem('rashody', invalid); load(); render();
    check(storageBlocked && byId('budget-limit-0').disabled && localStorage.getItem('rashody') === invalid && !save(data), 'Повреждённый бюджет защищён');
  }
  localStorage.setItem('rashody', saved); load();
  expenseForm.querySelectorAll('input, select, textarea, button').forEach((field) => { field.disabled = false; });
  byId('storage-error').hidden = true;
  render();
  check(!document.body.textContent.includes('NaN') && !document.body.textContent.includes('Infinity'), 'Нет NaN и Infinity');
  return {passed: passed.length, checks: passed};
})();
