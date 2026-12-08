"use strict";

const isoWeek = (() => {
  const day = 86400000;
  const firstDate = Date.parse("0001-01-01T00:00:00Z");
  const lastDate = Date.parse("9999-12-31T00:00:00Z");

  function dateValue(year, month, date) {
    const value = new Date(0);
    value.setUTCFullYear(year, month - 1, date);
    return value.getTime();
  }

  function dateKey(value) {
    const date = new Date(value);
    return [
      String(date.getUTCFullYear()).padStart(4, "0"),
      String(date.getUTCMonth() + 1).padStart(2, "0"),
      String(date.getUTCDate()).padStart(2, "0")
    ].join("-");
  }

  function parseDate(value) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) return undefined;
    const timestamp = dateValue(Number(match[1]), Number(match[2]), Number(match[3]));
    return isSupported(timestamp) && dateKey(timestamp) === value ? timestamp : undefined;
  }

  function isSupported(timestamp) {
    return timestamp >= firstDate && timestamp <= lastDate;
  }

  function monday(timestamp) {
    const weekday = new Date(timestamp).getUTCDay();
    return timestamp - ((weekday + 6) % 7) * day;
  }

  function firstMonday(year) {
    return monday(dateValue(year, 1, 4));
  }

  function forDate(timestamp) {
    const start = monday(timestamp);
    const year = new Date(start + 3 * day).getUTCFullYear();
    const number = 1 + (start - firstMonday(year)) / (7 * day);
    return { year, number, start, end: start + 6 * day };
  }

  function weekKey({ year, number }) {
    return String(year).padStart(4, "0") + "-W" + String(number).padStart(2, "0");
  }

  function parseWeek(value) {
    const match = /^(\d{4})-W(\d{2})$/i.exec(value.trim());
    if (!match) throw new RangeError("Enter an ISO week in the form YYYY-Www.");
    const year = Number(match[1]);
    const number = Number(match[2]);
    if (year < 1) throw new RangeError("Enter a year from 0001 to 9999.");
    const first = firstMonday(year);
    const weeks = (firstMonday(year + 1) - first) / (7 * day);
    if (number < 1 || number > weeks) {
      throw new RangeError("ISO week-year " + year + " has " + weeks + " weeks. Enter a week from 01 to " + weeks + ".");
    }
    return first + (number - 1) * 7 * day;
  }

  function localToday(now = new Date()) {
    return dateValue(now.getFullYear(), now.getMonth() + 1, now.getDate());
  }

  return { day, dateKey, parseDate, isSupported, forDate, weekKey, parseWeek, localToday };
})();
