"use strict";

const get = (id) => document.getElementById(id);
const { categories, convertInput, fromBase } = unitConverter;
const categoryPicker = get("category");
const amount = get("amount");
const unitPicker = get("unit-picker");
const unitOptions = get("unit-options");
const precision = get("precision");
const output = get("result");
const unitOutput = get("result-unit");
const equivalents = get("equivalents");
const copy = get("copy");
const swap = get("swap");
const status = get("status");
const copyFallback = get("copy-fallback");
const copyText = get("copy-text");
let category;
let from;
let target;
let result;
let tiles = [];

const categoryIcons = {
  length: [0, 0], area: [1, 0], volume: [2, 0],
  mass: [0, 1], temperature: [1, 1], speed: [2, 1],
  time: [0, 2], data: [1, 2], pressure: [2, 2]
};
for (const [id, entry] of Object.entries(categories)) {
  const option = document.createElement("label");
  option.className = "measurement";
  const input = document.createElement("input");
  input.type = "radio";
  input.name = "measurement";
  input.value = id;
  input.className = "sr-only";
  input.checked = id === "length";
  input.addEventListener("change", () => {
    amount.value = "1";
    changeCategory(id);
  });
  const face = document.createElement("span");
  face.className = "measurement-face";
  const icon = document.createElement("span");
  icon.className = "measurement-icon";
  icon.style.backgroundPosition = categoryIcons[id].map((coordinate) => coordinate * 50 + "%").join(" ");
  icon.setAttribute("aria-hidden", "true");
  const label = document.createElement("span");
  label.textContent = entry.label;
  face.append(icon, label);
  option.append(input, face);
  categoryPicker.append(option);
}

function changeCategory(id) {
  category = categories[id];
  [from, target] = category.pair.map((selected) => category.units.find(({ symbol }) => symbol === selected));
  get("input-hint").textContent = "Type a number or add units, for example " + category.example + ".";
  tiles = category.units.map((unit) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "button equivalent";
    const label = document.createElement("span");
    label.textContent = unit.label;
    const value = document.createElement("strong");
    button.append(label, value);
    button.addEventListener("click", () => {
      target = unit;
      update();
    });
    return { unit, button, value };
  });
  equivalents.replaceChildren(...tiles.map(({ button }) => button));
  update();
}

function openUnitPicker(side) {
  const isFrom = side === "from";
  const selected = isFrom ? from : target;
  get("unit-picker-title").textContent = isFrom ? "Convert from" : "Convert to";
  let selectedButton;
  unitOptions.replaceChildren(...category.units.map((unit) => {
    const option = document.createElement("button");
    option.type = "button";
    option.className = "button unit-option";
    option.setAttribute("aria-pressed", String(unit === selected));
    if (unit === selected) selectedButton = option;
    const symbol = document.createElement("span");
    symbol.className = "unit-symbol";
    symbol.textContent = unit.symbol;
    const name = document.createElement("span");
    name.className = "unit-name";
    name.textContent = unit.label;
    option.append(symbol, name);
    option.addEventListener("click", () => {
      if (isFrom) from = unit;
      else target = unit;
      unitPicker.close();
      update();
    });
    return option;
  }));
  unitPicker.showModal();
  selectedButton?.focus();
}

for (const side of ["from", "to"]) {
  get(side).addEventListener("click", () => openUnitPicker(side));
}

unitOptions.addEventListener("keydown", (event) => {
  const buttons = Array.from(unitOptions.children);
  const index = buttons.indexOf(event.target);
  if (index < 0) return;
  let next;
  if (event.key === "Home") next = 0;
  else if (event.key === "End") next = buttons.length - 1;
  else if (event.key.startsWith("Arrow")) {
    const columns = getComputedStyle(unitOptions).gridTemplateColumns.split(" ").length;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[event.key];
    next = Math.min(buttons.length - 1, Math.max(0, index + step));
  } else return;
  event.preventDefault();
  buttons[next].focus();
});

function report(message = "", error = false) {
  status.textContent = message;
  status.dataset.state = error ? "error" : "";
}

function formatNumber(value) {
  if (!Number.isFinite(value)) return "Out of range";
  const absolute = Math.abs(value);
  return new Intl.NumberFormat(undefined, {
    maximumSignificantDigits: Number(precision.value),
    notation: absolute !== 0 && (absolute < 0.000001 || absolute >= 1e12) ? "scientific" : "standard",
    useGrouping: true
  }).format(value === 0 ? 0 : value);
}

function update() {
  for (const [side, unit] of [["from", from], ["to", target]]) {
    get(side + "-symbol").textContent = unit.symbol;
    get(side + "-name").textContent = unit.label;
  }
  copyFallback.hidden = true;
  amount.removeAttribute("aria-invalid");
  result = undefined;
  let input;
  try {
    input = convertInput(amount.value, category, from);
    report(input?.explicit ? "Using units from the value field." : "");
  } catch (error) {
    amount.setAttribute("aria-invalid", "true");
    report(error.message, true);
  }
  if (input) {
    const value = fromBase(input.base, target);
    if (Number.isFinite(value)) result = { value, symbol: target.symbol };
    else report("The selected conversion is outside the supported range.", true);
  }
  output.textContent = result ? formatNumber(result.value) : "—";
  unitOutput.textContent = result?.symbol || "";
  copy.disabled = swap.disabled = !result;
  equivalents.hidden = !input;
  get("empty-equivalents").hidden = Boolean(input);
  if (!input) return;

  for (const { unit, button, value } of tiles) {
    button.setAttribute("aria-pressed", String(unit === target));
    value.textContent = formatNumber(fromBase(input.base, unit)) + " " + unit.symbol;
  }
}

precision.addEventListener("change", update);
amount.addEventListener("input", update);
get("example").addEventListener("click", () => {
  amount.value = category.example;
  update();
  amount.focus();
});
swap.addEventListener("click", () => {
  if (!result) return;
  [from, target] = [target, from];
  amount.value = String(result.value);
  update();
});
copy.addEventListener("click", async () => {
  if (!result) return;
  const text = output.textContent + " " + result.symbol;
  try {
    await navigator.clipboard.writeText(text);
    report("Copied the result.");
  } catch {
    copyText.value = text;
    copyFallback.hidden = false;
    copyText.select();
    report("Use your device’s copy command to copy the selected result.");
  }
});

changeCategory("length");
