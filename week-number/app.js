"use strict";

const get = (id) => document.getElementById(id);
const { day, dateKey, parseDate, isSupported, forDate, weekKey, parseWeek, localToday } = isoWeek;
const dateInput = get("date");
const picker = get("date-picker");
const weekInput = get("week");
const weekCode = get("week-code");
const weekRange = get("week-range");
const weekMonth = get("week-month");
const days = get("week-days");
const previous = get("previous");
const next = get("next");
const copy = get("copy");
const copyFallback = get("copy-fallback");
const copyText = get("copy-text");
const status = get("status");
const notation = dateNotation.create(navigator.language, new Intl.DateTimeFormat().resolvedOptions().timeZone);
for (const element of [dateInput, weekRange, weekMonth, days, copyText]) {
  element.lang = notation.locale;
}
get("date-hint").textContent = "For example, " + notation.example + ".";
dateInput.placeholder = notation.example;
let selected = localToday();
let today = selected;

function setError(input, message = "") {
  const output = get(input.id + "-message");
  output.textContent = message;
  output.hidden = !message;
  if (message) input.setAttribute("aria-invalid", "true");
  else input.removeAttribute("aria-invalid");
}

function selectorFor(timestamp) {
  return days.querySelector('[data-date="' + dateKey(timestamp) + '"]');
}

function markDays() {
  for (const button of days.children) {
    const current = button.dataset.date === dateKey(today);
    const pressed = button.dataset.date === dateKey(selected);
    button.setAttribute("aria-pressed", String(pressed));
    if (current) button.setAttribute("aria-current", "date");
    else button.removeAttribute("aria-current");
  }
}

function renderDays(week) {
  if (days.dataset.week !== weekKey(week)) {
    const buttons = [];
    for (let index = 0; index < 7; index++) {
      const timestamp = week.start + index * day;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "day";
      button.dataset.date = dateKey(timestamp);
      button.setAttribute("aria-label", notation.full.format(timestamp));
      button.disabled = !isSupported(timestamp);

      const name = document.createElement("span");
      name.className = "day-name";
      name.textContent = notation.weekday.format(timestamp);
      const number = document.createElement("time");
      number.dateTime = dateKey(timestamp);
      number.textContent = notation.number.format(new Date(timestamp).getUTCDate());
      button.append(name, number);
      buttons.push(button);
    }
    days.replaceChildren(...buttons);
    days.dataset.week = weekKey(week);
  }
  markDays();
}

function selectDate(timestamp, from) {
  selected = timestamp;
  today = localToday();
  const week = forDate(timestamp);
  if (from !== dateInput) dateInput.value = notation.format(timestamp);
  picker.value = dateKey(timestamp);
  if (from !== weekInput) weekInput.value = weekKey(week);
  setError(dateInput);
  setError(weekInput);
  if (weekCode.textContent !== weekKey(week)) {
    weekCode.textContent = weekKey(week);
    weekRange.textContent = notation.format(week.start) + " – " + notation.format(week.end);
    const firstMonth = notation.month.format(week.start);
    const lastMonth = notation.month.format(week.end);
    weekMonth.textContent = firstMonth === lastMonth ? firstMonth :
      (notation.month.formatRange?.(week.start, week.end) || firstMonth + " – " + lastMonth);
  }

  previous.disabled = !isSupported(week.start - 7 * day);
  next.disabled = !isSupported(week.start + 7 * day);
  copy.disabled = false;
  copyFallback.hidden = true;
  status.textContent = "";
  renderDays(week);
}

function readDate(input, committed) {
  let timestamp;
  let error;
  if (input === dateInput) {
    timestamp = notation.parse(input.value);
    error = "Enter a valid date, for example " + notation.example + ".";
    if (committed && timestamp !== undefined) dateInput.value = notation.format(timestamp);
  } else {
    try {
      timestamp = parseWeek(input.value);
    } catch (reason) {
      error = reason.message;
    }
  }
  if (timestamp !== undefined) {
    selectDate(timestamp, input);
    return;
  }
  copyFallback.hidden = true;
  copy.disabled = true;
  status.textContent = "";
  if (committed || /^\d{4}-W\d{2}$/i.test(input.value.trim())) {
    setError(input, error);
  } else {
    setError(input);
  }
}

for (const input of [dateInput, weekInput]) {
  input.addEventListener("input", () => readDate(input, false));
  input.addEventListener("change", () => readDate(input, true));
}

get("open-calendar").addEventListener("click", () => {
  picker.hidden = false;
  try {
    picker.showPicker();
  } catch {
    picker.classList.add("picker-visible");
    picker.focus();
  }
});

picker.addEventListener("change", () => {
  const timestamp = parseDate(picker.value);
  if (timestamp === undefined) return;
  selectDate(timestamp);
  picker.classList.remove("picker-visible");
  picker.hidden = true;
  get("open-calendar").focus();
});

function browse(amount) {
  const week = forDate(selected);
  const target = week.start + amount * 7 * day;
  if (!isSupported(target)) return;
  const sameWeekday = selected + amount * 7 * day;
  selectDate(isSupported(sameWeekday) ? sameWeekday : target);
}

previous.addEventListener("click", () => browse(-1));
next.addEventListener("click", () => browse(1));
get("today").addEventListener("click", () => selectDate(localToday()));
days.addEventListener("click", (event) => {
  const button = event.target.closest("[data-date]");
  if (!button) return;
  selectDate(parseDate(button.dataset.date));
});
days.addEventListener("keydown", (event) => {
  if (!event.target.matches("[data-date]") || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
  const candidate = parseDate(event.target.dataset.date) + (event.key === "ArrowRight" ? day : -day);
  if (!isSupported(candidate)) return;
  event.preventDefault();
  selectDate(candidate);
  selectorFor(candidate)?.focus();
});

copy.addEventListener("click", async () => {
  const week = forDate(selected);
  const text = weekKey(week) + " · " + notation.format(week.start) + " – " + notation.format(week.end);
  try {
    await navigator.clipboard.writeText(text);
    status.textContent = "Copied the week and date range.";
  } catch {
    copyText.value = text;
    copyFallback.hidden = false;
    copyText.focus();
    copyText.select();
    status.textContent = "Use your device’s copy command to copy the selected text.";
  }
});

window.addEventListener("focus", () => {
  const current = localToday();
  if (today !== current) {
    today = current;
    markDays();
  }
});
selectDate(selected);
