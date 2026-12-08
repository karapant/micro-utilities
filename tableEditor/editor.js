"use strict";

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const grid = $("#grid");
const storageKey = "tabular-draft-v1";
const maxRows = 200;
const maxColumns = 30;
const alignments = { left: "l", center: "c", right: "r" };
const tableStyles = {
  booktabs: { name: "Booktabs", rules: ["\\toprule", "\\midrule", "\\bottomrule"] },
  grid: { name: "Grid", rules: ["\\hline", "\\hline", "\\hline"], everyRow: true, vertical: "all" },
  plain: { name: "Plain" },
  blue: { name: "Classic blue", header: "294E80", bands: ["E3EDFA", "F4F7FC"] },
  green: { name: "Green ledger", header: "3D6248", bands: ["E2EEDD", "F3F7EF"] },
  rose: { name: "Rose bands", header: "884552", bands: ["F5E0E5", "FCF3F5"] },
  "header-bar": { name: "Teal header", extra: true, header: "116C73" },
  "key-column": { name: "Key column", extra: true, header: "53386F", cells: "key", tint: "E6DDF2" },
  "column-bands": { name: "Column bands", extra: true, cells: "columns", tint: "D7EDF1", vertical: "inner" },
  "ruled-lines": { name: "Ruled lines", extra: true, rules: ["\\hline", "\\hline", "\\hline"], everyRow: true },
  "double-rule": { name: "Double rule", extra: true, rules: ["\\hline\\hline", "\\hline", "\\hline\\hline"] },
  midnight: { name: "Midnight", extra: true, header: "0D1726", bands: ["26354A", "1A2638"], bodyInk: "F5F8FC" },
  checkerboard: { name: "Checkerboard", extra: true, cells: "checker", tint: "F2DED0" },
  "total-row": { name: "Total row", extra: true, header: "FFF0CC", headerInk: "362807", total: "FFD179" },
  frame: { name: "Frame", extra: true, rules: ["\\hline", "", "\\hline"], vertical: "outer" },
};

function rowColors(style, index, header, count) {
  if (header && index === 0 && style.header) {
    return { background: style.header, ink: style.headerInk || "FFFFFF" };
  }
  if (style.total && index === count - 1) return { background: style.total };
  return { background: style.bands?.[(index - Number(header) + 2) % 2], ink: style.bodyInk };
}

function cellBackground(style, row, column, header) {
  if (header && row === 0 && style.header) return undefined;
  if (style.cells === "key" && column === 0) return style.tint;
  if (style.cells === "columns" && column % 2 === 0) return style.tint;
  if (style.cells === "checker" && (row + column) % 2 === 0) return style.tint;
}

function makeStyleOptions() {
  const more = $("#more-styles-button");
  const gallery = $("#more-styles");
  const picker = $("#styles");
  let pinned = false;
  let closeTimer;

  function showGallery() {
    clearTimeout(closeTimer);
    gallery.hidden = false;
    more.setAttribute("aria-expanded", "true");
    const bounds = picker.getBoundingClientRect();
    const below = window.innerHeight - bounds.bottom;
    gallery.classList.toggle("above", below < gallery.offsetHeight && bounds.top > below);
  }

  function closeGallery(restoreFocus = true) {
    clearTimeout(closeTimer);
    if (restoreFocus && gallery.contains(document.activeElement)) more.focus({ preventScroll: true });
    gallery.hidden = true;
    more.setAttribute("aria-expanded", "false");
    pinned = false;
  }

  more.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "mouse") showGallery();
  });
  for (const element of [more, gallery]) {
    element.addEventListener("pointerenter", () => clearTimeout(closeTimer));
    element.addEventListener("pointerleave", (event) => {
      if (event.pointerType !== "mouse" || pinned || gallery.contains(document.activeElement)) return;
      closeTimer = setTimeout(closeGallery, 220);
    });
  }
  more.addEventListener("click", (event) => {
    if (pinned) {
      closeGallery();
    } else {
      pinned = true;
      showGallery();
      if (event.detail === 0) gallery.querySelector("button")?.focus();
    }
  });
  picker.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !gallery.hidden) {
      event.preventDefault();
      closeGallery();
    }
  });
  picker.addEventListener("focusout", (event) => {
    if (!picker.contains(event.relatedTarget) && !gallery.hidden) {
      closeGallery(false);
    }
  });
  document.addEventListener("pointerdown", (event) => {
    if (!gallery.hidden && !picker.contains(event.target)) closeGallery();
  });

  for (const [value, style] of Object.entries(tableStyles)) {
    const option = document.createElement("button");
    option.type = "button";
    option.className = "style-option";
    option.dataset.style = value;
    option.addEventListener("click", () => {
      if (state.settings.style !== value) change(() => { state.settings.style = value; });
      if (!gallery.hidden) closeGallery();
    });
    const sample = document.createElement("span");
    sample.className = "style-sample " + value;
    sample.setAttribute("aria-hidden", "true");
    for (let r = 0; r < 3; r++) {
      const { background, ink } = rowColors(style, r, true, 3);
      for (let c = 0; c < 3; c++) {
        const square = document.createElement("i");
        const fill = cellBackground(style, r, c, true) || background;
        if (fill) square.style.backgroundColor = "#" + fill;
        if (ink) square.style.color = "#" + ink;
        sample.append(square);
      }
    }
    option.append(sample, style.name);
    if (style.extra) gallery.append(option);
    else more.before(option);
  }
}

const icons = {
  grid: "M3 4h18v16H3z M3 10h18 M9 10v10 M15 10v10",
  help: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M9 9a3 3 0 1 1 4 2.8c-1 .4-1 1.2-1 2.2 M12 17h.01",
  upload: "M12 16V3m-4 4 4-4 4 4 M4 15v5h16v-5",
  download: "M12 3v13m-4-4 4 4 4-4 M4 16v5h16v-5",
  plus: "M12 5v14 M5 12h14",
  addRow: "M3 4h13v13H3z M3 9h13 M9.5 4v5 M9.5 13h12 M18 10v6",
  removeRow: "M3 4h13v13H3z M3 9h13 M9.5 4v5 M9.5 13h12",
  addColumn: "M4 3h13v13H4z M9 3v13 M4 9.5h5 M13 9.5v12 M10 18h6",
  removeColumn: "M4 3h13v13H4z M9 3v13 M4 9.5h5 M13 9.5v7 M10 19h6",
  sliders: "M5 4v5m0 4v7m7-16v9m0 4v3m7-16v2m0 4v10 M3 9h4v4H3zm7 4h4v4h-4zm7-7h4v4h-4z",
  code: "m8 6-6 6 6 6m8-12 6 6-6 6m-2-15-4 18",
  copy: "M8 8h12v13H8z M16 8V3H4v13h4",
  file: "M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6m-6 4h6",
  undo: "M8 6 3 11l5 5 M3 11h11a5 5 0 0 1 5 5v2",
  redo: "m16 6 5 5-5 5 M21 11H10a5 5 0 0 0-5 5v2",
  math: "M17 5H6l6 7-6 7h11m0-14v2m0 12v-2",
  left: "M4 5h16M4 10h10M4 15h16M4 20h10",
  center: "M4 5h16M7 10h10M4 15h16M7 20h10",
  right: "M4 5h16m-10 5h10M4 15h16m-10 5h10",
  merge: "M3 5h18v14H3z M6 12h4m-2-2 2 2-2 2m10-2h-4m2-2-2 2 2 2",
  split: "M3 5h18v14H3z M12 5v14m-5-9-2 2 2 2m10-4 2 2-2 2",
  more: "M5 12h.1m6.9 0h.1m6.9 0h.1",
  keyboard: "M2 6h20v12H2z M5 10h1m3 0h1m3 0h1m3 0h1M6 14h12",
};

for (const element of $$("[data-icon]")) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "icon");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", element.dataset.icon === "more" ? "3" : "1.65");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(svg.namespaceURI, "path");
  path.setAttribute("d", icons[element.dataset.icon]);
  svg.append(path);
  element.append(svg);
}

function cell(text = "") {
  return { text, bold: false, italic: false, raw: false, align: "", span: 1 };
}

function blankTable(rows, columns) {
  return {
    rows: Array.from({ length: rows }, () => Array.from({ length: columns }, () => cell())),
    settings: { style: "booktabs", caption: "", label: "", header: true, floating: true, document: false },
  };
}

function exampleTable() {
  const data = [
    ["Model", "Accuracy", "Precision", "Recall"],
    ["Baseline", "82.4%", "81.1%", "79.8%"],
    ["Random Forest", "89.2%", "88.5%", "87.3%"],
    ["Gradient Boosting", "92.6%", "91.8%", "90.4%"],
  ];
  const table = blankTable(data.length, data[0].length);
  table.rows = data.map((row, r) => row.map((text, c) => ({
    ...cell(text), bold: r === 0, align: c ? "right" : "left",
  })));
  return table;
}

function readDraft() {
  try {
    const draft = JSON.parse(localStorage.getItem(storageKey));
    if (draft?.rows?.length && draft.rows[0]?.length && draft.settings) return draft;
  } catch {
    // The editor can still run when browser storage is unavailable.
  }
  return exampleTable();
}

let state = readDraft();
let active = { r: 0, c: 0 };
let anchor = active;
let edge = active;
let selection = { r1: 0, r2: 0, c1: 0, c2: 0 };
let editing = null;
let undoStack = [];
let redoStack = [];
let latex = "";

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
    $("#save-status").textContent = "Saved in this browser";
  } catch {
    $("#save-status").textContent = "Browser storage unavailable";
  }
}

function announce(message) {
  $("#status").textContent = message;
}

function checkpoint() {
  undoStack.push(JSON.stringify(state));
  if (undoStack.length > 50) undoStack.shift();
  redoStack = [];
}

function change(update, focus = false) {
  finishEdit();
  checkpoint();
  update();
  render(focus);
}

function restore(source, destination, focus = false) {
  finishEdit();
  if (!source.length) return;
  destination.push(JSON.stringify(state));
  state = JSON.parse(source.pop());
  render(focus);
}

const rowCount = () => state.rows.length;
const columnCount = () => state.rows[0].length;

function columnName(index) {
  return index < 26 ? String.fromCharCode(65 + index) : "A" + String.fromCharCode(65 + index - 26);
}

function visibleCells(row) {
  const result = [];
  for (let c = 0; c < row.length; c += row[c].span) result.push([row[c], c]);
  return result;
}

function cellAt(r, c) {
  return visibleCells(state.rows[r]).find(([item, index]) => c >= index && c < index + item.span);
}

function clamp(point) {
  return { r: Math.max(0, Math.min(rowCount() - 1, point.r)), c: Math.max(0, Math.min(columnCount() - 1, point.c)) };
}

function select(start, end = start, focus = false) {
  anchor = clamp(start);
  edge = clamp(end);
  const [, column] = cellAt(edge.r, edge.c);
  active = { r: edge.r, c: column };
  selection = {
    r1: Math.min(anchor.r, edge.r), r2: Math.max(anchor.r, edge.r),
    c1: Math.min(anchor.c, edge.c), c2: Math.max(anchor.c, edge.c),
  };
  let expanded;
  do {
    expanded = false;
    for (let r = selection.r1; r <= selection.r2; r++) {
      const [, first] = cellAt(r, selection.c1);
      const [lastCell, last] = cellAt(r, selection.c2);
      if (first < selection.c1 || last + lastCell.span - 1 > selection.c2) expanded = true;
      selection.c1 = first;
      selection.c2 = last + lastCell.span - 1;
    }
  } while (expanded);
  updateSelection(focus);
}

function selectedCells() {
  const { r1, r2, c1, c2 } = selection;
  return state.rows.slice(r1, r2 + 1).flatMap((row) =>
    visibleCells(row).filter(([, c]) => c >= c1 && c <= c2).map(([item]) => item));
}

function activeNode() {
  return grid.querySelector('td[data-r="' + active.r + '"][data-c="' + active.c + '"]');
}

function updateSelection(focus) {
  const { r1, r2, c1, c2 } = selection;
  const isRange = r1 !== r2 || c1 !== c2;
  for (const td of grid.querySelectorAll("td")) {
    const r = Number(td.dataset.r);
    const c = Number(td.dataset.c);
    const current = r === active.r && c === active.c;
    const selected = r >= r1 && r <= r2 && c >= c1 && c <= c2;
    td.classList.toggle("active", current);
    td.classList.toggle("range-cell", selected && isRange);
    td.classList.toggle("range-top", selected && r === r1);
    td.classList.toggle("range-bottom", selected && r === r2);
    td.classList.toggle("range-left", selected && c === c1);
    td.classList.toggle("range-right", selected && c + td.colSpan - 1 === c2);
    td.tabIndex = current ? 0 : -1;
    td.setAttribute("aria-selected", String(selected));
  }
  const first = columnName(c1) + (r1 + 1);
  const last = columnName(c2) + (r2 + 1);
  $("#selection").textContent = first === last ? first : first + ":" + last;
  updateToolbar();
  if (focus) activeNode()?.focus();
}

function updateToolbar() {
  const items = selectedCells();
  const { r1, r2, c1, c2 } = selection;
  const removal = { "remove-row": ["row", r2 - r1 + 1], "remove-column": ["column", c2 - c1 + 1] };
  const disabled = {
    undo: !undoStack.length, redo: !redoStack.length,
    merge: r1 !== r2 || items.length < 2,
    split: !items.some((item) => item.span > 1),
    "add-row": rowCount() === maxRows, "insert-row": rowCount() === maxRows,
    "add-column": columnCount() === maxColumns, "insert-column": columnCount() === maxColumns,
    "remove-row": r2 - r1 + 1 === rowCount(),
    "remove-column": c2 - c1 + 1 === columnCount(),
  };
  for (const button of $$("[data-action]")) {
    const action = button.dataset.action;
    button.disabled = Boolean(disabled[action]);
    if (action in removal) {
      const [unit, count] = removal[action];
      button.querySelector("[data-remove-label]").textContent = count === 1 ? "Remove " + unit : "Remove " + count + " " + unit + "s";
      button.title = button.disabled
        ? "Keep at least one " + unit + " in the table"
        : "Remove the selected " + (count === 1 ? unit : unit + "s");
    }
    if (button.hasAttribute("aria-pressed")) {
      button.setAttribute("aria-pressed", String(items.every((item) =>
        action in alignments ? (item.align || "left") === action : item[action])));
    }
  }
}

function headerButton(label, description) {
  const button = document.createElement("button");
  button.type = "button";
  button.tabIndex = -1;
  button.textContent = label;
  button.setAttribute("aria-label", description);
  return button;
}

function formatNode(node, item, alignment = item.align) {
  node.style.textAlign = alignment;
  node.style.fontWeight = item.bold ? "700" : "";
  node.style.fontStyle = item.italic ? "italic" : "";
  node.classList.toggle("raw", item.raw);
}

function renderGrid() {
  grid.replaceChildren();
  grid.style.minWidth = (39 + columnCount() * 105) + "px";
  const headers = grid.createTHead().insertRow();
  const corner = document.createElement("th");
  corner.className = "row-number";
  const all = headerButton("↘", "Select all cells");
  all.addEventListener("click", () => select({ r: 0, c: 0 }, { r: rowCount() - 1, c: columnCount() - 1 }, true));
  corner.append(all);
  headers.append(corner);
  for (let c = 0; c < columnCount(); c++) {
    const th = document.createElement("th");
    th.className = "column-letter";
    th.scope = "col";
    const button = headerButton(columnName(c), "Select column " + columnName(c));
    button.addEventListener("click", () => select({ r: 0, c }, { r: rowCount() - 1, c }, true));
    th.append(button);
    headers.append(th);
  }
  const body = grid.createTBody();
  state.rows.forEach((row, r) => {
    const tr = body.insertRow();
    const th = document.createElement("th");
    th.className = "row-number";
    th.scope = "row";
    const button = headerButton(r + 1, "Select row " + (r + 1));
    button.addEventListener("click", () => select({ r, c: 0 }, { r, c: columnCount() - 1 }, true));
    th.append(button);
    tr.append(th);
    for (const [item, c] of visibleCells(row)) {
      const td = tr.insertCell();
      td.colSpan = item.span;
      td.dataset.r = r;
      td.dataset.c = c;
      td.setAttribute("aria-label", columnName(c) + (r + 1) + (item.text ? " " + item.text : ""));
      td.classList.toggle("head-cell", r === 0 && state.settings.header);
      formatNode(td, item);
      const text = document.createElement("span");
      text.className = "cell-text";
      text.textContent = item.text;
      td.append(text);
    }
  });
  $("#dimensions").textContent = rowCount() + " × " + columnCount();
}

function render(focus = false) {
  renderGrid();
  select(anchor, edge, focus);
  const preset = tableStyles[state.settings.style];
  for (const button of $$("[data-style]")) {
    button.setAttribute("aria-pressed", String(button.dataset.style === state.settings.style));
  }
  $("#more-styles-button").classList.toggle("extra-selected", Boolean(preset.extra));
  $("#extra-style").hidden = !preset.extra;
  $("#extra-style").textContent = preset.name;
  for (const input of $$("[data-setting]")) {
    const value = state.settings[input.dataset.setting];
    if (input.type === "checkbox") input.checked = value;
    else input.value = value;
    if (["caption", "label"].includes(input.dataset.setting)) input.disabled = !state.settings.floating;
  }
  renderOutput();
  save();
}

let drag = null;
let dragged = false;

grid.addEventListener("pointerdown", (event) => {
  dragged = false;
  const td = event.target.closest("td");
  if (!td || event.button !== 0 || event.pointerType === "touch" || event.target.closest(".cell-input")) return;
  const point = { r: Number(td.dataset.r), c: Number(td.dataset.c) };
  drag = { id: event.pointerId, node: td, start: event.shiftKey ? anchor : point };
});

document.addEventListener("pointermove", (event) => {
  if (drag?.id !== event.pointerId) return;
  const td = document.elementFromPoint(event.clientX, event.clientY)?.closest("#grid td");
  if (!td || td === drag.node) return;
  drag.node = td;
  dragged = true;
  finishEdit();
  select(drag.start, { r: Number(td.dataset.r), c: Number(td.dataset.c) });
});

for (const type of ["pointerup", "pointercancel"]) {
  document.addEventListener(type, (event) => {
    if (drag?.id !== event.pointerId) return;
    drag = null;
    if (dragged) activeNode()?.focus();
  });
}

grid.addEventListener("click", (event) => {
  if (dragged) {
    dragged = false;
    return;
  }
  const td = event.target.closest("td");
  if (!td || event.target.closest(".cell-input")) return;
  if (editing) finishEdit();
  const point = { r: Number(td.dataset.r), c: Number(td.dataset.c) };
  const editOnTap = event.pointerType === "touch" && point.r === active.r && point.c === active.c;
  select(event.shiftKey ? anchor : point, point, true);
  if (editOnTap) startEdit();
});

grid.addEventListener("dblclick", (event) => {
  if (!dragged && event.target.closest("td")) startEdit();
});

function startEdit(initial) {
  if (editing) return;
  const td = activeNode();
  const item = state.rows[active.r][active.c];
  const field = document.createElement("textarea");
  field.className = "cell-input";
  field.setAttribute("aria-label", "Edit " + columnName(active.c) + (active.r + 1));
  field.value = initial ?? item.text;
  editing = { field, td, item, original: item.text };
  td.firstChild.hidden = true;
  td.append(field);
  field.addEventListener("input", () => {
    item.text = field.value;
    renderOutput();
  });
  field.addEventListener("blur", () => finishEdit());
  field.focus();
  field.setSelectionRange(field.value.length, field.value.length);
  if (initial !== undefined) {
    item.text = initial;
    renderOutput();
  }
}

function finishEdit(cancel = false) {
  if (!editing) return;
  const { field, td, item, original } = editing;
  editing = null;
  const next = field.value;
  item.text = original;
  if (!cancel && next !== original) {
    checkpoint();
    item.text = next;
  }
  field.remove();
  td.firstChild.hidden = false;
  td.firstChild.textContent = item.text;
  td.setAttribute("aria-label", columnName(active.c) + (active.r + 1) + (item.text ? " " + item.text : ""));
  updateToolbar();
  renderOutput();
  save();
}

function move(key, extend = false) {
  const { r, c } = edge;
  let next = { r, c };
  if (key === "ArrowUp") next.r--;
  if (key === "ArrowDown" || key === "Enter") next.r++;
  if (key === "ArrowLeft" || key === "BackTab") next.c = active.c - 1;
  if (key === "ArrowRight" || key === "Tab") next.c = active.c + state.rows[active.r][active.c].span;
  if (key === "Tab" && next.c >= columnCount()) {
    if (r + 1 >= rowCount()) return false;
    next = { r: r + 1, c: 0 };
  }
  if (key === "BackTab" && next.c < 0) {
    if (!r) return false;
    next = { r: r - 1, c: columnCount() - 1 };
  }
  select(extend ? anchor : next, next, true);
  return true;
}

grid.addEventListener("keydown", (event) => {
  const { key, shiftKey, altKey, ctrlKey, metaKey } = event;
  if (event.isComposing || event.keyCode === 229) return;
  if (editing) {
    if (key === "Escape") {
      event.preventDefault();
      finishEdit(true);
      activeNode()?.focus();
    } else if (key === "Tab" || (key === "Enter" && !shiftKey)) {
      const direction = key === "Tab" && shiftKey ? "BackTab" : key;
      event.preventDefault();
      finishEdit();
      if (!move(direction)) activeNode()?.focus();
    }
    return;
  }
  if (!event.target.closest("td")) return;
  if (ctrlKey || metaKey) {
    const shortcut = { b: "bold", i: "italic", z: shiftKey ? "redo" : "undo", y: "redo" }[key.toLowerCase()];
    if (shortcut) {
      event.preventDefault();
      perform(shortcut, true);
    } else if (key.toLowerCase() === "a") {
      event.preventDefault();
      select({ r: 0, c: 0 }, { r: rowCount() - 1, c: columnCount() - 1 }, true);
    }
    return;
  }
  if (key.startsWith("Arrow") || key === "Tab") {
    if (move(key === "Tab" && shiftKey ? "BackTab" : key, shiftKey && key !== "Tab")) event.preventDefault();
  } else if (key === "Enter" || key === "F2") {
    event.preventDefault();
    startEdit();
  } else if (key === "Delete" || key === "Backspace") {
    event.preventDefault();
    perform("clear", true);
  } else if ([...key].length === 1 && !altKey) {
    event.preventDefault();
    startEdit(key);
  }
});

function editColumns(index, count, insert) {
  state.rows = state.rows.map((row) => {
    const next = [];
    for (const [item, c] of visibleCells(row)) {
      const cells = row.slice(c, c + item.span);
      if (insert && c === index) next.push(cell());
      if (insert && c < index && index < c + item.span) cells.splice(index - c, 0, cell());
      const keep = insert ? cells : cells.filter((_, offset) => c + offset < index || c + offset >= index + count);
      if (!keep.length) continue;
      if (keep[0] !== item) keep[0] = { ...item };
      keep[0].span = keep.length;
      next.push(...keep);
    }
    if (insert && index === row.length) next.push(cell());
    return next;
  });
}

function perform(action, focus = false) {
  if ($('[data-action="' + action + '"]')?.disabled) return;
  const { r1, r2, c1, c2 } = selection;
  if (action === "undo") return restore(undoStack, redoStack, focus);
  if (action === "redo") return restore(redoStack, undoStack, focus);
  if (["bold", "italic", "raw", "left", "center", "right", "clear", "split", "merge"].includes(action)) {
    const items = selectedCells();
    change(() => {
      if (action === "merge") {
        items[0].span = c2 - c1 + 1;
        for (const item of items.slice(1)) item.span = 1;
        anchor = edge = { r: r1, c: c1 };
      } else if (action in alignments) {
        items.forEach((item) => { item.align = action; });
      } else if (action === "clear") {
        for (let r = r1; r <= r2; r++) {
          for (let c = c1; c <= c2; c++) state.rows[r][c].text = "";
        }
      } else if (action === "split") {
        items.forEach((item) => { item.span = 1; });
      } else {
        const enable = !items.every((item) => item[action]);
        items.forEach((item) => { item[action] = enable; });
      }
    }, focus);
    return;
  }
  change(() => {
    if (action === "add-row" || action === "insert-row") {
      const r = action === "add-row" ? rowCount() : r2 + 1;
      state.rows.splice(r, 0, Array.from({ length: columnCount() }, () => cell()));
      anchor = edge = { r, c: c1 };
    } else if (action === "add-column" || action === "insert-column") {
      const c = action === "add-column" ? columnCount() : c2 + 1;
      editColumns(c, 1, true);
      anchor = edge = { r: r1, c };
    } else if (action === "remove-row") {
      state.rows.splice(r1, r2 - r1 + 1);
      anchor = edge = { r: r1, c: c1 };
    } else if (action === "remove-column") {
      editColumns(c1, c2 - c1 + 1, false);
      anchor = edge = { r: r1, c: c1 };
    } else if (action === "example") {
      state = exampleTable();
      anchor = edge = { r: 0, c: 0 };
    }
  }, focus);
}

for (const button of $$("[data-action]")) {
  button.addEventListener("click", () => {
    $("#table-menu").open = false;
    perform(button.dataset.action, true);
  });
}

document.addEventListener("click", (event) => {
  if (!event.target.closest("#table-menu")) $("#table-menu").open = false;
});

const escapes = {
  "\\": "\\textbackslash{}", "{": "\\{", "}": "\\}", "#": "\\#", "$": "\\$",
  "%": "\\%", "&": "\\&", "_": "\\_", "^": "\\textasciicircum{}", "~": "\\textasciitilde{}",
};

function escapeLatex(text) {
  return text.replace(/[\\{}#$%&_^~]/g, (character) => escapes[character]);
}

function columnAlignments() {
  const columns = Array.from({ length: columnCount() }, () => ({ l: 0, c: 0, r: 0 }));
  for (const row of state.rows) {
    for (const [item, c] of visibleCells(row)) {
      if (item.span === 1 && (item.text || item.align)) columns[c][alignments[item.align || "left"]]++;
    }
  }
  return columns.map(({ l, c, r }) => c > l && c >= r ? "c" : r > l && r > c ? "r" : "l");
}

function latexCell(item, column, borders, ink, background) {
  const alignment = alignments[item.align || "left"];
  let content = item.raw ? item.text : escapeLatex(item.text);
  if (!item.raw && content.includes("\n")) {
    content = "\\shortstack[" + alignment + "]{" + content.replaceAll("\n", " \\\\ ") + "}";
  }
  if (item.italic) content = "\\textit{" + content + "}";
  if (item.bold) content = "\\textbf{" + content + "}";
  if (ink) content = "\\textcolor[HTML]{" + ink + "}{" + content + "}";
  if (background) content = "\\cellcolor[HTML]{" + background + "}" + content;
  if (item.span > 1 || alignment !== column) {
    const spec = (borders.left ? "|" : "") + alignment + (borders.right ? "|" : "");
    content = "\\multicolumn{" + item.span + "}{" + spec + "}{" + content + "}";
  }
  return content;
}

function exportLatex(columns) {
  const settings = state.settings;
  const { caption, label, floating, header, style } = settings;
  const preset = tableStyles[style];
  const usesColor = preset.header || preset.bands || preset.cells || preset.total;
  const packages = style === "booktabs" ? ["booktabs"] : usesColor ? ["xcolor (table)"] : [];
  const packageCommands = packages.map((name) =>
    name === "xcolor (table)" ? "\\usepackage[table]{xcolor}" : "\\usepackage{" + name + "}");
  const rules = preset.rules || [];
  const innerRules = ["all", "inner"].includes(preset.vertical);
  const outerRules = ["all", "outer"].includes(preset.vertical);
  const outerRule = outerRules ? "|" : "";
  const spec = outerRule + columns.join(innerRules ? "|" : "") + outerRule;
  const lines = [];
  if (settings.document) {
    lines.push("\\documentclass{article}", ...packageCommands, "", "\\begin{document}", "");
  } else if (packages.length) {
    lines.push(...packageCommands.map((command) => "% Add to preamble: " + command), "");
  }
  if (floating) {
    lines.push("\\begin{table}[htbp]", "  \\centering");
    if (caption.trim()) lines.push("  \\caption{" + escapeLatex(caption.trim()) + "}");
    else if (label) lines.push("  \\refstepcounter{table}");
    if (label) lines.push("  \\label{" + label + "}");
  }
  const indent = floating ? "  " : "";
  lines.push(indent + "\\begin{tabular}{" + spec + "}");
  if (rules[0]) lines.push(indent + "  " + rules[0]);
  state.rows.forEach((row, r) => {
    const cells = visibleCells(row);
    const { ink, background } = rowColors(preset, r, header, rowCount());
    if (background) lines.push(indent + "  \\rowcolor[HTML]{" + background + "}");
    const entries = cells.map(([item, c], i) => {
      const borders = { left: c === 0 ? outerRules : innerRules, right: outerRules && i === cells.length - 1 };
      return latexCell(item, columns[c], borders, ink, cellBackground(preset, r, c, header));
    });
    lines.push(indent + "  " + entries.join(" & ") + " \\\\");
    if (r < rowCount() - 1 && (preset.everyRow || (header && r === 0)) && rules[1]) {
      lines.push(indent + "  " + rules[1]);
    }
  });
  if (rules[2]) lines.push(indent + "  " + rules[2]);
  lines.push(indent + "\\end{tabular}");
  if (floating) lines.push("\\end{table}");
  if (settings.document) lines.push("", "\\end{document}");
  return { code: lines.join("\n") + "\n", packages };
}

function highlight(code) {
  const fragment = document.createDocumentFragment();
  const tokens = /\\(?:[a-zA-Z]+|[^\n])|%[^\n]*|[&{}[\]]/g;
  let previous = 0;
  for (const match of code.matchAll(tokens)) {
    fragment.append(code.slice(previous, match.index));
    const span = document.createElement("span");
    span.textContent = match[0];
    span.className = match[0].startsWith("%") ? "token-comment"
      : match[0].startsWith("\\") ? "token-command" : "token-symbol";
    fragment.append(span);
    previous = match.index + match[0].length;
  }
  fragment.append(code.slice(previous));
  return fragment;
}

function renderOutput() {
  const result = exportLatex(columnAlignments());
  latex = result.code;
  $("#code").replaceChildren(highlight(latex));
  $("#packages").textContent = result.packages.length ? "Requires " + result.packages.join(", ") : "";
  const table = document.createElement("table");
  table.className = state.settings.style;
  const preset = tableStyles[state.settings.style];
  if (state.settings.floating && state.settings.caption.trim()) {
    table.createCaption().textContent = state.settings.caption.trim();
  }
  const body = table.createTBody();
  let hasRawContent = false;
  state.rows.forEach((row, r) => {
    const header = r === 0 && state.settings.header;
    const tr = header ? table.createTHead().insertRow() : body.insertRow();
    const { background, ink } = rowColors(preset, r, state.settings.header, rowCount());
    if (background) tr.style.backgroundColor = "#" + background;
    if (ink) tr.style.color = "#" + ink;
    for (const [item, c] of visibleCells(row)) {
      const td = document.createElement(header ? "th" : "td");
      if (header) td.scope = item.span > 1 ? "colgroup" : "col";
      td.colSpan = item.span;
      td.textContent = item.text;
      const fill = cellBackground(preset, r, c, state.settings.header);
      if (fill) td.style.backgroundColor = "#" + fill;
      if (item.raw && item.text) hasRawContent = true;
      formatNode(td, item, item.align || "left");
      tr.append(td);
    }
  });
  $("#preview").replaceChildren(table);
  $("#preview-note").hidden = !hasRawContent;
}

let settingEdit = null;
for (const input of $$("[data-setting]")) {
  const name = input.dataset.setting;
  if (input.matches('input:not([type="checkbox"])')) {
    input.addEventListener("focus", () => { settingEdit = null; });
    input.addEventListener("input", () => {
      if (name === "label") input.value = input.value.replace(/[^A-Za-z0-9:._/-]/g, "");
      if (state.settings[name] === input.value) return;
      if (settingEdit !== input) {
        checkpoint();
        settingEdit = input;
        updateToolbar();
      }
      state.settings[name] = input.value;
      renderOutput();
      save();
    });
    input.addEventListener("blur", () => { settingEdit = null; });
  } else {
    input.addEventListener("change", () => change(() => {
      state.settings[name] = input.type === "checkbox" ? input.checked : input.value;
    }));
  }
}

function detectSeparator(text) {
  // Count separators only outside quoted values and stop at the first record.
  const counts = { "\t": 0, ",": 0, ";": 0 };
  let quoted = false;
  let start = true;
  for (const char of text) {
    if (char === '"' && (start || quoted)) {
      quoted = !quoted;
      start = !quoted;
    } else if (!quoted) {
      if (char === "\n" || char === "\r") break;
      start = char in counts;
      if (start) counts[char]++;
    }
  }
  if (counts["\t"]) return "\t";
  if (counts[";"] > counts[","]) return ";";
  return ",";
}

function parseData(text, separator, literal = false) {
  const input = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const rows = [];
  let row = [];
  let value = "";
  let quoted = false;
  let closed = false;
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (quoted) {
      if (char === '"' && input[i + 1] === '"') {
        value += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
        closed = true;
      } else {
        value += char;
      }
    } else if (char === separator || char === "\n") {
      row.push(value);
      value = "";
      closed = false;
      if (char === "\n") {
        rows.push(row);
        row = [];
      }
    } else if (!literal && char === '"' && !value && !closed) {
      quoted = true;
    } else if (closed) {
      if (char !== " ") throw new Error("Check the text after the closing quote in row " + (rows.length + 1) + ".");
    } else {
      value += char;
    }
  }
  if (quoted) throw new Error("A quoted field is missing its closing quote.");
  if (!input.endsWith("\n") || row.length || value) rows.push([...row, value]);
  return rows;
}

function tsvValue(value) {
  return /[\t\n\r"]/.test(value) ? '"' + value.replaceAll('"', '""') + '"' : value;
}

function checkSize(rows, columns) {
  if (rows > maxRows || columns > maxColumns) {
    throw new Error("Tables can contain up to " + maxRows + " rows and " + maxColumns + " columns.");
  }
}

grid.addEventListener("copy", (event) => {
  if (editing || !event.clipboardData) return;
  const { r1, r2, c1, c2 } = selection;
  const data = state.rows.slice(r1, r2 + 1).map((row) => {
    const values = Array(c2 - c1 + 1).fill("");
    for (const [item, c] of visibleCells(row)) {
      if (c >= c1 && c <= c2) values[c - c1] = values.length === 1 && r1 === r2 ? item.text : tsvValue(item.text);
    }
    return values.join("\t");
  }).join("\n");
  event.clipboardData.setData("text/plain", data);
  event.preventDefault();
});

grid.addEventListener("paste", (event) => {
  if (editing || !event.clipboardData) return;
  const text = event.clipboardData.getData("text/plain");
  if (!text) return;
  event.preventDefault();
  const { r, c } = active;
  try {
    let rows;
    if (/[\t\r\n]/.test(text)) {
      try {
        rows = parseData(text, "\t");
      } catch {
        rows = parseData(text, "\t", true);
      }
    } else {
      rows = [[text]];
    }
    const width = Math.max(...rows.map((row) => row.length));
    checkSize(r + rows.length, c + width);
    change(() => {
      const columns = Math.max(columnCount(), c + width);
      while (rowCount() < r + rows.length) state.rows.push([]);
      state.rows.forEach((row) => {
        while (row.length < columns) row.push(cell());
      });
      rows.forEach((values, offset) => {
        const row = state.rows[r + offset];
        if (width > 1 || rows.length > 1) {
          for (const [item, start] of visibleCells(row)) {
            if (start < c + values.length && start + item.span > c) item.span = 1;
          }
        }
        values.forEach((text, index) => { row[c + index].text = text; });
      });
      anchor = { r, c };
      edge = { r: r + rows.length - 1, c: c + width - 1 };
    }, true);
    announce("Pasted " + rows.length + " rows.");
  } catch (error) {
    announce(error.message);
    showImport(text, error.message);
  }
});

function showImport(text = "", error = "") {
  $("#import-text").value = text;
  $("#import-file").value = "";
  $("#separator").value = "auto";
  importError(error);
  $("#import-dialog").showModal();
}

function importError(message) {
  const element = $("#import-error");
  element.textContent = message;
  element.hidden = !message;
}

$("#import").addEventListener("click", () => showImport());
$("#new").addEventListener("click", () => $("#new-dialog").showModal());
$("#help").addEventListener("click", () => $("#help-dialog").showModal());

for (const button of $$("[data-close]")) {
  button.addEventListener("click", () => button.closest("dialog").close());
}

$("#new-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  $("#new-dialog").close();
  change(() => {
    state = blankTable(Number(data.get("rows")), Number(data.get("columns")));
    anchor = edge = { r: 0, c: 0 };
  }, true);
  announce("New table created.");
});

$("#import-file").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const text = await file.text();
    if (event.target.files[0] !== file || !$("#import-dialog").open) return;
    $("#import-text").value = text;
    $("#separator").value = /\.tsv$/i.test(file.name) ? "tab" : "auto";
    importError("");
  } catch {
    importError("Could not read the file.");
  }
});

$("#import-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const text = $("#import-text").value;
  const choice = $("#separator").value;
  if (!text.trim()) return importError("Paste data or choose a file first.");
  try {
    const separator = choice === "auto" ? detectSeparator(text) : choice === "tab" ? "\t" : choice;
    const rows = parseData(text, separator);
    const columns = rows.reduce((width, row) => Math.max(width, row.length), 0);
    checkSize(rows.length, columns);
    $("#import-dialog").close();
    change(() => {
      state = blankTable(rows.length, columns);
      state.rows = rows.map((row) => Array.from({ length: columns }, (_, c) => cell(row[c])));
      anchor = edge = { r: 0, c: 0 };
    }, true);
    announce("Imported " + rows.length + " rows.");
  } catch (error) {
    importError(error.message);
  }
});

let copyTimeout;
$("#copy").addEventListener("click", async () => {
  try {
    if (!navigator.clipboard?.writeText) throw new Error();
    await navigator.clipboard.writeText(latex);
  } catch {
    const field = document.createElement("textarea");
    field.value = latex;
    field.className = "sr-only";
    document.body.append(field);
    field.select();
    let copied = false;
    try {
      copied = document.execCommand("copy");
    } catch {
      // The visible code remains selectable when clipboard access is blocked.
    }
    field.remove();
    $("#copy").focus();
    if (!copied) {
      const range = document.createRange();
      range.selectNodeContents($("#code"));
      window.getSelection().removeAllRanges();
      window.getSelection().addRange(range);
      announce("LaTeX selected. Use your keyboard shortcut to copy it.");
      $("#copy-label").textContent = "Code selected";
      clearTimeout(copyTimeout);
      copyTimeout = setTimeout(() => { $("#copy-label").textContent = "Copy LaTeX"; }, 2300);
      return;
    }
  }
  $("#copy-label").textContent = "Copied";
  announce("LaTeX copied.");
  clearTimeout(copyTimeout);
  copyTimeout = setTimeout(() => { $("#copy-label").textContent = "Copy LaTeX"; }, 1500);
});

$("#download").addEventListener("click", () => {
  const url = URL.createObjectURL(new Blob([latex], { type: "application/x-tex;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "table.tex";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  announce("Downloaded table.tex.");
});

makeStyleOptions();
render();
