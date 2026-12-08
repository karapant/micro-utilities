"use strict";

const get = (id) => document.getElementById(id);
const pattern = get("pattern");
const flags = get("flags");
const source = get("source");
const highlight = get("highlight");
const replacement = get("replacement");
const result = get("result");
const matches = get("matches");
const details = get("details");
const status = get("status");
const replacementStatus = get("replacement-status");
const copy = get("copy");
const clear = get("clear");
const previous = get("previous");
const next = get("next");
const position = get("match-position");
const useResult = get("use-result");
const flagButtons = document.querySelectorAll("[data-flag]");
let selected = -1;
let marks = [];
let count = 0;
let pending;
let worker;
let timer;

const workerCode = testPattern.toString() + `
  self.onmessage = ({ data }) => {
    try {
      self.postMessage(testPattern(data));
    } catch (error) {
      self.postMessage({ error: error.message });
    }
  };
`;
const workerURL = URL.createObjectURL(new Blob([workerCode], { type: "text/javascript" }));

function report(message, state = "") {
  status.textContent = message;
  status.dataset.state = state;
}

function reportReplacement(message = "", state = "") {
  replacementStatus.textContent = message;
  replacementStatus.dataset.state = state;
  replacementStatus.hidden = !message;
}

function stopWorker() {
  clearTimeout(pending);
  clearTimeout(timer);
  worker?.terminate();
  worker = null;
}

function displayText(value) {
  if (value === undefined) return "unmatched";
  const snippet = value.length > 200 ? value.slice(0, 200) + "…" : value;
  return JSON.stringify(snippet);
}

function renderMatchList(items) {
  const rows = document.createDocumentFragment();
  for (const match of items) {
    const row = document.createElement("li");
    const text = document.createElement("code");
    text.textContent = displayText(source.value.slice(match.index, match.end));
    const offset = document.createTextNode(" at offset " + match.index);
    if (!match.groups.length) {
      row.append(text, offset);
    } else {
      const disclosure = document.createElement("details");
      const summary = document.createElement("summary");
      summary.append(text, offset);
      disclosure.append(summary);
      disclosure.addEventListener("toggle", () => {
        if (!disclosure.open || disclosure.querySelector("ul")) return;
        const groups = document.createElement("ul");
        const entries = match.groups.map((value, index) => [String(index + 1), value]);
        entries.push(...match.named);
        for (const [label, value] of entries) {
          const item = document.createElement("li");
          const group = document.createElement("code");
          group.textContent = label + " = " + displayText(value);
          item.append(group);
          groups.append(item);
        }
        disclosure.append(groups);
      });
      row.append(disclosure);
    }
    rows.append(row);
  }
  matches.replaceChildren(rows);
  details.hidden = items.length === 0;
}

function selectMatch(index, scroll = false) {
  marks[selected]?.classList.remove("active-match");
  matches.children[selected]?.classList.remove("active-match");
  selected = index;
  const mark = marks[index];
  if (mark) {
    mark.classList.add("active-match");
    matches.children[index].classList.add("active-match");
    if (scroll) {
      const area = highlight.getBoundingClientRect();
      const bounds = mark.getBoundingClientRect();
      if (bounds.top < area.top || bounds.bottom > area.bottom) {
        highlight.scrollTop += bounds.top - area.top - area.height / 2;
      }
    }
  }
  position.textContent = (index + 1) + " / " + count;
  previous.disabled = index <= 0;
  next.disabled = index + 1 >= marks.length;
}

previous.addEventListener("click", () => selectMatch(selected - 1, true));
next.addEventListener("click", () => selectMatch(selected + 1, true));

function renderOutput(data) {
  const fragment = document.createDocumentFragment();
  let end = 0;
  for (const match of data.matches) {
    fragment.append(source.value.slice(end, match.index));
    const mark = document.createElement("mark");
    mark.className = "match-mark";
    mark.textContent = source.value.slice(match.index, match.end);
    if (match.index === match.end) {
      mark.classList.add("empty-match");
      mark.title = "Empty match";
    }
    fragment.append(mark);
    end = match.end;
  }
  fragment.append(source.value.slice(end));
  highlight.replaceChildren(fragment);
  renderMatchList(data.matches);
  marks = Array.from(highlight.querySelectorAll("mark"));
  count = data.count;
  selectMatch(marks.length ? 0 : -1);
  const summary = count === 1 ? "1 match" : count + " matches";
  const limit = data.count > data.matches.length ? " · showing first " + data.matches.length : "";
  report(summary + limit, count ? "success" : "");
  result.value = data.result ?? "";
  copy.disabled = data.result === null;
  useResult.disabled = data.result === null || data.result === source.value || data.result.length > 100000;
  if (data.result === null) reportReplacement("The replacement result exceeds 500,000 characters.", "error");
}

function update() {
  stopWorker();
  for (const button of flagButtons) button.setAttribute("aria-pressed", String(flags.value.includes(button.dataset.flag)));
  pattern.removeAttribute("aria-invalid");
  flags.removeAttribute("aria-invalid");
  highlight.replaceChildren();
  matches.replaceChildren();
  details.hidden = true;
  marks = [];
  count = 0;
  selectMatch(-1);
  result.value = "";
  useResult.disabled = true;
  copy.disabled = true;
  clear.disabled = !pattern.value && !source.value && !replacement.value && flags.value === "g";
  reportReplacement();
  if (!pattern.value) {
    report("Enter a pattern to begin. Use (?:) to test an empty pattern.");
    return;
  }
  if (source.value.length > 100000 || pattern.value.length > 2000 || replacement.value.length > 2000) {
    report("Use up to 100,000 characters of test text and 2,000 each for the pattern and replacement.", "error");
    return;
  }

  report("Testing pattern…");
  pending = setTimeout(runWorker, 100);
}

function runWorker() {
  const modifiers = flags.value.trim();
  try {
    new RegExp("", modifiers);
  } catch (error) {
    flags.setAttribute("aria-invalid", "true");
    report(error.message, "error");
    return;
  }
  try {
    worker = new Worker(workerURL);
  } catch {
    report("This browser could not start the regex worker.", "error");
    return;
  }
  worker.onmessage = ({ data }) => {
    stopWorker();
    if (data.error) {
      pattern.setAttribute("aria-invalid", "true");
      report(data.error, "error");
      return;
    }
    renderOutput(data);
  };
  worker.onerror = () => {
    stopWorker();
    report("The regex worker could not finish.", "error");
  };
  timer = setTimeout(() => {
    stopWorker();
    report("The pattern took too long. Try a simpler pattern or shorter input.", "error");
  }, 1000);
  worker.postMessage({ pattern: pattern.value, flags: modifiers, source: source.value, replacement: replacement.value });
}

for (const field of [pattern, flags, source, replacement]) field.addEventListener("input", update);
for (const button of flagButtons) {
  button.addEventListener("click", () => {
    const flag = button.dataset.flag;
    const value = flags.value.trim();
    flags.value = value.includes(flag) ? value.replaceAll(flag, "") : (flag === "u" ? value.replaceAll("v", "") : value) + flag;
    update();
  });
}

pattern.addEventListener("paste", (event) => {
  if (pattern.selectionStart !== 0 || pattern.selectionEnd !== pattern.value.length) return;
  const text = event.clipboardData?.getData("text").trim() || "";
  if (text.length > 2012) return;
  const literal = /^\/((?:\\[^\r\n]|\[(?:\\[^\r\n]|[^\]\\\r\n])*\]|[^[/\\\r\n])*)\/([dgimsuvy]*)$/.exec(text);
  if (!literal) return;
  event.preventDefault();
  pattern.value = literal[1] || "(?:)";
  flags.value = literal[2];
  update();
});

useResult.addEventListener("click", () => {
  source.value = result.value;
  update();
  source.focus();
});
get("example").addEventListener("click", () => {
  pattern.value = String.raw`(?<first>[A-Z][a-z]+) (?<last>[A-Z][a-z]+)`;
  flags.value = "g";
  source.value = "Ada Lovelace\nGrace Hopper\nKatherine Johnson";
  replacement.value = "$<last>, $<first>";
  update();
  pattern.focus();
});
clear.addEventListener("click", () => {
  pattern.value = "";
  flags.value = "g";
  source.value = "";
  replacement.value = "";
  update();
  pattern.focus();
});
copy.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(result.value);
    reportReplacement("Copied replacement result.", "success");
  } catch {
    result.select();
    reportReplacement("Result selected. Use your keyboard to copy it.", "error");
  }
});
