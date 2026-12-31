/** Shows the Markdown of an answer. It only makes elements and texts, never HTML from a string. */
function inline(parent, text) {
  const mark = /`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^\s()]+(?:\([^\s()]*\)[^\s()]*)*)\)|(https?:\/\/[^\s<>"')\]]*[^\s<>"')\].,;:!?])|\*\*(.+?)\*\*|(?<![\w*])[*_]([^*_\s][^*_]*?)[*_](?![\w*])/g;
  let at = 0;
  for (const found of text.matchAll(mark)) {
    parent.append(text.slice(at, found.index));
    const [whole, code, words, address, bare, bold, slanted] = found;
    const add = (tag) => parent.appendChild(document.createElement(tag));
    if (code) add('code').textContent = code;
    else if (address || bare) {
      const link = add('a');
      link.href = address ?? bare;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      if (bare) link.textContent = bare; else inline(link, words);
    } else if (bold) inline(add('strong'), bold);
    else inline(add('em'), slanted);
    at = found.index + whole.length;
  }
  parent.append(text.slice(at));
}

export function show(parent, markdown) {
  parent.replaceChildren();
  const add = (tag, to = parent) => to.appendChild(document.createElement(tag));
  const lines = markdown.replaceAll('\r', '').split('\n');
  let lists = [];
  let table;
  let paragraph;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const item = line.match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/);
    if (!item && line.trim()) lists = [];
    if (!/^\s*\|/.test(line)) table = undefined;
    if (/^\s*```/.test(line)) {
      const code = [];
      while (++i < lines.length && !/^\s*```/.test(lines[i])) code.push(lines[i]);
      add('pre').textContent = code.join('\n');
      paragraph = undefined;
    } else if (/^#{1,6}\s/.test(line)) { inline(add('h3'), line.replace(/^#+\s+/, '').replace(/\s+#+$/, '')); paragraph = undefined; }
    else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { add('hr'); paragraph = undefined; }
    else if (item) {
      const [, space, sign, text] = item;
      while (lists.length && lists.at(-1).deep > space.length) lists.pop();
      if (!lists.length || lists.at(-1).deep < space.length) {
        const list = add(/\d/.test(sign) ? 'ol' : 'ul', lists.at(-1)?.list.lastElementChild ?? parent);
        if (/\d/.test(sign)) list.start = parseInt(sign, 10);
        lists.push({ deep: space.length, list });
      }
      inline(add('li', lists.at(-1).list), text);
      paragraph = undefined;
    } else if (/^\s*\|.*\|\s*$/.test(line)) {
      paragraph = undefined;
      if (/^[\s|:-]+$/.test(line)) continue;
      const head = !table;
      table ??= add('table');
      const row = add('tr', table);
      for (const cell of line.trim().slice(1, -1).split(/(?<!\\)\|/)) inline(add(head ? 'th' : 'td', row), cell.trim().replaceAll('\\|', '|'));
    } else if (!line.trim()) paragraph = undefined;
    else {
      if (paragraph) add('br', paragraph); else paragraph = add('p');
      inline(paragraph, line.trim().replace(/^>\s?/, ''));
    }
  }
}
