// Opens the panel in a real browser, with a stand-in for the Crowdin editor around it and one for automatio.ai.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', json: 'application/json' };
const server = createServer(async (request, response) => {
  const name = new URL(request.url, 'http://x').pathname.slice(1);
  const body = await readFile(new URL(`../docs/${name}`, import.meta.url)).catch(() => undefined);
  response.writeHead(body ? 200 : 404, { 'Content-Type': TYPES[name.split('.').at(-1)] ?? 'text/plain' }).end(body);
}).listen(0);
await new Promise((done) => server.once('listening', done));
const base = `http://127.0.0.1:${server.address().port}`;

const EDITOR = `
  const on = {};
  window.editor = {
    string: { id: 1, text: 'Validate your ticket', context: 'Button on a platform machine', file: { id: 5, name: 'station.json' } },
    fire(name, data) { (on[name] ?? []).forEach((f) => f(data)); },
    go(string) { this.string = string; this.fire('string.change', string); },
  };
  window.AP = {
    getContext: (f) => f({ project_id: 1, editor: { target_language_id: 'de' } }),
    getTheme: (f) => f('light'),
    events: { on: (name, f) => (on[name] ??= []).push(f) },
    editor: { getString: (f) => f(window.editor.string) },
  };`;
const HOSTILE = '# Found\n\nUse **entwerten**, see [the rules](https://example.org/a_(b)) and https://example.org/c.\n\n- one\n  - two\n\n| Term | Use |\n|---|---|\n| entwerten | rail |\n\n<img src=x onerror="window.broken=1"><script>window.broken=1</script> [click](javascript:window.broken=1) [**x** <b>y</b>](https://example.org/"onclick="window.broken=1)';

const browser = await chromium.launch({ channel: 'chrome' });
const context = await browser.newContext();
const page = await context.newPage();
const problems = [];
page.on('pageerror', (error) => problems.push(error.message));
await page.route('https://cdn.crowdin.com/**', (route) => route.fulfill({ contentType: 'text/javascript', body: EDITOR }));
const sent = [];
let start = () => ({ json: { jobId: 'j1' } });
let look = () => ({ json: { status: 'completed', result: HOSTILE } });
await page.route('https://automatio.ai/**', (route) => {
  const request = route.request();
  sent.push({ path: new URL(request.url()).pathname, key: request.headers().authorization, body: request.postDataJSON() });
  return route.fulfill({ headers: { 'Access-Control-Allow-Origin': '*' }, ...(request.method() === 'POST' ? start() : look()) });
});
const status = (text) => page.waitForFunction((t) => document.getElementById('status').textContent.includes(t), text, { timeout: 30_000 });
const ask = async (text) => { await page.fill('#question', text); await page.click('#go'); };
const step = (text) => console.log(`ok  ${text}`);

await page.goto(`${base}/panel.html`);
assert.equal(await page.textContent('#string'), 'Validate your ticket');
await ask('What is meant?');
await status('Add your API key first');
assert.equal(sent.length, 0);
step('without a key nothing is sent and the panel says why');

await page.fill('#key', 'test-key-not-real');
await page.click('#keyform button:not([type=button])');
assert.equal(await page.inputValue('#key'), '');
assert.equal(await page.textContent('#status'), '');
assert.equal(await page.inputValue('#question'), 'What is meant?');
await page.click('#go');
await page.waitForSelector('#answer h3');
assert.equal(sent[0].path, '/api/v1/agent');
assert.equal(sent[0].key, 'Bearer test-key-not-real');
for (const part of ['What is meant?', 'Validate your ticket', 'Button on a platform machine', 'station.json', 'code de']) assert.ok(sent[0].body.goal.includes(part), part);
assert.equal(sent[1].path, '/api/v1/agent/j1');
step('the question goes out with the string, its context, file and language');

assert.equal(await page.locator('#answer script, #answer img, #answer b, #answer [onclick]').count(), 0);
assert.equal(await page.evaluate(() => window.broken), undefined);
const links = await page.locator('#answer a').evaluateAll((all) => all.map((a) => a.href));
assert.ok(links.includes('https://example.org/a_(b)') && links.includes('https://example.org/c'));
assert.ok(links.every((link) => link.startsWith('https://')), String(links));
assert.equal(await page.locator('#answer li li').textContent(), 'two');
assert.equal(await page.locator('#answer td').first().textContent(), 'entwerten');
step('a hostile answer stays text, and Markdown is shown');

await page.evaluate(() => editor.go({ id: 2, text: 'Coach', context: '' }));
assert.equal(await page.textContent('#answer'), '');
await page.uncheck('#with');
await ask('Is a coach a bus?');
await page.waitForSelector('#answer h3');
assert.equal(sent.at(-2).body.goal, 'Is a coach a bus?');
await page.evaluate(() => editor.go({ id: 1, text: 'Validate your ticket' }));
assert.equal(await page.inputValue('#question'), 'What is meant?');
await page.waitForSelector('#answer h3');
await page.fill('#question', 'not sent yet');
await page.evaluate(() => editor.go({ id: 2, text: 'Coach' }));
assert.equal(await page.inputValue('#question'), 'Is a coach a bus?');
await page.evaluate(() => editor.go({ id: 1, text: 'Validate your ticket' }));
assert.equal(await page.inputValue('#question'), 'not sent yet');
step('each string keeps its own question and answer, and the tick decides what is sent');

await page.evaluate(() => editor.go({ id: 3, text: 'Platform' }));
let turns = 0;
look = () => (++turns < 3 ? { status: 503, json: { error: 'busy' } } : { json: { status: 'completed', result: 'late answer' } });
await ask('Late?');
await page.evaluate(() => editor.go({ id: 4, text: 'Gate' }));
await page.waitForTimeout(16_000);
assert.equal(await page.textContent('#answer'), '');
await page.evaluate(() => editor.go({ id: 3, text: 'Platform' }));
assert.ok((await page.textContent('#answer')).includes('late answer'));
step('two lost replies do not matter, and a late answer goes to its own string');

for (const [reply, words] of [
  [{ status: 402, json: { error: 'Not enough credits.', remedy: { action: 'Add credits.' } } }, 'Not enough credits. Add credits.'],
  [{ status: 401, json: { error: 'Invalid API key.' } }, 'Invalid API key.'],
]) {
  start = () => reply;
  await ask('Again');
  await status(words);
}
start = () => ({ json: { jobId: 'j2' } });
for (const [reply, words] of [
  [{ status: 'awaiting_input' }, 'question back'],
  [{ status: 'completed', result: 'x', resultWithheld: true }, 'private data'],
  [{ status: 'failed', error: 'It broke.' }, 'It broke.'],
]) {
  look = () => ({ json: reply });
  await ask('Again');
  await status(words);
  assert.equal(await page.textContent('#answer'), '');
}
step('refusals, a question back, a withheld answer and a failed task are said in words');

await page.click('#settings summary');
await page.click('#forget');
assert.equal(await page.evaluate(() => localStorage.length), 0);
await page.evaluate(() => editor.go(null));
assert.ok(await page.isDisabled('#go'));
step('the key can be forgotten, and without a string there is nothing to ask');

assert.deepEqual(problems, []);
await browser.close();
server.close();
console.log('all ok');
