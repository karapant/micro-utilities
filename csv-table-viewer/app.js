"use strict";

const byId = (id) => document.getElementById(id);
const delimiter = byId("delimiter");
const headers = byId("headers");
const search = byId("search");
const format = byId("format");
const tableWrap = byId("table-wrap");
const tableElement = byId("table");
const download = byId("download");
const copy = byId("copy");
const fileInput = byId("file");
const dropArea = byId("drop-area");

const delimiterLabels = { ",": "Comma", "\t": "Tab", ";": "Semicolon", "|": "Pipe" };
const example = 'Item,Category,SKU,Quantity,Notes\n' +
  'Notebook,Stationery,00124,48,"Ruled, A5"\n' +
  'Desk lamp,Lighting,00892,16,Warm white\n' +
  'Ceramic mug,Kitchen,00371,32,"Blue & white"\n' +
  'Storage tray,Desk,00406,24,"Stackable\nFits A4 paper"\n' +
  'Fountain pen,Stationery,00908,12,Medium nib';

let source = null;
let parsed = null;
let table = null;
let filtered = [];
let page = 0;
let importVersion = 0;
let downloading = false;

function message(id, text = "", error = false) {
  const element = byId(id);
  element.textContent = text;
  element.classList.toggle("error", error);
  element.hidden = !text;
}

function readTable() {
  parsed = null;
  message("import-message");
  if (source) {
    try {
      const separator = delimiter.value === "tab" ? "\t" : delimiter.value;
      parsed = TableFormats.parse(source.text, separator);
      if (parsed.uneven) {
        message("import-message", parsed.uneven.toLocaleString() +
          (parsed.uneven === 1 ? " record has" : " records have") +
          " a different number of fields from the first record. Missing cells are shown blank.");
      }
    } catch (error) {
      message("import-message", error.message, true);
    }
  }
  updateTable();
}

function updateTable() {
  message("export-message");
  table = null;
  if (parsed) {
    const { rows, columns } = parsed;
    const padded = rows.map((row) => row.length === columns ? row :
      [...row, ...Array(columns - row.length).fill("")]);
    table = {
      headers: headers.checked ? padded[0] : null,
      rows: headers.checked ? padded.slice(1) : padded,
      columns,
    };
  }
  search.disabled = !table;
  format.disabled = !table;
  updateButtons();

  const meta = byId("table-meta");
  meta.hidden = !table;
  if (table) {
    meta.textContent = [
      source.name,
      table.rows.length.toLocaleString() + (table.rows.length === 1 ? " row" : " rows"),
      table.columns.toLocaleString() + (table.columns === 1 ? " column" : " columns"),
      delimiterLabels[parsed.delimiter],
    ].join(" · ");
  }
  filterRows();
}

function filterRows() {
  const query = search.value.trim().toLowerCase();
  filtered = [];
  table?.rows.forEach((row, index) => {
    if (!query || row.some((value) => value.toLowerCase().includes(query))) filtered.push(index);
  });
  page = 0;
  renderPage();
}

function addRow(parent, values, heading, index) {
  const row = parent.insertRow();
  const number = document.createElement("th");
  number.scope = heading ? "col" : "row";
  number.className = "row-index";
  number.textContent = heading ? "#" : (index + 1).toLocaleString();
  row.append(number);
  for (const [column, value] of values.entries()) {
    const cell = document.createElement(heading ? "th" : "td");
    if (heading) cell.scope = "col";
    const content = document.createElement("div");
    content.className = "cell";
    content.textContent = heading && value === "" ? "Column " + (column + 1) : value;
    cell.append(content);
    row.append(cell);
  }
}

function renderPage() {
  const empty = byId("empty");
  const foot = byId("table-foot");
  tableElement.replaceChildren();
  tableWrap.hidden = !table;
  empty.hidden = Boolean(table);
  foot.hidden = !table;
  if (!table) {
    empty.textContent = source ? "Check the import message or choose a delimiter." :
      "Open a file or paste data to see your table.";
    return;
  }

  const perPage = Math.max(1, Math.min(50, Math.floor(4000 / table.columns)));
  const start = page * perPage;
  const end = Math.min(start + perPage, filtered.length);
  const pages = Math.ceil(filtered.length / perPage);
  const heading = table.headers || Array.from({ length: table.columns }, () => "");
  addRow(tableElement.createTHead(), heading, true);
  const body = tableElement.createTBody();
  for (const index of filtered.slice(start, end)) addRow(body, table.rows[index], false, index);
  tableWrap.scrollTop = 0;
  const range = filtered.length ? "Rows " + (start + 1).toLocaleString() + "–" +
    end.toLocaleString() + " of " + filtered.length.toLocaleString() :
    table.rows.length ? "No rows match your filter." : "No data rows.";
  byId("row-range").textContent = range +
    (search.value.trim() ? " Exports include the full table." : "");
  byId("pagination").hidden = pages <= 1;
  byId("page-number").textContent = "Page " + (page + 1) + " of " + pages;
  byId("previous").disabled = page === 0;
  byId("next").disabled = page >= pages - 1;
}

function loadText(text, name) {
  source = { text, name };
  search.value = "";
  readTable();
}

async function loadFile(file) {
  if (!file) return;
  const version = ++importVersion;
  message("import-message", "Reading " + file.name + "…");
  try {
    const buffer = await file.arrayBuffer();
    if (version !== importVersion) return;
    const [first, second] = new Uint8Array(buffer, 0, Math.min(buffer.byteLength, 2));
    const encoding = first === 0xff && second === 0xfe ? "utf-16le" :
      first === 0xfe && second === 0xff ? "utf-16be" : "utf-8";
    const text = new TextDecoder(encoding, { fatal: true }).decode(buffer);
    loadText(text, file.name);
  } catch {
    if (version === importVersion) {
      message("import-message", "Could not read " + file.name + ". Check that it is UTF-8 or UTF-16 with a byte-order mark.", true);
    }
  }
}

function updateButtons() {
  copy.disabled = !table || format.value === "xlsx" || !navigator.clipboard?.writeText;
  copy.title = format.value === "xlsx" ? "Excel files are available as downloads" :
    !navigator.clipboard?.writeText ? "Clipboard unavailable in this browser context" : "";
  download.disabled = !table || downloading;
}

function saveFile(blob, name) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

byId("open").addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", () => {
  loadFile(fileInput.files[0]);
  fileInput.value = "";
});
byId("example").addEventListener("click", () => {
  importVersion++;
  delimiter.value = "auto";
  headers.checked = true;
  loadText(example, "inventory.csv");
});
byId("import-paste").addEventListener("click", () => {
  importVersion++;
  loadText(byId("source").value, "Pasted data");
});
delimiter.addEventListener("change", readTable);
headers.addEventListener("change", updateTable);
search.addEventListener("input", filterRows);
byId("previous").addEventListener("click", () => { page--; renderPage(); });
byId("next").addEventListener("click", () => { page++; renderPage(); });

for (const eventName of ["dragover", "dragleave", "drop"]) {
  dropArea.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropArea.classList.toggle("dragging", eventName === "dragover");
    if (eventName === "drop") loadFile(event.dataTransfer.files[0]);
  });
}

format.addEventListener("change", () => {
  message("export-message");
  updateButtons();
});

copy.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(TableFormats.exports[format.value].format(table));
    message("export-message", "Copied table to clipboard.");
  } catch {
    message("export-message", "Could not copy to the clipboard. Use Download to save the table.", true);
  }
});

download.addEventListener("click", async () => {
  const selection = format.value;
  const exportFormat = TableFormats.exports[selection];
  const baseName = source.name.replace(/\.[^.]+$/, "") || "table";
  const name = baseName + "." + (exportFormat?.extension || "xlsx");
  message("export-message");
  downloading = true;
  updateButtons();
  try {
    const blob = exportFormat ? new Blob([exportFormat.format(table)], { type: exportFormat.type }) :
      await TableXlsx.create(table);
    saveFile(blob, name);
    message("export-message", "Downloaded " + name + ".");
  } catch (error) {
    message("export-message", error.message || "Could not export the table.", true);
  } finally {
    downloading = false;
    updateButtons();
  }
});
