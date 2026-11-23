// Локальный запуск: node tests/run.js. Зависимости и сеть не нужны.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {spawn} = require('node:child_process');
const assert = require('node:assert/strict');

(async () => {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'rashody-test-'));
  const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',
    ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], {windowsHide: true});
  let socket;
  try {
    const endpoint = await new Promise((resolve, reject) => {
      let output = '';
      const timer = setTimeout(() => reject(new Error('Chrome startup timeout')), 20000);
      chrome.on('error', reject);
      chrome.once('exit', (code) => { clearTimeout(timer); reject(new Error(`Chrome exited before startup: ${code}`)); });
      chrome.stderr.on('data', (chunk) => {
        output += chunk;
        const match = output.match(/DevTools listening on (ws:\/\/[^\s]+)/);
        if (match) { clearTimeout(timer); resolve(match[1]); }
      });
    });
    const port = new URL(endpoint).port;
    const tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
    socket = new WebSocket(tabs.find((tab) => tab.type === 'page').webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
    let id = 0;
    const pending = new Map();
    const errors = [], requests = [];
    socket.onmessage = ({data}) => {
      const message = JSON.parse(data);
      if (message.id) { const task = pending.get(message.id); pending.delete(message.id); message.error ? task.reject(message.error) : task.resolve(message.result); }
      if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.text);
      if (message.method === 'Network.requestWillBeSent') requests.push(message.params.request.url);
    };
    const send = (method, params = {}) => new Promise((resolve, reject) => { pending.set(++id, {resolve, reject}); socket.send(JSON.stringify({id, method, params})); });
    const evaluate = async (expression) => {
      const result = await send('Runtime.evaluate', {expression, returnByValue:true, awaitPromise:true});
      if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
      return result.result.value;
    };
    await send('Runtime.enable'); await send('Network.enable'); await send('Page.enable');
    await send('Page.navigate', {url:pathToFileURL(path.resolve('index.html')).href});
    for (let attempt = 0; attempt < 100; attempt++) {
      if (await evaluate('document.readyState === "complete" && !!document.getElementById("budget-limit-0")')) break;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    console.log('Прежние функции:', JSON.stringify(await evaluate(fs.readFileSync('tests/check.js', 'utf8'))));
    await send('Page.reload');
    for (let attempt = 0; attempt < 100; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 50));
      if (await evaluate('document.readyState === "complete" && !!document.getElementById("budget-limit-0")')) break;
    }
    assert.equal(await evaluate('byId("month-total").textContent'), '19 500 ₸');
    assert.equal(await evaluate('data.expenses.length'), 7);
    console.log('Исходная проверка F5: 19 500 ₸ и 7 трат сохранены');
    console.log('Бюджет:', JSON.stringify(await evaluate(fs.readFileSync('tests/budget.js', 'utf8'))));
    const before = await evaluate('JSON.stringify({data, summary: byId("budget-summary").textContent})');
    await send('Page.reload');
    for (let attempt = 0; attempt < 100; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 50));
      if (await evaluate('document.readyState === "complete" && !!document.getElementById("budget-limit-0")')) break;
    }
    assert.equal(await evaluate('JSON.stringify({data, summary: byId("budget-summary").textContent})'), before);
    console.log('Перезагрузка: данные, лимиты и расчёты сохранены');
    await evaluate('byId("budget-limit-0").focus()');
    await send('Input.dispatchKeyEvent', {type:'keyDown', key:'Tab', code:'Tab', windowsVirtualKeyCode:9});
    await send('Input.dispatchKeyEvent', {type:'keyUp', key:'Tab', code:'Tab', windowsVirtualKeyCode:9});
    assert.equal(await evaluate('document.activeElement.textContent'), 'Сохранить');
    await send('Input.dispatchKeyEvent', {type:'keyDown', key:'Enter', code:'Enter', windowsVirtualKeyCode:13, text:'\r'});
    await send('Input.dispatchKeyEvent', {type:'keyUp', key:'Enter', code:'Enter', windowsVirtualKeyCode:13});
    assert.ok((await evaluate('byId("budget-status").textContent')).includes('лимит сохранён'));
    console.log('Клавиатура: Tab переводит фокус, Enter сохраняет лимит');
    for (const width of [375, 1280]) {
      await send('Emulation.setDeviceMetricsOverride', {width, height:900, deviceScaleFactor:1, mobile:false});
      const layout = await evaluate(`({overflow:document.documentElement.scrollWidth > innerWidth,
        small:[...document.querySelectorAll('input,select,textarea,button,summary')].filter(e=>e.getBoundingClientRect().height && (e.getBoundingClientRect().height < 44 || e.getBoundingClientRect().width < 44)).map(e=>e.id || e.textContent)})`);
      assert.equal(layout.overflow, false); assert.deepEqual(layout.small, []);
      fs.writeFileSync(path.join(os.tmpdir(), `rashody-${width}.png`), Buffer.from((await send('Page.captureScreenshot', {format:'png', captureBeyondViewport:true})).data, 'base64'));
      console.log(`Ширина ${width}: прокрутки нет, элементы >= 44px`);
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(requests.filter((url) => /^https?:/.test(url)), []);
    console.log('Ошибок JavaScript и внешних запросов нет. Все проверки пройдены.');
  } finally {
    if (socket) socket.close();
    chrome.kill();
    // Удаляем только временный профиль, созданный этим запуском.
    if (chrome.exitCode === null && chrome.signalCode === null) await new Promise((resolve) => chrome.once('exit', resolve));
    assert.equal(path.dirname(path.resolve(profile)), path.resolve(os.tmpdir()));
    assert.ok(path.basename(profile).startsWith('rashody-test-'));
    fs.rmSync(profile, {recursive:true, force:true, maxRetries:20, retryDelay:100});
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
