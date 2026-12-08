"use strict";

const get = (id) => document.getElementById(id);
const source = get("source");
const preview = get("preview");
const file = get("file");
const status = get("status");
const panes = get("panes");
const editorPane = source.closest(".editor");
const previewPane = preview.closest(".editor");
const draft = get("save-draft");
const draftKey = "micro-websites.markdown-editor.draft";
const words = typeof Intl.Segmenter === "function" ? new Intl.Segmenter(undefined, { granularity: "word" }) : null;
const number = new Intl.NumberFormat();
const markdown = window.markdownit({ html: false, linkify: true });
const privacyMessage = "Your Markdown stays in your browser.";
let filename = "document.md";
let fileRequest = 0;
let frame;
const example = [
  "# Lab notes",
  "",
  "Use **Markdown** to combine prose, data, and equations.",
  "",
  "| Method | Samples | Mean |",
  "| :--- | ---: | ---: |",
  "| Baseline | 10 | 4.2 |",
  "| Updated | 10 | 5.1 |",
  "",
  "The sample mean is $\\bar{x}$.",
  "",
  "$$",
  "\\bar{x} = \\frac{1}{n}\\sum_{i=1}^{n} x_i",
  "$$",
  "",
  "> Download the Markdown to keep editing elsewhere."
].join("\n");

function closingDelimiter(text, delimiter, start) {
  let index = text.indexOf(delimiter, start);
  while (index !== -1) {
    let slashes = 0;
    for (let cursor = index - 1; text[cursor] === "\\"; cursor--) slashes++;
    if (slashes % 2 === 0) return index;
    index = text.indexOf(delimiter, index + delimiter.length);
  }
  return -1;
}

markdown.inline.ruler.before("escape", "inline_math", (state, silent) => {
  const start = state.pos;
  const text = state.src;
  const dollar = text[start] === "$";
  if (!dollar && !text.startsWith("\\(", start)) return false;
  const contentStart = start + (dollar ? 1 : 2);
  if (dollar && /[\s$]/.test(text[contentStart] || " ")) return false;
  const close = dollar ? "$" : "\\)";
  const end = closingDelimiter(text, close, contentStart);
  if (end <= contentStart || end + close.length > state.posMax) return false;
  if (dollar && (/\s/.test(text[end - 1]) || /[\d$]/.test(text[end + 1] || ""))) return false;
  const content = text.slice(contentStart, end);
  if (content.includes("\n")) return false;
  if (!silent) state.push("inline_math", "math", 0).content = content;
  state.pos = end + close.length;
  return true;
});

markdown.block.ruler.before("fence", "block_math", (state, start, end, silent) => {
  if (state.sCount[start] - state.blkIndent >= 4) return false;
  const line = (index) => state.src.slice(state.bMarks[index] + state.tShift[index], state.eMarks[index]);
  const first = line(start);
  const close = first.startsWith("$$") ? "$$" : first.startsWith("\\[") ? "\\]" : "";
  if (!close) return false;
  const lines = [];
  for (let index = start; index < end; index++) {
    if (index > start && state.sCount[index] < state.blkIndent && !state.isEmpty(index)) return false;
    const value = index === start ? first.slice(2) : line(index);
    const closing = closingDelimiter(value, close, 0);
    if (closing !== -1 && value.slice(closing + close.length).trim() === "") {
      lines.push(value.slice(0, closing));
      const content = lines.join("\n").trim();
      if (!content) return false;
      if (!silent) {
        const token = state.push("block_math", "math", 0);
        token.block = true;
        token.content = content;
        state.line = index + 1;
      }
      return true;
    }
    lines.push(value);
  }
  return false;
}, { alt: ["paragraph", "reference", "blockquote", "list"] });

function renderMath(content, displayMode) {
  const escape = markdown.utils.escapeHtml;
  try {
    const math = window.katex.renderToString(content, {
      output: "mathml",
      displayMode,
      trust: false,
      maxExpand: 200,
      maxSize: 20
    });
    return displayMode ? '<div class="math-block">' + math + "</div>\n" : math;
  } catch {
    return '<code class="math-error" title="Invalid LaTeX">' + escape(content) + "</code>";
  }
}

markdown.renderer.rules.inline_math = (tokens, index) => renderMath(tokens[index].content, false);
markdown.renderer.rules.block_math = (tokens, index) => renderMath(tokens[index].content, true);
// Accept the exact underline tags used by the toolbar while Markdown HTML is disabled.
markdown.inline.ruler.before("html_inline", "underline", (state, silent) => {
  const opening = "<u>";
  const closing = "</u>";
  if (!state.src.startsWith(opening, state.pos)) return false;
  const start = state.pos + opening.length;
  const end = closingDelimiter(state.src, closing, start);
  if (end === -1 || end + closing.length > state.posMax || state.src.slice(start, end).includes(opening)) return false;
  if (!silent) {
    const limit = state.posMax;
    state.push("underline_open", "u", 1);
    state.pos = start;
    state.posMax = end;
    state.md.inline.tokenize(state);
    state.posMax = limit;
    state.push("underline_close", "u", -1);
  }
  state.pos = end + closing.length;
  return true;
});

markdown.core.ruler.after("inline", "task_lists", (state) => {
  const tokens = state.tokens;
  for (let index = 2; index < tokens.length; index++) {
    const token = tokens[index];
    if (token.type !== "inline" || tokens[index - 1].type !== "paragraph_open" ||
        tokens[index - 2].type !== "list_item_open") continue;
    const text = token.children[0];
    const checkbox = text?.type === "text" && /^\[([ xX])\]\s+/.exec(text.content);
    if (!checkbox) continue;
    const input = new state.Token("task_checkbox", "input", 0);
    input.attrSet("type", "checkbox");
    input.attrSet("class", "task-check");
    input.attrSet("aria-label", "Task");
    input.attrSet("disabled", "");
    if (checkbox[1] !== " ") input.attrSet("checked", "");
    text.content = text.content.slice(checkbox[0].length);
    token.children.unshift(input);
  }
});

const renderImage = markdown.renderer.rules.image;
markdown.renderer.rules.image = (tokens, index, options, env, renderer) => {
  const token = tokens[index];
  if (get("load-images").checked) {
    token.attrSet("loading", "lazy");
    token.attrSet("referrerpolicy", "no-referrer");
    return renderImage(tokens, index, options, env, renderer);
  }
  const alt = renderer.renderInlineAsText(token.children, options, env);
  return markdown.utils.escapeHtml(alt ? "[Image: " + alt + "]" : "[Image]");
};

function wrap(selection, left, right, fallback) {
  const value = selection || fallback;
  return { text: left + value + right, from: left.length, to: left.length + value.length };
}

function codeDelimiter(text, minimum) {
  let longest = 0;
  for (const run of text.matchAll(/`+/g)) longest = Math.max(longest, run[0].length);
  return "`".repeat(Math.max(minimum, longest + 1));
}

const inlineFormats = {
  bold: (text) => wrap(text, "**", "**", "bold text"),
  italic: (text) => wrap(text, "*", "*", "italic text"),
  underline: (text) => wrap(text, "<u>", "</u>", "underlined text"),
  strike: (text) => wrap(text, "~~", "~~", "strikethrough"),
  code: (text) => {
    const delimiter = codeDelimiter(text, 1);
    const padding = /^`|`$|^ .* $/s.test(text) ? " " : "";
    return wrap(text, delimiter + padding, padding + delimiter, "code");
  },
  math: (text) => wrap(text, "$", "$", "x^2"),
  link: (text) => linkFormat(text, ""),
  image: (text) => linkFormat(text, "!")
};

function linkFormat(text, prefix) {
  const label = (text || (prefix ? "Image description" : "Link text")).replace(/[[\]\\]/g, "\\$&");
  const url = "https://example.com/" + (prefix ? "image.png" : "");
  const lead = prefix + "[" + label + "](";
  const from = text ? lead.length : prefix.length + 1;
  const to = text ? from + url.length : from + label.length;
  return { text: lead + url + ")", from, to };
}

const lineFormats = {
  heading: { prefix: () => "## ", fallback: "Heading" },
  bullet: { prefix: () => "- ", fallback: "List item" },
  number: { prefix: (index) => (index + 1) + ". ", fallback: "List item" },
  task: { prefix: () => "- [ ] ", fallback: "Task" },
  quote: { prefix: () => "> ", fallback: "Quote" }
};

const blockFormats = {
  rule: (text) => wrap("", text ? text + "\n\n" : "", "", "---"),
  fence: (text) => {
    const fence = codeDelimiter(text, 3);
    return wrap(text, fence + "\n", "\n" + fence, "code");
  },
  display: (text) => wrap(text, "$$\n", "\n$$", "x^2"),
  table: (text) => {
    const heading = text.trim().replace(/\s*\n\s*/g, " ").replace(/\|/g, "\\|");
    return wrap(heading, "| ", " | Column B |\n| --- | --- |\n| Data | Data |", "Column A");
  }
};

function applyFormat(action) {
  const value = source.value;
  let start = source.selectionStart;
  let end = source.selectionEnd;
  const selection = value.slice(start, end);
  let edit;
  if (Object.hasOwn(inlineFormats, action)) {
    const trimmed = selection.trim();
    const leading = trimmed ? selection.indexOf(trimmed) : 0;
    if (trimmed) {
      start += leading;
      end = start + trimmed.length;
    }
    edit = inlineFormats[action](trimmed);
  } else if (Object.hasOwn(lineFormats, action)) {
    start = start === 0 ? 0 : value.lastIndexOf("\n", start - 1) + 1;
    if (end === 0 || value[end - 1] !== "\n" || end === start) {
      const next = value.indexOf("\n", end);
      end = next < 0 ? value.length : next;
    } else {
      end--;
    }
    const format = lineFormats[action];
    const lines = (value.slice(start, end) || format.fallback).split("\n");
    const text = lines.map((line, index) => (line || lines.length === 1) ? format.prefix(index) + line : "").join("\n");
    edit = { text, from: format.prefix(0).length, to: text.length };
  } else {
    edit = blockFormats[action](selection);
    const before = value.slice(0, start);
    const after = value.slice(end);
    const leading = before && !before.endsWith("\n\n") ? (before.endsWith("\n") ? "\n" : "\n\n") : "";
    const trailing = after && !after.startsWith("\n\n") ? (after.startsWith("\n") ? "\n" : "\n\n") : "";
    edit.text = leading + edit.text + trailing;
    edit.from += leading.length;
    edit.to += leading.length;
  }

  insertText(edit.text, start, end);
  source.setSelectionRange(start + edit.from, start + edit.to);
}

function insertText(text, start, end) {
  source.focus();
  source.setSelectionRange(start, end);
  // Native insertion keeps the toolbar edit in the textarea's undo history.
  if (!document.execCommand("insertText", false, text)) {
    source.setRangeText(text, start, end, "end");
    source.dispatchEvent(new Event("input", { bubbles: true }));
  }
}

document.querySelector(".format-tools").addEventListener("click", (event) => {
  const button = event.target.closest("[data-format]");
  if (button) applyFormat(button.dataset.format);
});
source.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.isComposing && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
    continueList(event);
    return;
  }
  if ((!event.ctrlKey && !event.metaKey) || event.altKey || event.shiftKey) return;
  const format = { b: "bold", i: "italic", u: "underline", k: "link" }[event.key.toLowerCase()];
  if (!format) return;
  event.preventDefault();
  applyFormat(format);
});
function continueList(event) {
  const { value, selectionStart: end, selectionEnd } = source;
  if (selectionEnd !== end || (end < value.length && value[end] !== "\n")) return;
  const before = value.slice(0, end);
  const start = before.lastIndexOf("\n") + 1;
  const match = /^( *(?:[+*-]|\d{1,9}[.)]))([ \t]+)(\[[ xX]\][ \t]+)?(.*)$/.exec(before.slice(start));
  if (!match) return;
  const line = before.split("\n").length - 1;
  const code = markdown.parse(value, {}).some((token) =>
    (token.type === "fence" || token.type === "code_block") && line >= token.map[0] && line < token.map[1]);
  if (code) return;
  event.preventDefault();
  if (!match[4].trim()) {
    source.setSelectionRange(start, end);
    if (!document.execCommand("delete")) {
      source.setRangeText("", start, end, "end");
      source.dispatchEvent(new Event("input", { bubbles: true }));
    }
    return;
  }
  const task = Boolean(match[3]);
  const marker = match[1].replace(/\d+(?=[.)]$)/, (value) => String(Number(value) + 1).padStart(value.length, "0"));
  insertText("\n" + marker + match[2] + (task ? "[ ] " : ""), end, end);
}

function showView(view) {
  panes.dataset.view = view;
  editorPane.hidden = view === "preview";
  previewPane.hidden = view === "edit";
  render();
}

for (const option of document.querySelectorAll('input[name="view"]')) {
  option.addEventListener("change", () => showView(option.value));
}
get("load-images").addEventListener("change", render);

function saveDraft() {
  if (draft.checked) {
    try {
      localStorage.setItem(draftKey, JSON.stringify({ text: source.value, filename }));
    } catch {
      report("Could not save this draft on this device.", "error");
    }
  }
}

draft.addEventListener("change", () => {
  if (draft.checked) {
    report("Draft saving enabled on this device.", "success");
    saveDraft();
  } else {
    try {
      localStorage.removeItem(draftKey);
      report("Stored draft removed.", "success");
    } catch {
      report("Could not remove the stored draft.", "error");
    }
  }
});

function report(message = privacyMessage, state = "") {
  status.textContent = message;
  status.dataset.state = state;
}

function render() {
  cancelAnimationFrame(frame);
  const hasText = source.value.length > 0;
  for (const id of ["download", "clear", "copy-source"]) get(id).disabled = !hasText;
  frame = requestAnimationFrame(() => {
    const text = source.value;
    if (!previewPane.hidden) preview.innerHTML = text.trim() ? markdown.render(text) : "";
    let count = 0;
    if (words) {
      for (const part of words.segment(text)) if (part.isWordLike) count++;
    } else {
      count = (text.match(/\S+/g) || []).length;
    }
    const characters = Array.from(text).length;
    get("counts").textContent = number.format(count) + (count === 1 ? " word · " : " words · ") +
      number.format(characters) + (characters === 1 ? " character" : " characters");
  });
}

source.addEventListener("input", () => {
  fileRequest++;
  report();
  saveDraft();
  render();
});
get("example").addEventListener("click", () => {
  fileRequest++;
  source.value = example;
  filename = "lab-notes.md";
  report();
  saveDraft();
  render();
  source.focus();
});
get("clear").addEventListener("click", () => {
  fileRequest++;
  source.value = "";
  filename = "document.md";
  report();
  saveDraft();
  render();
  source.focus();
});
get("open").addEventListener("click", () => file.click());
file.addEventListener("change", async () => {
  const selected = file.files[0];
  if (!selected) return;
  file.value = "";
  const request = ++fileRequest;
  try {
    const text = await selected.text();
    if (request !== fileRequest) return;
    source.value = text;
    filename = selected.name.replace(/\.[^.]+$/, "") + ".md";
    report("Opened " + selected.name, "success");
    saveDraft();
    render();
    source.focus();
  } catch {
    if (request === fileRequest) report("Could not read the file.", "error");
  }
});
get("download").addEventListener("click", () => {
  const url = URL.createObjectURL(new Blob([source.value], { type: "text/markdown;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  report("Markdown download started.", "success");
});

get("copy-source").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(source.value);
    report("Copied Markdown.", "success");
  } catch {
    if (editorPane.hidden) {
      document.querySelector('input[name="view"][value="edit"]').checked = true;
      showView("edit");
    }
    source.select();
    report("Markdown selected. Use your keyboard to copy it.", "error");
  }
});

try {
  const stored = JSON.parse(localStorage.getItem(draftKey));
  if (stored && typeof stored.text === "string" && typeof stored.filename === "string") {
    draft.checked = true;
    source.value = stored.text;
    filename = stored.filename;
    if (stored.text) report("Restored your draft.", "success");
  }
} catch {
  // Draft storage is optional when browser storage is unavailable.
}
render();
