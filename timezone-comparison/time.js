"use strict";

const timeMath = (() => {
  const minute = 60000;
  const day = 1440 * minute;
  const formatters = new Map();

  function canonical(name) {
    const zone = new Intl.DateTimeFormat("en", { timeZone: name }).resolvedOptions().timeZone;
    return /^(UTC|GMT|Etc\/(UTC|GMT(?:[+-]0)?))$/i.test(zone) ? "UTC" : zone;
  }

  function parts(instant, zone) {
    if (!formatters.has(zone)) {
      formatters.set(zone, new Intl.DateTimeFormat("en-GB", {
        timeZone: zone, calendar: "gregory", numberingSystem: "latn", hourCycle: "h23",
        year: "numeric", month: "2-digit", day: "2-digit", weekday: "short", era: "short",
        hour: "2-digit", minute: "2-digit", timeZoneName: "longOffset"
      }));
    }
    const fields = {};
    for (const { type, value } of formatters.get(zone).formatToParts(instant)) {
      if (type !== "literal") fields[type] = value;
    }
    const year = fields.era === "BC" ? 1 - Number(fields.year) : Number(fields.year);
    return {
      date: String(year).padStart(4, "0") + "-" + fields.month + "-" + fields.day,
      year,
      month: Number(fields.month),
      day: Number(fields.day),
      ordinal: year * 10000 + Number(fields.month) * 100 + Number(fields.day),
      weekday: fields.weekday,
      minutes: Number(fields.hour) * 60 + Number(fields.minute),
      offset: fields.timeZoneName.replace(/^GMT/, "UTC")
    };
  }

  function dayDate(key) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || key.startsWith("0000")) throw new RangeError("Choose a date with a four-digit year.");
    const instant = Date.parse(key + "T00:00:00Z");
    if (!Number.isFinite(instant) || new Date(instant).toISOString().slice(0, 10) !== key) {
      throw new RangeError("Choose a valid date.");
    }
    return instant;
  }

  function shiftDay(key, amount) {
    const iso = new Date(dayDate(key) + amount * day).toISOString().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || iso.startsWith("0000")) throw new RangeError("Choose a date with a four-digit year.");
    return iso;
  }

  function startOfDay(guess, zone) {
    const date = new Date(guess);
    const ordinal = date.getUTCFullYear() * 10000 + (date.getUTCMonth() + 1) * 100 + date.getUTCDate();
    let low = Math.floor((guess - day * 1.5) / minute);
    let high = Math.floor((guess + day * 1.5) / minute);
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      if (parts(middle * minute, zone).ordinal < ordinal) low = middle + 1;
      else high = middle;
    }
    return low * minute;
  }

  function daySpan(key, zone) {
    const guess = dayDate(key);
    const start = startOfDay(guess, zone);
    if (parts(start, zone).date !== key) throw new RangeError("This date was skipped in the reference zone.");
    // Continue into the following civil date even when a time-zone reform skips its midnight.
    const end = startOfDay(guess + day, zone);
    return { start, end, size: (end - start) / minute };
  }

  function isWorking(local, zone) {
    const weekend = local.weekday === "Sat" || local.weekday === "Sun";
    if (zone.start < zone.end) {
      return (zone.weekends || !weekend) && local.minutes >= zone.start && local.minutes < zone.end;
    }
    if (local.minutes >= zone.start) return zone.weekends || !weekend;
    if (local.minutes < zone.end) return zone.weekends || (local.weekday !== "Sun" && local.weekday !== "Mon");
    return false;
  }

  function profile(span, zone) {
    const prefix = new Uint16Array(span.size + 1);
    const localMinutes = new Uint16Array(span.size);
    let local = parts(span.start, zone.id);
    // When the wall clock advances normally, one formatting call per hour is enough.
    for (let from = 0; from < span.size; from += 60) {
      const to = Math.min(from + 60, span.size);
      const next = parts(span.start + to * minute, zone.id);
      const continuous = (local.minutes + to - from) % 1440 === next.minutes && local.offset === next.offset;
      const afterMidnight = local.minutes + to - from >= 1440 ? next : local;
      for (let index = from; index < to; index++) {
        const minutes = local.minutes + index - from;
        const wall = continuous ? { minutes: minutes % 1440, weekday: minutes >= 1440 ? afterMidnight.weekday : local.weekday } :
          parts(span.start + index * minute, zone.id);
        localMinutes[index] = wall.minutes;
        prefix[index + 1] = prefix[index] + Number(isWorking(wall, zone));
      }
      local = next;
    }
    return { prefix, localMinutes };
  }

  function inWindow(minutes, { enabled, start, end }) {
    if (!enabled) return false;
    return start < end ? minutes >= start && minutes < end : minutes >= start || minutes < end;
  }

  function highlights(localMinutes, { work, rest }) {
    const segments = [];
    let previous;
    for (let index = 0; index < localMinutes.length; index++) {
      const minutes = localMinutes[index];
      const color = inWindow(minutes, rest) ? "rest" : inWindow(minutes, work) ? "working" : "off";
      if (color !== previous) segments.push({ index, color });
      previous = color;
    }
    return segments;
  }

  function wallChoices(value, span, zone) {
    const choices = [];
    const offsets = new Set();
    for (let index = 0; index <= span.size; index += 30) {
      const instant = span.start + index * minute;
      const local = parts(instant, zone);
      // The offset modulo one day suffices because the candidate is constrained to one civil day.
      offsets.add(((instant / minute - local.minutes) % 1440 + 1440) % 1440);
    }
    for (const offset of offsets) {
      const target = value + offset;
      const first = span.start / minute;
      const candidate = first + ((target - first) % 1440 + 1440) % 1440;
      const instant = candidate * minute;
      if (instant < span.end && parts(instant, zone).minutes === value) choices.push(instant);
    }
    return [...new Set(choices)].sort((a, b) => a - b);
  }

  function candidates(span, profiles, duration, firstMinute) {
    const sorted = [];
    for (let start = firstMinute; start + duration <= span.size; start++) {
      const end = start + duration;
      let count = 0;
      for (const { prefix } of profiles) {
        if (prefix[end] - prefix[start] === duration) count++;
      }
      if (count) sorted.push({ start, count });
    }
    // Prefer familiar quarter-hour times when they achieve the same coverage.
    sorted.sort((a, b) => b.count - a.count ||
      Number(a.start % 15 !== 0) - Number(b.start % 15 !== 0) || a.start - b.start);
    const suggestions = [];
    for (const item of sorted) {
      if (suggestions.length === 3) break;
      if (suggestions.every((other) => Math.abs(other.start - item.start) >= duration)) suggestions.push(item);
    }
    return suggestions;
  }

  const clockValue = (minutes) => String(Math.floor(minutes / 60)).padStart(2, "0") + ":" + String(minutes % 60).padStart(2, "0");
  const readClock = (value) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));
  const shortDate = new Intl.DateTimeFormat("en", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" });
  const longDate = new Intl.DateTimeFormat("en", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric", year: "numeric" });

  return { minute, day, canonical, parts, dayDate, shiftDay, daySpan, isWorking, profile, highlights, wallChoices, candidates, clockValue, readClock, shortDate, longDate };
})();
