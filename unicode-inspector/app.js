"use strict";

const get = (id) => document.getElementById(id);
const source = get("source");
const mode = get("mode");
const result = get("result");
const flagged = get("flagged");
const search = get("search");
const pagination = get("pagination");
const previous = get("previous");
const next = get("next");
const tableWrap = get("table-wrap");
const body = get("rows");
const empty = get("empty");
const copy = get("copy");
const clear = get("clear");
const transformStatus = get("transform-status");
const number = new Intl.NumberFormat();
const pageSize = 200;
let inspected = unicodeInspector.inspect("");
let filtered = [];
let page = 0;
let frame;

const example = "Smart quotes: “hello”\nGreek Α and Cyrillic а look like Latin letters.\n"
  + "Hidden: no\u00A0break, zero\u200Bwidth\nComposed é and decomposed e\u0301\nJoined emoji: 👩‍💻";

function updateStats() {
  get("graphemes").textContent = inspected.graphemes === undefined ? "—" : number.format(inspected.graphemes);
  get("code-points").textContent = number.format(inspected.rows.length);
  get("utf16").textContent = number.format(source.value.length);
  get("utf8").textContent = number.format(inspected.bytes);
  get("summary").textContent = inspected.rows.length ?
    number.format(inspected.flagged) + (inspected.flagged === 1 ? " flagged character" : " flagged characters") : "";
}

function filterRows() {
  const query = search.value.trim();
  const upper = query.toUpperCase();
  const point = /^(?:U\+|0X)([0-9A-F]{1,6})$/i.exec(query);
  filtered = inspected.rows.filter(({ info }) => {
    if (flagged.checked && !info.flags.length) return false;
    if (!query) return true;
    if (point) return Number.parseInt(point[1], 16) === info.character.codePointAt(0);
    return info.character === query || info.code.includes(upper) || info.name.includes(upper) ||
      info.flags.some((note) => note.toUpperCase().includes(upper));
  });
  page = 0;
  renderPage();
}

function cell(row, value, className = "") {
  const element = row.insertCell();
  if (className) element.className = className;
  if (value) element.textContent = value;
  return element;
}

function renderPage() {
  const start = page * pageSize;
  const end = Math.min(start + pageSize, filtered.length);
  const fragment = document.createDocumentFragment();
  for (let index = start; index < end; index++) {
    const { info, position, offset } = filtered[index];
    const row = document.createElement("tr");
    row.classList.toggle("flagged", info.flags.length > 0);
    const positionCell = cell(row, number.format(position), "position");
    const utf16 = document.createElement("small");
    utf16.textContent = "Offset " + number.format(offset);
    utf16.title = "Zero-based UTF-16 offset";
    positionCell.append(utf16);
    const glyphCell = cell(row, "", "glyph");
    const glyph = document.createElement("span");
    glyph.dir = "auto";
    glyph.textContent = info.glyph;
    glyphCell.append(glyph);
    glyphCell.dataset.placeholder = String(info.placeholder);
    cell(row, info.code, "point");
    const notes = cell(row, info.name, "notes");
    if (info.flags.length) {
      const flags = document.createElement("small");
      flags.textContent = info.flags.join(" · ");
      notes.append(flags);
    }
    cell(row, unicodeInspector.utf8(info.character), "bytes");
    fragment.append(row);
  }
  body.replaceChildren(fragment);
  tableWrap.scrollTop = 0;
  tableWrap.hidden = !filtered.length;
  empty.hidden = Boolean(filtered.length);
  empty.textContent = inspected.rows.length ? "No code points match this filter." : "Enter text to see its Unicode details.";
  pagination.hidden = !filtered.length;
  get("page-label").textContent = filtered.length ?
    number.format(start + 1) + "–" + number.format(end) + " of " + number.format(filtered.length) : "";
  previous.disabled = page === 0;
  next.disabled = end >= filtered.length;
}

function transform() {
  if (mode.value === "escape") {
    result.value = inspected.rows.map(({ info }) => info.escape).join("");
    transformStatus.textContent = "";
  } else if (mode.value === "ascii") {
    const { value, substitutions } = unicodeInspector.toAscii(source.value);
    result.value = value;
    transformStatus.textContent = substitutions ?
      "Replaced " + number.format(substitutions) + (substitutions === 1 ? " character with ?." : " characters with ?.") :
      (source.value && value !== source.value ? "Converted to ASCII." : "");
  } else {
    result.value = source.value.normalize(mode.value);
    transformStatus.textContent = source.value ? (result.value === source.value ? "Text is already in " : "Normalized to ") + mode.value + "." : "";
  }
  copy.disabled = !result.value;
}

function update() {
  cancelAnimationFrame(frame);
  clear.disabled = !source.value;
  copy.disabled = true;
  frame = requestAnimationFrame(() => {
    inspected = unicodeInspector.inspect(source.value);
    updateStats();
    filterRows();
    transform();
  });
}

source.addEventListener("input", update);
flagged.addEventListener("change", filterRows);
search.addEventListener("input", filterRows);
mode.addEventListener("change", transform);
previous.addEventListener("click", () => { page--; renderPage(); });
next.addEventListener("click", () => { page++; renderPage(); });
clear.addEventListener("click", () => {
  source.value = "";
  search.value = "";
  flagged.checked = false;
  update();
  source.focus();
});
get("example").addEventListener("click", () => {
  source.value = example;
  search.value = "";
  flagged.checked = false;
  update();
  source.focus();
});
copy.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(result.value);
    transformStatus.textContent = "Copied the transformed text.";
  } catch {
    result.select();
    transformStatus.textContent = "Use your device’s copy command to copy the selected text.";
  }
});
