"use strict";

const get = (id) => document.getElementById(id);
const unix = get("unix");
const iso = get("iso");
const unit = get("unit");
const zone = get("zone");
const status = get("status");
const copyButtons = document.querySelectorAll("[data-copy]");
const compareZone = get("compare-zone");
const comparison = get("comparison");
const zoneStatus = get("zone-status");
const clear = get("clear");
const formatOptions = {
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  second: "2-digit",
  fractionalSecondDigits: 3,
  timeZoneName: "longOffset",
  calendar: "gregory"
};
const format = new Intl.DateTimeFormat(undefined, formatOptions);
let active = unix;
let currentDate;
const autoThreshold = 100000000000;

get("local-zone").textContent = "Local zone · " + format.resolvedOptions().timeZone;
const names = new Set(["UTC", "Europe/London", "America/New_York", "Asia/Tokyo", ...(Intl.supportedValuesOf?.("timeZone") || [])]);
for (const name of names) {
  const option = document.createElement("option");
  option.value = name;
  get("time-zones").append(option);
}

function detectedUnit(value) {
  return /^[+-]?\d+$/.test(value) && Math.abs(Number(value)) >= autoThreshold ? "milliseconds" : "seconds";
}

function unixValue(milliseconds) {
  const seconds = unixSeconds(milliseconds);
  return unit.value === "milliseconds" || (unit.value === "auto" && detectedUnit(seconds) === "milliseconds") ?
    String(milliseconds) : seconds;
}

function checkedDate(milliseconds) {
  const date = new Date(milliseconds);
  if (!Number.isFinite(date.getTime())) throw new Error("The time is outside the supported date range.");
  return date;
}

function parseUnix(value) {
  const interpretation = unit.value === "auto" ? detectedUnit(value) : unit.value;
  const match = /^([+-]?)(?:(\d+)(?:\.(\d{0,3}))?|\.(\d{1,3}))$/.exec(value);
  if (!match || (interpretation === "milliseconds" && !/^[+-]?\d+$/.test(value))) {
    throw new Error(interpretation === "seconds" ? "Enter seconds with up to three decimal places." : "Enter a whole number of milliseconds.");
  }
  const whole = Number(match[2] || 0);
  const fraction = Number((match[3] || match[4] || "").padEnd(3, "0"));
  const magnitude = interpretation === "seconds" ? whole * 1000 + fraction : whole;
  return checkedDate(match[1] === "-" ? -magnitude : magnitude);
}

function parseISO(value) {
  const match = /^([+-]\d{6}|\d{4})-(\d{2})-(\d{2})(?:[Tt ](\d{2}):(\d{2})(?::(\d{2})(?:[.,](\d{1,3}))?)?([Zz]|[+-]\d{2}(?::?\d{2})?)?)?$/.exec(value);
  if (!match) throw new Error("Use an ISO date and time, with up to three decimal places for seconds.");
  const [, yearText, monthText, dayText, hourText = "00", minuteText = "00", secondText = "00", fraction = "", offset] = match;
  const [year, month, day, hour, minute, second, ms] =
    [yearText, monthText, dayText, hourText, minuteText, secondText, fraction.padEnd(3, "0")].map(Number);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const monthDays = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const endOfDay = hour === 24 && minute === 0 && second === 0 && ms === 0;
  if (yearText === "-000000" || day < 1 || day > (monthDays[month - 1] || 0) || hour > 24 ||
      (hour === 24 && !endOfDay) || minute > 59 || second > 59) {
    throw new Error("Enter a valid calendar date and time.");
  }
  if (!offset && zone.value === "local") {
    const date = new Date(0);
    date.setFullYear(year, month - 1, day);
    date.setHours(hour, minute, second, ms);
    checkedDate(date.getTime());
    if (!endOfDay && (date.getFullYear() !== year || date.getMonth() !== month - 1 ||
        date.getDate() !== day || date.getHours() !== hour || date.getMinutes() !== minute)) {
      throw new Error("This local time does not exist. Use an explicit UTC offset or choose UTC.");
    }
    return date;
  }
  let offsetMinutes = 0;
  if (offset && offset.toUpperCase() !== "Z") {
    const digits = offset.slice(1).replace(":", "");
    const hours = Number(digits.slice(0, 2));
    const minutes = Number(digits.slice(2));
    if (hours > 23 || minutes > 59) throw new Error("Enter a valid UTC offset.");
    offsetMinutes = (hours * 60 + minutes) * (offset[0] === "-" ? -1 : 1);
  }
  const date = new Date(0);
  // A Gregorian 400-year cycle keeps the intermediate date in range even at Date's limits.
  const cycleYear = 2000 + ((year % 400) + 400) % 400;
  date.setUTCFullYear(cycleYear, month - 1, day);
  date.setUTCHours(hour, minute - offsetMinutes, second, ms);
  const cycleDays = (year - cycleYear) / 400 * 146097;
  return checkedDate(date.getTime() + cycleDays * 86400000);
}

function show(message, state = "") {
  status.textContent = message;
  status.dataset.state = state;
}

function unixSeconds(milliseconds) {
  const whole = Math.floor(Math.abs(milliseconds) / 1000);
  const fraction = String(Math.abs(milliseconds) % 1000).padStart(3, "0").replace(/0+$/, "");
  return (milliseconds < 0 ? "-" : "") + whole + (fraction ? "." + fraction : "");
}

function renderComparison() {
  const name = compareZone.value.trim();
  comparison.textContent = "—";
  zoneStatus.hidden = true;
  compareZone.removeAttribute("aria-invalid");
  if (name) {
    try {
      const options = { ...formatOptions, timeZone: name };
      if (currentDate?.getUTCFullYear() <= 1) options.era = "short";
      const other = new Intl.DateTimeFormat(undefined, options);
      if (currentDate) comparison.textContent = other.format(currentDate);
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      compareZone.setAttribute("aria-invalid", "true");
      zoneStatus.textContent = "Choose a time zone such as Europe/Athens or UTC.";
      zoneStatus.hidden = false;
    }
  }
  for (const button of copyButtons) button.disabled = get(button.dataset.copy).textContent === "—";
}

function render() {
  const alternate = active === unix ? iso : unix;
  const value = active.value.trim();
  clear.disabled = !unix.value && !iso.value;
  currentDate = undefined;
  get("unit-hint").hidden = unit.value !== "auto";
  let values = ["—", "—", "—", "—"];
  unix.removeAttribute("aria-invalid");
  iso.removeAttribute("aria-invalid");

  if (!value) {
    alternate.value = "";
    show("Enter a Unix timestamp or an ISO date and time.");
  } else {
    try {
      const date = active === unix ? parseUnix(value) : parseISO(value);
      const milliseconds = date.getTime();
      const seconds = unixSeconds(milliseconds);
      currentDate = date;
      const utc = date.toISOString();
      alternate.value = active === unix ? utc : unixValue(milliseconds);
      const local = date.getUTCFullYear() <= 1 ?
        new Intl.DateTimeFormat(undefined, { ...formatOptions, era: "short" }).format(date) : format.format(date);
      values = [seconds, String(milliseconds), utc, local];
      const message = active === unix && unit.value === "auto" ? "Interpreted as " + detectedUnit(value) + "." : "Time converted.";
      show(message, "success");
    } catch (error) {
      alternate.value = "";
      active.setAttribute("aria-invalid", "true");
      show(error.message, "error");
    }
  }

  ["seconds", "milliseconds", "utc", "local"].forEach((id, index) => {
    get(id).textContent = values[index];
  });
  renderComparison();
}

for (const input of [unix, iso]) {
  input.addEventListener("input", () => {
    active = input;
    render();
  });
}
unit.addEventListener("change", () => {
  // Preserve the instant when changing units for a valid timestamp.
  if (active === unix && currentDate && unit.value !== "auto") {
    unix.value = unixValue(currentDate.getTime());
  }
  render();
});
zone.addEventListener("change", render);
get("example").addEventListener("click", () => {
  active = iso;
  iso.value = new Date().toISOString();
  render();
  iso.focus();
});
clear.addEventListener("click", () => {
  unix.value = "";
  iso.value = "";
  active = unix;
  render();
  unix.focus();
});
compareZone.addEventListener("input", renderComparison);

for (const button of copyButtons) {
  button.addEventListener("click", async () => {
    const output = get(button.dataset.copy);
    try {
      await navigator.clipboard.writeText(output.textContent);
      show(button.getAttribute("aria-label").replace(/^Copy /, "Copied ") + ".", "success");
    } catch {
      const range = document.createRange();
      range.selectNodeContents(output);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      show("Value selected. Use your keyboard to copy it.", "error");
    }
  });
}
