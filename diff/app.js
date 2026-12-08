const byId = id => document.getElementById(id);
const editors = [byId('original'), byId('modified')];
const copyButton = byId('copy');
const ignoreWhitespace = byId('ignore-whitespace');
const changesOnly = byId('changes-only');
const views = byId('view-options');
const summary = byId('summary');
const resultStatus = byId('result-status');
const resultNote = byId('result-note');
const scroll = byId('diff-scroll');
const table = byId('diff');
const fileNotice = byId('file-notice');
const format = new Intl.NumberFormat();
const previewLimit = 2000;
const inputLimit = 2_000_000;
const revisions = [0, 0];
let comparison = null;
let pendingComparison;
let copyRevision = 0;

function element(tag, text = '', className = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}

function updateInputs() {
  const empty = editors.every(editor => !editor.value);
  for (const editor of editors) {
    const text = editor.value;
    let count = text && !text.endsWith('\n') ? 1 : 0;
    for (let index = text.indexOf('\n'); index !== -1; index = text.indexOf('\n', index + 1)) count++;
    byId(editor.id + '-count').textContent = `${format.format(count)} ${count === 1 ? 'line' : 'lines'}`;
  }
  for (const button of [byId('clear'), byId('swap')]) button.disabled = empty;
  return empty;
}

function resetCopy() {
  copyRevision++;
  copyButton.textContent = 'Copy diff';
  byId('copy-status').textContent = '';
}

function compare(defer = false) {
  clearTimeout(pendingComparison);
  pendingComparison = undefined;
  if (updateInputs()) {
    comparison = null;
    render('Enter text or open a file to compare.');
    return;
  }
  if (defer) {
    copyButton.disabled = true;
    copyRevision++;
    pendingComparison = setTimeout(compare, 160);
    return;
  }
  if (editors.some(editor => editor.value.length > inputLimit)) {
    comparison = null;
    render('Each input can contain up to 2 million characters.');
    return;
  }
  comparison = TextDiff.compare(editors[0].value, editors[1].value, ignoreWhitespace.checked);
  render();
}

function addColumns(split) {
  const columns = element('colgroup');
  const widths = split ? ['gutter', 'sign', '', 'gutter', 'sign', ''] : ['gutter', 'gutter', 'sign', ''];
  for (const width of widths) columns.append(element('col', '', width));

  const row = element('tr');
  for (const title of split ? ['Original', 'Modified'] : ['Old', 'New', 'Text']) {
    const header = element('th', title);
    header.scope = 'col';
    header.colSpan = split ? 3 : title === 'Text' ? 2 : 1;
    row.append(header);
  }
  if (split) row.firstChild.classList.add('divider');
  const head = element('thead');
  head.append(row);
  return [columns, head];
}

function numberCell(index, kind) {
  return element('td', index === undefined ? '' : format.format(index + 1), 'number ' + kind);
}

function lineCells(line, kind, parts) {
  const sign = kind === 'added' ? '+' : kind === 'removed' ? '−' : '';
  const marker = element('td', sign, 'marker ' + kind);
  if (sign) marker.setAttribute('aria-label', kind);
  const code = element('td', '', 'code ' + kind);
  if (line !== undefined) {
    if (parts) {
      for (const part of parts) {
        if (part.text) code.append(part.changed ? element('mark', part.text) : document.createTextNode(part.text));
      }
    } else {
      code.textContent = line.replace(/\n$/, '');
    }
    if (sign && !line.endsWith('\n')) code.append(element('span', 'No newline at end of file', 'no-newline'));
  }
  return [marker, code];
}

function renderTable(split) {
  const { before, after, runs } = comparison;
  const body = element('tbody');
  let displayed = 0;
  let total = 0;

  function append(oldIndex, newIndex, changed, parts) {
    const row = element('tr');
    const oldKind = oldIndex === undefined ? 'gap' : changed ? 'removed' : '';
    const newKind = newIndex === undefined ? 'gap' : changed ? 'added' : '';
    if (split) {
      const oldCells = lineCells(before[oldIndex], oldKind, parts?.[0]);
      oldCells[1].classList.add('divider');
      row.append(numberCell(oldIndex, oldKind), ...oldCells);
      row.append(numberCell(newIndex, newKind), ...lineCells(after[newIndex], newKind, parts?.[1]));
    } else {
      const useOriginal = newIndex === undefined;
      const kind = useOriginal ? oldKind : newKind;
      const line = useOriginal ? before[oldIndex] : after[newIndex];
      row.append(numberCell(oldIndex, kind), numberCell(newIndex, kind), ...lineCells(line, kind, parts?.[useOriginal ? 0 : 1]));
    }
    body.append(row);
    displayed++;
  }

  for (const { equal, from, to, newFrom, newTo } of runs) {
    if (equal && changesOnly.checked) continue;
    const oldSize = to - from;
    const newSize = newTo - newFrom;
    const paired = split || equal;
    const size = paired ? Math.max(oldSize, newSize) : oldSize + newSize;
    total += size;
    const visible = Math.min(size, previewLimit - displayed);
    if (!visible) continue;
    const highlights = new Map();

    for (let i = 0; i < visible; i++) {
      const sideIndex = paired || i < oldSize ? i : i - oldSize;
      const oldIndex = sideIndex < oldSize ? from + sideIndex : undefined;
      const newIndex = sideIndex < newSize ? newFrom + sideIndex : undefined;
      if (!equal && oldIndex !== undefined && newIndex !== undefined && !highlights.has(sideIndex)) {
        highlights.set(sideIndex, TextDiff.inline(before[oldIndex], after[newIndex]));
      }
      const parts = highlights.get(sideIndex);
      if (paired) {
        append(oldIndex, newIndex, !equal, parts);
      } else if (i < oldSize) {
        append(oldIndex, undefined, true, parts);
      } else {
        append(undefined, newIndex, true, parts);
      }
    }
  }

  table.replaceChildren(...addColumns(split), body);
  scroll.scrollTop = 0;
  scroll.scrollLeft = 0;
  return { displayed, total };
}

function render(message = '') {
  resetCopy();
  const hasChanges = Boolean(comparison && (comparison.added || comparison.removed));
  byId('result-meta').hidden = !hasChanges;
  scroll.hidden = !hasChanges;
  views.disabled = !hasChanges;
  copyButton.disabled = !hasChanges || pendingComparison !== undefined;
  resultNote.hidden = true;

  if (!hasChanges) {
    table.replaceChildren();
    resultStatus.textContent = message || (ignoreWhitespace.checked
      ? 'No differences with whitespace ignored.'
      : 'The texts are identical.');
    return;
  }

  resultStatus.textContent = '';
  const { added, removed, unchanged, simplified } = comparison;
  summary.replaceChildren(
    element('span', `+ ${format.format(added)} added`, 'added'),
    element('span', `− ${format.format(removed)} removed`, 'removed'),
    element('span', `${format.format(unchanged)} unchanged`)
  );
  byId('copy-status').textContent = `${format.format(added)} added, ${format.format(removed)} removed.`;
  const split = views.querySelector('input:checked').value === 'split';
  const { displayed, total } = renderTable(split);
  const notices = [];
  if (simplified) notices.push('A large change is shown as one replacement block.');
  if (displayed < total) {
    notices.push(`Showing the first ${format.format(displayed)} of ${format.format(total)} rows. Copy diff includes the full result.`);
  }
  resultNote.textContent = notices.join(' ');
  resultNote.hidden = notices.length === 0;
}

function setTexts(original, modified) {
  revisions[0]++;
  revisions[1]++;
  editors[0].value = original;
  editors[1].value = modified;
  fileNotice.hidden = true;
}

for (const [index, editor] of editors.entries()) {
  editor.addEventListener('input', () => {
    revisions[index]++;
    fileNotice.hidden = true;
    compare(true);
  });

  const picker = byId(editor.id + '-file');
  document.querySelector(`[data-open="${editor.id}"]`).addEventListener('click', () => picker.click());
  picker.addEventListener('change', async () => {
    const file = picker.files[0];
    picker.value = '';
    if (!file) return;
    const revision = ++revisions[index];
    fileNotice.hidden = true;
    try {
      if (file.size > inputLimit * 4) throw new Error('size');
      const text = await file.text();
      if (revision !== revisions[index]) return;
      if (text.length > inputLimit) throw new Error('size');
      if (text.includes('\0')) throw new Error('binary');
      editor.value = text;
      compare();
    } catch (error) {
      if (revision !== revisions[index]) return;
      fileNotice.textContent = error.message === 'size' ? 'Choose a text file with up to 2 million characters.'
        : error.message === 'binary' ? 'Choose a plain text file.'
        : 'Could not open the file.';
      fileNotice.hidden = false;
    }
  });
}

byId('example').addEventListener('click', () => {
  setTexts(
    'Project notes\n\nRelease date: Monday\nOwner: Design team\n\nTasks\n- Review the draft\n- Update the checklist\n\nSend the summary by email.\n',
    'Project notes\n\nRelease date: Thursday\nOwner: Design team\n\nTasks\n- Review the draft\n- Share the release notes\n- Schedule a follow-up\n\nPost the summary in the team channel.\n'
  );
  compare();
});
byId('swap').addEventListener('click', () => {
  setTexts(editors[1].value, editors[0].value);
  compare();
});
byId('clear').addEventListener('click', () => {
  setTexts('', '');
  compare();
  editors[0].focus();
});
ignoreWhitespace.addEventListener('change', () => compare());
changesOnly.addEventListener('change', () => render());
views.addEventListener('change', () => render());

function legacyCopy(text) {
  const field = element('textarea');
  field.value = text;
  field.className = 'sr-only';
  field.readOnly = true;
  document.body.append(field);
  field.select();
  try {
    return document.execCommand('copy');
  } finally {
    field.remove();
    copyButton.focus();
  }
}

copyButton.addEventListener('click', async () => {
  const revision = ++copyRevision;
  const patch = TextDiff.unified(comparison);
  let copied = false;
  try {
    await navigator.clipboard.writeText(patch);
    copied = true;
  } catch {
    if (revision !== copyRevision) return;
    try { copied = legacyCopy(patch); } catch { /* Report the clipboard failure below. */ }
  }
  if (revision !== copyRevision) return;
  copyButton.textContent = copied ? 'Copied' : 'Copy diff';
  byId('copy-status').textContent = copied ? 'Diff copied.' : 'Could not copy the diff.';
  setTimeout(() => {
    if (revision === copyRevision) resetCopy();
  }, 2200);
});

updateInputs();
