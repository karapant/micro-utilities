"use strict";

const get = (id) => document.getElementById(id);
const search = get("zone-search");
const options = get("zone-options");
const popup = get("zone-popup");
const placeStatus = get("place-status");
const reference = get("reference");
const dateInput = get("date");
const timeInput = get("time");
const format = get("format");
const duration = get("duration");
const axis = get("axis");
const board = get("board");
const scroll = get("board-scroll");
const rows = get("rows");
const scrub = get("scrub");
const dialog = get("zone-dialog");
const suggestions = get("suggestions");
const exportStatus = get("export-status");

const { minute, day, parts, canonical, shiftDay, daySpan, isWorking, profile, highlights,
  wallChoices, candidates, clockValue, readClock, shortDate, longDate } = timeMath;
const defaults = { start: 540, end: 1020, weekends: false };
const defaultHighlights = {
  work: { enabled: true, start: 540, end: 1020 },
  rest: { enabled: true, start: 1320, end: 420 }
};
const storageKey = "micro-websites.timezone-comparison.v1";
const exportHint = "Share the selected time and duration.";
let localZone = browserZone();
const popular = ["UTC", "America/New_York", "America/Chicago", "America/Los_Angeles", "America/Toronto",
  "America/Mexico_City", "America/Sao_Paulo", "Europe/London", "Europe/Paris", "Europe/Berlin",
  "Europe/Athens", "Europe/Kyiv", "Africa/Cairo", "Africa/Johannesburg", "Asia/Dubai",
  "Asia/Karachi", "Asia/Kolkata", "Asia/Kathmandu", "Asia/Singapore", "Asia/Shanghai",
  "Asia/Hong_Kong", "Asia/Tokyo", "Asia/Seoul", "Australia/Sydney", "Pacific/Auckland"];
const aliases = {
  "America/New_York": "nyc eastern",
  "America/Chicago": "central",
  "America/Los_Angeles": "la pacific san francisco seattle",
  "Asia/Kolkata": "calcutta india delhi mumbai bangalore bengaluru",
  "Asia/Shanghai": "china beijing",
  "Europe/London": "uk united kingdom",
  UTC: "coordinated universal time gmt"
};
const preferredNames = new Map(
  ["America/Nuuk", "Asia/Ho_Chi_Minh", "Asia/Kathmandu", "Asia/Kolkata", "Asia/Yangon",
    "Europe/Kyiv", "Pacific/Chuuk", "Pacific/Pohnpei"].map((id) => [canonical(id), id])
);
const defaultsZones = [...new Set([localZone, ...["America/New_York", "Europe/London", "Asia/Tokyo"].map(canonical)])];
const locations = [...new Map([localZone, ...popular, ...(Intl.supportedValuesOf?.("timeZone") || [])].map((id) => {
  const resolved = canonical(id);
  return [resolved, resolved];
})).values()];
const state = restore();
pinBrowserZone();
let instant = nowMinute();
let live = true;
let dayKey = "";
let span;
let rowViews = [];
let editing;
let editingButton;
let searchResults = [];
let activeOption = -1;
let placeLookup;
const placeCache = new Map();
let suggestionKey = "";

format.value = state.format;
duration.value = String(state.duration);

function city(id) {
  return (preferredNames.get(id) || id).split("/").at(-1).replaceAll("_", " ");
}

function zoneLabel(id) {
  return city(id) + (id === localZone ? " (local)" : "");
}

function zoneKey(zone) {
  return zone.placeId ? "place-" + zone.placeId : zone.id;
}

function isBrowserRow(zone) {
  return zoneKey(zone) === localZone;
}

function placeLabel(zone, compact = false) {
  if (!zone.placeId) return zoneLabel(zone.id);
  const area = compact ? zone.area.split(", ")[0] : zone.area;
  return [zone.name, area].filter(Boolean).join(", ");
}

function nowMinute() {
  return Math.floor(Date.now() / minute) * minute;
}

function restoreHighlights(saved) {
  return Object.fromEntries(Object.entries(defaultHighlights).map(([name, defaults]) => {
    const window = saved?.[name];
    const { start, end } = window || {};
    const valid = [start, end].every((value) => Number.isInteger(value) && value >= 0 && value < 1440) && start !== end;
    return [name, { ...(valid ? { start, end } : defaults), enabled: window?.enabled !== false }];
  }));
}

function restore() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    const zones = new Map();
    for (const zone of saved?.zones || []) {
      if (typeof zone.id !== "string" || ![zone.start, zone.end].every((value) =>
        Number.isInteger(value) && value >= 0 && value < 1440) || zone.start === zone.end) continue;
      const id = canonical(zone.id);
      const entry = { id, start: zone.start, end: zone.end, weekends: zone.weekends === true };
      if (Number.isSafeInteger(zone.placeId) && zone.placeId > 0 && typeof zone.name === "string" && zone.name.trim()) {
        entry.placeId = zone.placeId;
        entry.name = zone.name;
        entry.area = typeof zone.area === "string" ? zone.area : "";
      }
      zones.set(zoneKey(entry), entry);
    }
    if (zones.size) {
      return {
        zones: [...zones.values()],
        format: saved.format === "12" ? "12" : "24",
        duration: [15, 30, 45, 60, 90, 120].includes(saved.duration) ? saved.duration : 30,
        highlights: restoreHighlights(saved.highlights)
      };
    }
  } catch {
    // The board works without browser storage.
  }
  return { zones: defaultsZones.map((id) => ({ id, ...defaults })), format: "24", duration: 30,
    highlights: restoreHighlights() };
}

function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    // Keep settings in memory for the current page.
  }
}

function report(message = "", error = false) {
  const status = get("status");
  status.textContent = message;
  status.dataset.state = error ? "error" : "";
}

function clock(minutes, compact = false) {
  if (state.format === "24") return clockValue(minutes);
  const hour = Math.floor(minutes / 60);
  const seconds = String(minutes % 60).padStart(2, "0");
  if (compact && seconds === "00") return (hour % 12 || 12) + (hour < 12 ? "a" : "p");
  return (hour % 12 || 12) + ":" + seconds + (hour < 12 ? " AM" : " PM");
}

function dayStamp(local) {
  const date = new Date(0);
  date.setUTCFullYear(local.year, local.month - 1, local.day);
  return date.getTime();
}

function rangeLabel(start, end, zone, includeDate = false) {
  const from = parts(start, zone);
  const to = parts(end, zone);
  const date = includeDate ? shortDate.format(dayStamp(from)) + ", " : "";
  const fromOffset = from.offset === to.offset ? "" : " " + from.offset;
  const toDate = from.date === to.date ? "" : shortDate.format(dayStamp(to)) + ", ";
  return date + clock(from.minutes) + fromOffset + " – " + toDate + clock(to.minutes) + " " + to.offset;
}

function browserZone() {
  return canonical(new Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
}

function pinBrowserZone() {
  const local = state.zones.find(isBrowserRow) || { id: localZone, ...defaults };
  state.zones = [local, ...state.zones.filter((zone) => !isBrowserRow(zone))];
  reference.textContent = preferredNames.get(localZone) || localZone;
}

function updateBrowserZone() {
  const current = browserZone();
  if (current === localZone) return false;
  localZone = current;
  pinBrowserZone();
  if (dialog.open) get("remove-zone").disabled = isBrowserRow(editing);
  dateInput.removeAttribute("aria-invalid");
  timeInput.removeAttribute("aria-invalid");
  report();
  refresh(true, true);
  dateInput.value = dayKey;
  timeInput.value = clockValue(parts(instant, localZone).minutes);
  return true;
}

function percent(index) {
  return (100 * index / span.size) + "%";
}

function gradient(segments) {
  if (segments.length === 1) return "var(--" + segments[0].color + ")";
  const stops = segments.map(({ index, color }, position) => {
    return "var(--" + color + ") " + percent(index) + " " +
      percent(segments[position + 1]?.index ?? span.size);
  });
  return "linear-gradient(to right, " + stops.join(", ") + ")";
}

function renderHighlights() {
  for (const view of rowViews) {
    const segments = highlights(view.profile.localMinutes, state.highlights);
    view.track.style.setProperty("--schedule", gradient(segments));
  }
  for (const name of Object.keys(state.highlights)) {
    get("legend-" + name).hidden = !state.highlights[name].enabled;
  }
}

function tick(text, index, shift = false) {
  const label = document.createElement("span");
  label.textContent = text;
  label.style.left = percent(index);
  if (shift) label.dataset.shift = "true";
  return label;
}

function renderAxis() {
  const labels = [];
  let previousOffset;
  for (let index = 0; index < span.size; index += 60) {
    const local = parts(span.start + index * minute, localZone);
    const shift = previousOffset !== undefined && previousOffset !== local.offset;
    previousOffset = local.offset;
    if (shift || index % 120 === 0) {
      const label = tick(clock(local.minutes, true), index, shift);
      label.title = clock(local.minutes) + " " + local.offset;
      labels.push(label);
    }
  }
  axis.replaceChildren(...labels);
  board.style.setProperty("--hour-width", percent(60));
}

function renderRows(rebuild) {
  if (rebuild) {
    rowViews = state.zones.map((zone) => {
      const row = get("row-template").content.firstElementChild.cloneNode(true);
      const button = row.querySelector(".city-settings");
      const track = row.querySelector(".zone-timeline");
      row.dataset.zone = zone.id;
      row.dataset.location = zoneKey(zone);
      const name = row.querySelector(".zone-name");
      name.textContent = placeLabel(zone, true);
      name.title = placeLabel(zone) + " · " + zone.id;
      button.setAttribute("aria-label", "Settings for " + (zone.placeId ? placeLabel(zone) : city(zone.id)));
      button.title = "Working hours and removal";
      button.addEventListener("click", () => editZone(zone, button));
      return {
        zone, row, track,
        localTime: row.querySelector(".zone-time"),
        offset: row.querySelector(".zone-offset"),
        date: row.querySelector(".zone-day")
      };
    });
    rows.replaceChildren(...rowViews.map((view) => view.row));
  }
  for (const view of rowViews) {
    view.profile = profile(span, view.zone);
    const labels = [];
    for (let index = 0; index < span.size; index += 240) {
      const local = parts(span.start + index * minute, view.zone.id);
      labels.push(tick(clock(local.minutes, true), index));
    }
    view.track.replaceChildren(...labels);
  }
  renderHighlights();
}

function showSelection(scrollIntoView = false) {
  const local = parts(instant, localZone);
  const offset = Math.max(0, Math.min(span.size - 1, Math.round((instant - span.start) / minute)));
  const mode = get("clock-mode");
  mode.textContent = live ? "Live · " + zoneLabel(localZone) : "Planning · " + zoneLabel(localZone);
  mode.dataset.live = String(live);
  const heroTime = get("hero-time");
  heroTime.textContent = clock(local.minutes);
  heroTime.dateTime = new Date(instant).toISOString();
  get("hero-offset").textContent = local.offset;
  get("hero-date").textContent = longDate.format(dayStamp(local));
  get("now").disabled = live;
  scrub.max = span.size - 1;
  scrub.value = offset;
  scrub.setAttribute("aria-valuetext", rangeLabel(instant, instant + state.duration * minute, localZone, true));
  if (document.activeElement !== timeInput || !live) timeInput.value = clockValue(local.minutes);
  board.style.setProperty("--cursor-position", percent(offset));
  board.style.setProperty("--range-end", percent(Math.min(span.size, offset + state.duration)));
  board.dataset.planning = String(!live);
  let count = 0;
  for (const view of rowViews) {
    const wall = parts(instant, view.zone.id);
    const delta = Math.round((dayStamp(wall) - dayStamp(local)) / day);
    view.localTime.textContent = clock(wall.minutes);
    view.localTime.dateTime = heroTime.dateTime;
    view.offset.textContent = wall.offset;
    view.date.textContent = shortDate.format(dayStamp(wall)) + (delta === 0 ? "" : " · " + (delta > 0 ? "+" : "−") + Math.abs(delta) + " day" + (Math.abs(delta) === 1 ? "" : "s"));
    view.date.dataset.rollover = String(delta !== 0);
    if (isWorking(wall, view.zone)) count++;
  }
  get("hero-count").textContent = count + " of " + state.zones.length;
  renderSuggestions();
  if (scrollIntoView) revealCursor();
}

function renderSuggestions() {
  const first = live ? Math.max(0, Math.round((instant - span.start) / minute)) : 0;
  const key = [first, live, state.duration, state.format].join("/");
  if (key !== suggestionKey) {
    suggestionKey = key;
    const active = suggestions.contains(document.activeElement) ? document.activeElement.dataset.start : undefined;
    const items = candidates(span, rowViews.map((view) => view.profile), state.duration, first);
    suggestions.replaceChildren(...items.map((item) => {
      const start = span.start + item.start * minute;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "button slot";
      button.dataset.start = start;
      const label = document.createElement("span");
      label.className = "slot-time";
      label.textContent = rangeLabel(start, start + state.duration * minute, localZone);
      const count = document.createElement("span");
      count.className = "slot-count";
      count.textContent = item.count + " of " + state.zones.length + " available";
      button.append(label, count);
      button.addEventListener("click", () => moveTo(start));
      return button;
    }));
    if (active) {
      const replacement = [...suggestions.children].find((button) => button.dataset.start === active);
      (replacement || suggestions.firstElementChild || get("duration")).focus({ preventScroll: true });
    }
    const empty = get("meeting-empty");
    empty.hidden = items.length > 0;
    empty.textContent = live ? "No remaining slots today fit these hours. Choose another date or adjust working hours." :
      "No slots on this date fit these hours. Choose another date or adjust working hours.";
  }
  for (const button of suggestions.children) button.setAttribute("aria-pressed", String(Number(button.dataset.start) === instant));
}

function revealCursor() {
  const area = scroll.getBoundingClientRect();
  const track = axis.getBoundingClientRect();
  const x = track.left + track.width * (instant - span.start) / (span.end - span.start);
  const leftEdge = area.left + document.querySelector(".axis-city").getBoundingClientRect().width;
  if (x < leftEdge + 12 || x > area.right - 12) {
    scroll.scrollLeft += x - (leftEdge + area.right) / 2;
  }
}

function refresh(rebuild = false, reveal = false) {
  const key = parts(instant, localZone).date;
  if (key !== dayKey || rebuild) {
    dayKey = key;
    span = daySpan(key, localZone);
    if (document.activeElement !== dateInput || !live) dateInput.value = key;
    renderAxis();
    renderRows(rebuild);
    get("board-hint").textContent = span.size === 1440 ? "The timeline follows " + zoneLabel(localZone) + "." :
      "The clocks change on this date. The timeline spans " + span.size / 60 + " hours in " + city(localZone) + ".";
    suggestionKey = "";
  }
  showSelection(reveal);
}

function moveTo(timestamp, reveal = true, message = "") {
  live = false;
  instant = timestamp;
  dateInput.removeAttribute("aria-invalid");
  timeInput.removeAttribute("aria-invalid");
  report(message);
  exportStatus.textContent = exportHint;
  refresh(false, reveal);
  dateInput.value = dayKey;
}

function chooseWall(date, minutes, dateField) {
  try {
    const target = daySpan(date, localZone);
    const matches = wallChoices(minutes, target, localZone);
    if (!matches.length && !dateField) {
      timeInput.setAttribute("aria-invalid", "true");
      report("That local time is skipped when the clocks change. Choose a different time.", true);
      return;
    }
    const selected = matches.includes(instant) ? instant : matches[0] ?? target.start;
    const message = matches.length > 1 ? "This time occurs twice. Use the timeline to select the other occurrence." :
      !matches.length ? "The previous time is skipped on this date. Showing the first local time." : "";
    moveTo(selected, true, message);
  } catch (error) {
    dateInput.setAttribute("aria-invalid", "true");
    report(error.message, true);
  }
}

function changeDay(amount) {
  try {
    const next = shiftDay(dayKey, amount);
    chooseWall(next, parts(instant, localZone).minutes, true);
  } catch (error) {
    report(error.message, true);
  }
}

dateInput.addEventListener("change", () => {
  if (dateInput.value) chooseWall(dateInput.value, parts(instant, localZone).minutes, true);
});
timeInput.addEventListener("change", () => {
  if (timeInput.value) chooseWall(dayKey, readClock(timeInput.value), false);
});
get("previous-day").addEventListener("click", () => changeDay(-1));
get("next-day").addEventListener("click", () => changeDay(1));
get("now").addEventListener("click", () => {
  live = true;
  instant = nowMinute();
  dateInput.removeAttribute("aria-invalid");
  timeInput.removeAttribute("aria-invalid");
  report();
  exportStatus.textContent = exportHint;
  refresh(false, true);
  dateInput.value = dayKey;
});
format.addEventListener("change", () => {
  state.format = format.value;
  persist();
  renderAxis();
  renderRows(false);
  showSelection();
});
duration.addEventListener("change", () => {
  state.duration = Number(duration.value);
  persist();
  exportStatus.textContent = exportHint;
  showSelection();
});
scrub.addEventListener("input", () => moveTo(span.start + Number(scrub.value) * minute));
board.addEventListener("click", (event) => {
  const track = event.target.closest(".timeline");
  if (!track) return;
  const rect = track.getBoundingClientRect();
  const minutes = Math.round((event.clientX - rect.left) / rect.width * span.size / 15) * 15;
  moveTo(span.start + Math.max(0, Math.min(span.size - 1, minutes)) * minute, false);
});

function setActiveOption(index) {
  activeOption = index;
  for (const item of options.children) item.setAttribute("aria-selected", String(item === options.children[index]));
  const item = options.children[index];
  if (item) {
    search.setAttribute("aria-activedescendant", item.id);
    if (item.offsetTop < options.scrollTop || item.offsetTop + item.offsetHeight > options.scrollTop + options.clientHeight) {
      options.scrollTop = item.offsetTop - options.clientHeight / 2 + item.offsetHeight / 2;
    }
  } else {
    search.removeAttribute("aria-activedescendant");
  }
}

function cancelLookup() {
  if (!placeLookup) return;
  clearTimeout(placeLookup.timer);
  placeLookup.controller?.abort();
  placeLookup = undefined;
}

function closeOptions() {
  cancelLookup();
  popup.hidden = true;
  search.setAttribute("aria-expanded", "false");
  setActiveOption(-1);
}

function normalized(text) {
  return text.toLowerCase().normalize("NFKD").replace(/\p{Diacritic}/gu, "").replace(/[_/]+/g, " ").trim();
}

function selectedPlace(candidate) {
  return state.zones.find((zone) => zoneKey(zone) === zoneKey(candidate) ||
    (zone.id === candidate.id && Boolean(zone.placeId) !== Boolean(candidate.placeId) &&
      normalized(zone.name || city(zone.id)) === normalized(candidate.name || city(candidate.id))));
}

function localResults(query) {
  const input = normalized(query);
  const terms = input.split(/\s+/);
  const results = locations.filter((id) => {
    const preferred = preferredNames.get(id) || id;
    const names = normalized(id + " " + preferred + " " + (aliases[preferred] || ""));
    return !selectedPlace({ id }) && terms.every((term) => names.includes(term));
  });
  results.sort((a, b) => Number(normalized(city(b)).startsWith(input)) - Number(normalized(city(a)).startsWith(input)));
  return results.slice(0, 12).map((id) => ({ id }));
}

function explicitZone(query) {
  try {
    return canonical(query.replaceAll(" ", "_"));
  } catch {
    return undefined;
  }
}

function renderOptions(lookup) {
  const previous = searchResults[activeOption];
  const places = (lookup.places || []).filter((place) => !selectedPlace(place));
  const zones = lookup.local.filter((zone) => !places.some((place) =>
    place.id === zone.id && normalized(place.name) === normalized(city(zone.id))));
  searchResults = [...places, ...zones].slice(0, 12);
  options.replaceChildren(...searchResults.map((entry, index) => {
    const item = document.createElement("li");
    item.id = "zone-option-" + index;
    item.setAttribute("role", "option");
    item.dataset.index = index;
    const name = document.createElement("span");
    name.textContent = entry.name || city(entry.id);
    const details = document.createElement("small");
    details.textContent = entry.area ? entry.area + " · " + entry.id : entry.id;
    item.append(name, details);
    return item;
  }));
  const message = lookup.message || (lookup.query && !searchResults.length ? "No matching places or time zones." : "");
  placeStatus.textContent = message;
  placeStatus.hidden = !message;
  popup.hidden = !searchResults.length && !message;
  search.setAttribute("aria-expanded", String(!popup.hidden));
  setActiveOption(previous ? searchResults.findIndex((entry) => zoneKey(entry) === zoneKey(previous)) : -1);
}

function parsePlaces(results) {
  const places = new Map();
  for (const result of results) {
    if (!Number.isSafeInteger(result?.id) || result.id <= 0 ||
        typeof result.name !== "string" || !result.name.trim() || typeof result.timezone !== "string") continue;
    try {
      const id = canonical(result.timezone);
      const area = [...new Set([result.admin1, result.country || result.country_code])]
        .filter((name) => typeof name === "string" && name && name !== result.name).join(", ");
      places.set(result.id, { id, placeId: result.id, name: result.name, area });
    } catch {
      // Only offer locations whose time zones can be converted by this browser.
    }
  }
  return [...places.values()];
}

async function fetchPlaces(lookup) {
  clearTimeout(lookup.timer);
  if (lookup.controller) return;
  const controller = new AbortController();
  lookup.controller = controller;
  const timeout = setTimeout(() => controller.abort(), 6500);
  const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.search = new URLSearchParams({ name: lookup.query, count: "12", language: "en" });
  try {
    const response = await fetch(url, { signal: controller.signal, credentials: "omit", referrerPolicy: "no-referrer" });
    if (!response.ok) throw new Error("Place search failed");
    const result = await response.json();
    if (!result || result.error || (result.results !== undefined && !Array.isArray(result.results))) {
      throw new Error("Invalid place search response");
    }
    lookup.places = parsePlaces(result.results || []);
    if (placeCache.size >= 24) placeCache.delete(placeCache.keys().next().value);
    placeCache.set(lookup.query, lookup.places);
    lookup.message = "";
  } catch {
    lookup.failed = true;
    lookup.message = "Place search is unavailable. Try again or enter a time zone.";
  } finally {
    clearTimeout(timeout);
    lookup.pending = false;
    if (placeLookup === lookup) renderOptions(lookup);
  }
}

function showOptions() {
  cancelLookup();
  const query = search.value.trim();
  const places = placeCache.get(query);
  const pending = query.length >= 2 && !explicitZone(query) && !places;
  const lookup = { query, local: localResults(query), places, pending, message: pending ? "Searching places…" : "" };
  placeLookup = lookup;
  activeOption = -1;
  renderOptions(lookup);
  if (pending) lookup.timer = setTimeout(() => fetchPlaces(lookup), 300);
}

function addPlace(entry) {
  if (selectedPlace(entry)) {
    report(placeLabel(entry) + " is already on the board.", true);
    return;
  }
  state.zones.push({ ...entry, ...defaults });
  persist();
  search.value = "";
  search.removeAttribute("aria-invalid");
  search.focus();
  closeOptions();
  refresh(true);
  report("Added " + placeLabel(entry) + ".");
}

search.addEventListener("focus", showOptions);
search.addEventListener("input", () => {
  search.removeAttribute("aria-invalid");
  showOptions();
});
search.addEventListener("keydown", (event) => {
  if (event.key === "Escape" || event.key === "Tab") {
    closeOptions();
    return;
  }
  if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
  event.preventDefault();
  if (popup.hidden) showOptions();
  if (searchResults.length) {
    const delta = event.key === "ArrowDown" ? 1 : -1;
    const start = activeOption < 0 && delta < 0 ? 0 : activeOption;
    setActiveOption((start + delta + searchResults.length) % searchResults.length);
  }
});
options.addEventListener("mousedown", (event) => event.preventDefault());
options.addEventListener("click", (event) => {
  const item = event.target.closest("[data-index]");
  if (item) addPlace(searchResults[Number(item.dataset.index)]);
});
document.addEventListener("pointerdown", (event) => {
  if (!event.target.closest("#zone-form")) closeOptions();
});
get("zone-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const choice = !popup.hidden && searchResults[activeOption];
  if (choice) {
    addPlace(choice);
    return;
  }
  const query = search.value.trim();
  const id = query && explicitZone(query);
  if (id) {
    addPlace({ id });
    return;
  }
  search.focus();
  if (placeLookup?.query !== query) showOptions();
  if (placeLookup.failed && !searchResults.length) showOptions();
  if (placeLookup.pending) {
    fetchPlaces(placeLookup);
  } else if (query && searchResults.length === 1) {
    addPlace(searchResults[0]);
  } else if (query && searchResults.length > 1) {
    placeLookup.message = "Choose a result, or narrow it by adding a region or country after a comma.";
    renderOptions(placeLookup);
  } else if (query) {
    search.setAttribute("aria-invalid", "true");
  }
});

function editZone(zone, button) {
  editing = zone;
  editingButton = button;
  get("dialog-zone").textContent = placeLabel(zone) + " · " + zone.id;
  get("work-start").value = clockValue(zone.start);
  get("work-end").value = clockValue(zone.end);
  get("weekends").checked = zone.weekends;
  get("hours-error").hidden = true;
  get("remove-zone").disabled = isBrowserRow(zone);
  dialog.showModal();
}

get("hours-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const start = readClock(get("work-start").value);
  const end = readClock(get("work-end").value);
  if (start === end) {
    get("hours-error").textContent = "Choose different start and end times.";
    get("hours-error").hidden = false;
    return;
  }
  Object.assign(editing, { start, end, weekends: get("weekends").checked });
  persist();
  dialog.close();
  renderRows(false);
  suggestionKey = "";
  showSelection();
  report("Updated working hours for " + placeLabel(editing) + ".");
});
get("cancel-hours").addEventListener("click", () => dialog.close());
dialog.addEventListener("close", () => {
  if (editingButton?.isConnected) editingButton.focus();
  else if (document.activeElement === document.body) search.focus();
});
get("remove-zone").addEventListener("click", () => {
  if (isBrowserRow(editing)) return;
  state.zones = state.zones.filter((zone) => zoneKey(zone) !== zoneKey(editing));
  persist();
  dialog.close();
  refresh(true);
  search.focus();
  report("Removed " + placeLabel(editing) + ".");
});

function meetingText(start) {
  const end = start + state.duration * minute;
  return ["Meeting · " + state.duration + " minutes", ...state.zones.map((zone) =>
    (zone.placeId ? placeLabel(zone) : city(zone.id)) + " — " + rangeLabel(start, end, zone.id, true))].join("\n");
}

get("copy").addEventListener("click", async () => {
  const text = meetingText(instant);
  try {
    await navigator.clipboard.writeText(text);
    exportStatus.textContent = "Copied the meeting time in all selected zones.";
  } catch {
    const copyDialog = get("copy-dialog");
    const field = get("copy-text");
    field.value = text;
    copyDialog.showModal();
    field.select();
  }
});

function icsDate(timestamp) {
  return new Date(timestamp).toISOString().replace(/[-:]|\.\d{3}/g, "");
}

function icsText(text) {
  return text.replaceAll("\\", "\\\\").replaceAll("\n", "\\n").replaceAll(",", "\\,").replaceAll(";", "\\;");
}

function foldLine(line) {
  const encoder = new TextEncoder();
  let folded = "";
  let bytes = 0;
  for (const character of line) {
    const length = encoder.encode(character).length;
    if (bytes + length > 75) {
      folded += "\r\n ";
      bytes = 1;
    }
    folded += character;
    bytes += length;
  }
  return folded;
}

get("calendar").addEventListener("click", () => {
  const uid = globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
  const event = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Micro Websites//Meeting Planner//EN",
    "CALSCALE:GREGORIAN", "BEGIN:VEVENT", "UID:" + uid + "@timezone-comparison.local",
    "DTSTAMP:" + icsDate(Date.now()), "DTSTART:" + icsDate(instant),
    "DTEND:" + icsDate(instant + state.duration * minute), "SUMMARY:Meeting",
    "DESCRIPTION:" + icsText(meetingText(instant)), "END:VEVENT", "END:VCALENDAR", ""].map(foldLine).join("\r\n");
  const url = URL.createObjectURL(new Blob([event], { type: "text/calendar;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "meeting-" + dayKey + ".ics";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  exportStatus.textContent = "Calendar download started.";
});

for (const [name, hours] of Object.entries(state.highlights)) {
  const toggle = get("highlight-" + name);
  const start = get("highlight-" + name + "-start");
  const end = get("highlight-" + name + "-end");
  toggle.checked = hours.enabled;
  start.value = clockValue(hours.start);
  end.value = clockValue(hours.end);

  toggle.addEventListener("change", () => {
    hours.enabled = toggle.checked;
    persist();
    renderHighlights();
  });
  function updateHours() {
    const notice = get("highlight-error");
    const valid = start.value && end.value && start.value !== end.value;
    start.setAttribute("aria-invalid", String(!valid));
    end.setAttribute("aria-invalid", String(!valid));
    notice.hidden = !document.querySelector('.highlight-times input[aria-invalid="true"]');
    notice.textContent = "Enter two different times for each highlight range.";
    if (!valid) return;
    hours.start = readClock(start.value);
    hours.end = readClock(end.value);
    persist();
    renderHighlights();
  }
  start.addEventListener("change", updateHours);
  end.addEventListener("change", updateHours);
}

refresh(true, true);
window.addEventListener("resize", revealCursor);
function updateClock() {
  const current = nowMinute();
  const ticked = live && instant !== current;
  if (ticked) instant = current;
  if (!updateBrowserZone() && ticked) refresh(false);
}

window.addEventListener("focus", updateClock);
setInterval(updateClock, 5000);
