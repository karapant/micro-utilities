const source = document.querySelector("#source");
const output = document.querySelector("#output");
const validation = document.querySelector("#validation");
const validationMessage = document.querySelector("#validation-message");
const errorExcerpt = document.querySelector("#error-excerpt");
const suggestion = document.querySelector("#suggestion");
const outputStatus = document.querySelector("#output-status");
const tree = document.querySelector("#tree");
const indent = document.querySelector("#indent");
const fileInput = document.querySelector("#file");
const beautify = document.querySelector("#beautify");
const minify = document.querySelector("#minify");
const clear = document.querySelector("#clear");
const copy = document.querySelector("#copy");
const download = document.querySelector("#download");

const example = '{"project":"Micro Tools","published":true,"tools":[{"name":"Text Diff","formats":["txt","md"]},{"name":"JSON Beautifier & Validator","options":{"indent":2,"view":"tree"}}],"version":1}';
let mode = "beautify";
let valid = false;
let revision = 0;
let renderedTreeSource = null;

function showValidation(state, message, advice = "", problemIndex) {
  validation.dataset.state = state;
  validationMessage.textContent = message;
  suggestion.textContent = advice;
  suggestion.hidden = !advice;
  errorExcerpt.hidden = problemIndex === undefined;
  if (problemIndex !== undefined) {
    const before = source.value.slice(0, problemIndex).split("\n").at(-1);
    const after = source.value.slice(problemIndex).split("\n", 1)[0];
    const mark = document.createElement("mark");
    const [character] = Array.from(after.slice(0, 2));
    mark.textContent = character ?? " ";
    const prefix = before.length > 32 ? "…" + before.slice(-32) : before;
    const suffix = after.slice(character?.length ?? 0, 36) + (after.length > 36 ? "…" : "");
    errorExcerpt.replaceChildren(prefix, mark, suffix);
  }
  if (state === "invalid") source.setAttribute("aria-invalid", "true");
  else source.removeAttribute("aria-invalid");
}

function positionLabel(text, index) {
  const lines = text.slice(0, index).split(/\r\n|\r|\n/);
  const column = Array.from(lines.at(-1)).length + 1;
  return "line " + lines.length + ", column " + column;
}

function refresh() {
  revision += 1;
  const text = source.value;
  valid = false;
  if (!text || /^[ \r\n\t]*$/.test(text)) {
    showValidation("empty", "Enter JSON to validate.");
  } else {
    try {
      JSON.parse(text);
      valid = true;
      showValidation("valid", "Valid JSON");
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      const problem = diagnoseJSON(text);
      if (problem) {
        showValidation("invalid", problem.message + " at " + positionLabel(text, problem.index) + ".",
          problem.suggestion, problem.index);
      } else {
        showValidation("invalid", "Invalid JSON", error.message);
      }
    }
  }
  clear.disabled = text.length === 0;
  for (const button of [beautify, minify, copy, download]) button.disabled = !valid;
  renderOutput();
}

function renderOutput() {
  const indentation = indent.value === "tab" ? "\t" : " ".repeat(Number(indent.value));
  output.value = valid ? formatJSON(source.value, mode === "minify" ? "" : indentation) : "";
  outputStatus.textContent = "";
  if (!tree.hidden) renderTree();
}

function treeElement(node, key = "") {
  if (!node.children) {
    const value = document.createElement("div");
    value.className = "tree-value";
    value.append(key);
    const token = document.createElement("span");
    token.className = node.text.startsWith('"') ? "tree-string" : "tree-literal";
    token.textContent = node.text;
    value.append(token);
    return value;
  }

  const details = document.createElement("details");
  const summary = document.createElement("summary");
  const object = node.text === "{";
  summary.append(key, object ? "{ }" : "[ ]");
  const count = document.createElement("span");
  count.className = "tree-count";
  const length = node.children.length;
  const label = object ? "property" : "item";
  count.textContent = "  " + length + " " + (length === 1 ? label : object ? "properties" : "items");
  summary.append(count);
  details.append(summary);
  details.addEventListener("toggle", () => {
    if (!details.open || details.children.length > 1 || !length) return;
    const children = document.createElement("div");
    children.className = "tree-children";
    node.children.forEach((child, index) => {
      children.append(treeElement(child, (object ? child.key : index) + ": "));
    });
    details.append(children);
  });
  return details;
}

function renderTree() {
  const text = valid ? source.value : null;
  if (renderedTreeSource === text && tree.hasChildNodes()) return;
  renderedTreeSource = text;
  if (!valid) {
    const placeholder = document.createElement("p");
    placeholder.className = "tree-placeholder";
    placeholder.textContent = "Valid JSON appears here…";
    tree.replaceChildren(placeholder);
    return;
  }
  const root = treeElement(buildJSONTree(text));
  tree.replaceChildren(root);
  if (root instanceof HTMLDetailsElement) root.open = true;
}

function setMode(nextMode) {
  mode = nextMode;
  renderOutput();
  if (valid) outputStatus.textContent = nextMode === "beautify" ? "JSON beautified." : "JSON minified.";
}

source.addEventListener("input", refresh);
indent.addEventListener("change", () => setMode("beautify"));
beautify.addEventListener("click", () => setMode("beautify"));
minify.addEventListener("click", () => setMode("minify"));
document.querySelector("#view-options").addEventListener("change", (event) => {
  const showTree = event.target.value === "tree";
  tree.hidden = !showTree;
  output.hidden = showTree;
  if (showTree) renderTree();
});
document.querySelector("#example").addEventListener("click", () => {
  source.value = example;
  mode = "beautify";
  refresh();
});
clear.addEventListener("click", () => {
  source.value = "";
  refresh();
  source.focus();
});
document.querySelector("#open-file").addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", async () => {
  const file = fileInput.files[0];
  fileInput.value = "";
  if (!file) return;
  const reading = ++revision;
  try {
    const text = await file.text();
    if (reading !== revision) return;
    source.value = text;
    refresh();
  } catch {
    if (reading === revision) outputStatus.textContent = "Could not read the file.";
  }
});
copy.addEventListener("click", async () => {
  const text = output.value;
  try {
    await navigator.clipboard.writeText(text);
    if (text === output.value) outputStatus.textContent = "Copied.";
  } catch {
    if (text !== output.value) return;
    const textView = document.querySelector('input[name="view"][value="text"]');
    textView.checked = true;
    textView.dispatchEvent(new Event("change", { bubbles: true }));
    output.focus();
    output.select();
    outputStatus.textContent = document.execCommand("copy") ? "Copied." : "Press Ctrl+C or Command+C to copy.";
  }
});
download.addEventListener("click", () => {
  const url = URL.createObjectURL(new Blob([output.value], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "formatted.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

refresh();
