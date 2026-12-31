import { show } from './markdown.js';

const SERVICE = 'https://automatio.ai/api/v1';
const LOOK_AGAIN_MS = 4000;
const LOST_REPLIES = 5;
const KEY = 'automatio-key';

const at = (id) => document.getElementById(id);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

/** What was asked about each string. It lives as long as the panel, so going to another string and back loses nothing. */
const asked = new Map();
const typed = new Map(); // a question that is not sent yet, by string
let current; // the active string of the editor
let language = '';

async function call(path, body) {
  let reply;
  try {
    reply = await fetch(SERVICE + path, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: `Bearer ${localStorage.getItem(KEY)}`, ...(body && { 'Content-Type': 'application/json' }) },
      ...(body && { body: JSON.stringify(body) }),
    });
  } catch {
    throw Object.assign(new Error('automatio.ai did not answer. Try again.'), { lost: true });
  }
  const data = await reply.json().catch(() => ({}));
  if (reply.ok) return data;
  const text = [data.error ?? `automatio.ai answered ${reply.status}.`, data.remedy?.action].filter(Boolean).join(' ');
  throw Object.assign(new Error(text), { lost: reply.status >= 500 || reply.status === 429 });
}

function goalOf(question, string) {
  if (!string) return question;
  return [
    question,
    'I am translating, and my question is about this text:',
    string.text,
    string.context && `What its authors say about it:\n${string.context.slice(0, 2000)}`,
    string.file?.name && `It is in the file ${string.file.name}.`,
    language && `I translate it into the language with the code ${language}.`,
  ].filter(Boolean).join('\n\n');
}

/** Draws what is known about the active string */
function draw() {
  const entry = asked.get(current?.id);
  at('string').textContent = current ? current.text : 'Choose a string.';
  at('question').value = typed.get(current?.id) ?? entry?.question ?? '';
  at('go').disabled = !current || entry?.state === 'running';
  at('copy').hidden = entry?.state !== 'completed';
  const text = { running: 'The agent is working. It often takes a few minutes. You can go on with other strings.', failed: entry?.problem, completed: entry?.note }[entry?.state] ?? '';
  at('status').textContent = text;
  at('status').classList.toggle('bad', entry?.state === 'failed');
  if (entry?.state === 'completed') show(at('answer'), entry.answer); else at('answer').replaceChildren();
}

async function ask(id, string, question) {
  const entry = { state: 'running', question };
  asked.set(id, entry);
  typed.delete(id);
  draw();
  try {
    const { jobId } = await call('/agent', { goal: goalOf(question, string), idempotencyKey: `crowdin-${crypto.randomUUID()}` });
    if (!jobId) throw new Error('automatio.ai did not start the task. Try again.');
    let task;
    for (let lost = 0; !task || task.status === 'running';) {
      await wait(LOOK_AGAIN_MS);
      try { task = await call(`/agent/${encodeURIComponent(jobId)}`); lost = 0; } catch (error) { if (!error.lost || ++lost > LOST_REPLIES) throw error; }
    }
    if (task.status === 'awaiting_input') throw new Error('The agent has a question back. Answer it in your chats at automatio.ai, or ask again and say more.');
    if (task.status !== 'completed') throw new Error(task.error ? String(task.error) : 'The task was stopped.');
    if (task.resultWithheld) throw new Error('The answer uses private data of your account. Read it in your chats at automatio.ai.');
    Object.assign(entry, { state: 'completed', answer: String(task.result || 'The agent gave no answer.'), note: task.stoppedEarly ? 'The agent stopped before it was finished.' : '' });
  } catch (error) {
    Object.assign(entry, { state: 'failed', problem: error.message });
  }
  if (current?.id === id) draw();
}

at('ask').addEventListener('submit', (event) => {
  event.preventDefault();
  if (!localStorage.getItem(KEY)) {
    at('settings').open = true;
    at('status').textContent = 'Add your API key first.';
    at('status').classList.add('bad');
    at('key').focus();
    return;
  }
  const question = at('question').value.trim();
  if (question && current) ask(current.id, at('with').checked ? current : undefined, question);
});
const remember = () => { if (current) typed.set(current.id, at('question').value); };
at('question').addEventListener('input', remember);
for (const idea of document.querySelectorAll('[data-idea]')) idea.addEventListener('click', () => { at('question').value = idea.dataset.idea; at('question').focus(); remember(); });
at('copy').addEventListener('click', async () => {
  // The editor may forbid the clipboard in a panel, and then the old way still works
  const { answer } = asked.get(current.id);
  try { await navigator.clipboard.writeText(answer); } catch {
    const field = document.body.appendChild(document.createElement('textarea'));
    field.value = answer;
    field.select();
    document.execCommand('copy');
    field.remove();
  }
  at('copy').textContent = 'Copied';
  setTimeout(() => { at('copy').textContent = 'Copy the answer'; }, 2000);
});

at('keyform').addEventListener('submit', (event) => {
  event.preventDefault();
  const key = at('key').value.trim();
  if (!key) return;
  localStorage.setItem(KEY, key);
  at('key').value = '';
  at('key').placeholder = 'Saved in this browser';
  at('settings').open = false;
  draw();
});
at('forget').addEventListener('click', () => { localStorage.removeItem(KEY); at('key').value = ''; at('key').placeholder = ''; draw(); });
if (localStorage.getItem(KEY)) at('key').placeholder = 'Saved in this browser'; else at('settings').open = true;

function choose(string) {
  if (string?.id === current?.id && string?.text === current?.text) return;
  current = string ?? undefined;
  draw();
}
draw();
const translateInto = (context) => { language = context?.editor?.target_language_id ?? ''; };
AP.getContext(translateInto);
AP.events.on('language.change', translateInto);
AP.events.on('string.change', () => AP.editor.getString(choose));
AP.editor.getString(choose);
const dark = (theme) => document.documentElement.classList.toggle('dark', theme === 'dark' || (theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches));
AP.getTheme(dark);
AP.events.on('theme.changed', dark);
