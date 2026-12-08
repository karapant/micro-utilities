"use strict";

const byId = id => document.getElementById(id);
const equation = byId("equation");
const canvas = byId("canvas");
const output = byId("latex");
const preview = byId("rendered-equation");
const copy = byId("copy");
const examples = byId("examples");
const format = byId("latex-format");
const resumeDraft = byId("resume-draft");
const matrixDialog = byId("matrix-dialog");
const delimiterDialog = byId("delimiter-dialog");

const row = (value = "") => Array.isArray(value) ? value : [value];
const structure = (type, ...slots) => ({ type, slots: slots.map(row) });
const matrix = (rows, columns, brackets = "bmatrix", values = []) => ({
  ...structure("matrix", ...Array.from({ length: rows * columns }, (_, i) => values[i] ?? "")),
  columns,
  brackets
});

const samples = [
  ["Gaussian integral", () => [
    "", structure("integral", "−∞", "∞"), "",
    structure("power", "e", ["−", structure("power", "x", "2"), ""]),
    " dx = ", structure("root", "π"), ""
  ]],
  ["Quadratic formula", () => [
    "x = ", structure("fraction", [
      "−b ± ", structure("root", ["", structure("power", "b", "2"), " − 4ac"]), ""
    ], "2a"), ""
  ]],
  ["Infinite series", () => [
    "", structure("sum", "n = 1", "∞"), "",
    structure("fraction", "1", ["", structure("power", "n", "2"), ""]),
    " = ", structure("fraction", ["", structure("power", "π", "2"), ""], "6"), ""
  ]],
  ["Matrix multiplication", () => [
    "", matrix(2, 2, "bmatrix", ["a", "b", "c", "d"]), " ",
    matrix(2, 2, "bmatrix", ["x", "0", "0", "y"]), " = ",
    matrix(2, 2, "bmatrix", ["ax", "by", "cx", "dy"]), ""
  ]]
];

const templateTools = [
  ["Fraction", "fraction", "fraction", "Numerator", "Denominator"],
  ["Square root", "√x", "root", "Radicand"],
  ["Power", "xⁿ", "power", "Base", "Exponent"],
  ["Subscript", "xₙ", "subscript", "Base", "Subscript"],
  ["Integral", "∫", "integral", "Lower bound", "Upper bound"],
  ["Sum", "∑", "sum", "Lower bound", "Upper bound"],
  ["Limit", "lim", "limit", "Approach"],
  ["Brackets", "(x)", "group", "Bracket contents"],
  ["Delimiters", "{x}", "delimited", "Delimiter contents"],
  ["Split horizontally", "□ □", "splitAcross", "Left slot", "Right slot"],
  ["Split vertically", "stack", "splitDown", "Top slot", "Bottom slot"],
  ["Matrix 2×2", "[⋯]", "matrix2"]
];

const extraTools = [
  ["Nth root", "ⁿ√x", "indexedRoot", "Radicand", "Root index"],
  ["Product", "∏", "product", "Lower bound", "Upper bound"],
  ["Double integral", "∬", "doubleIntegral", "Lower bound", "Upper bound"],
  ["Absolute", "|x|", "absolute", "Absolute value"],
  ["Matrix 3×3", "[⋮]", "matrix3"],
  ["Custom matrix", "[⋱]", "customMatrix"],
  ["Binomial", "(ⁿₖ)", "binomial", "Top", "Bottom"]
];
const functionTools = [
  ["Logarithm", "log", "log", "Argument"],
  ["Logarithm with base", "logₐ", "logBase", "Base", "Argument"],
  ["Natural log", "ln", "ln", "Argument"],
  ["Exponential", "exp", "exp", "Argument"],
  ["Sine", "sin", "sin", "Argument"],
  ["Cosine", "cos", "cos", "Argument"],
  ["Tangent", "tan", "tan", "Argument"]
];

const greekCommands = {
  "α": "alpha", "β": "beta", "γ": "gamma", "δ": "delta", "ε": "epsilon", "ζ": "zeta",
  "η": "eta", "θ": "theta", "ι": "iota", "κ": "kappa", "λ": "lambda", "μ": "mu",
  "ν": "nu", "ξ": "xi", "ο": "o", "π": "pi", "ρ": "rho", "σ": "sigma",
  "τ": "tau", "υ": "upsilon", "φ": "phi", "χ": "chi", "ψ": "psi", "ω": "omega",
  "Γ": "Gamma", "Δ": "Delta", "Θ": "Theta", "Λ": "Lambda", "Ξ": "Xi", "Π": "Pi",
  "Σ": "Sigma", "Υ": "Upsilon", "Φ": "Phi", "Ψ": "Psi", "Ω": "Omega",
  "ϵ": "varepsilon", "ϑ": "vartheta", "ϕ": "varphi", "ϱ": "varrho", "ς": "varsigma", "ϖ": "varpi"
};

const symbolGroups = [
  ["Arithmetic", [
    ["Plus", "+"], ["Minus", "−", "-"], ["Times", "×", "\\times"], ["Divide", "÷", "\\div"],
    ["Dot product", "⋅", "\\cdot"], ["Plus or minus", "±", "\\pm"], ["Minus or plus", "∓", "\\mp"],
    ["Factorial", "!"], ["Infinity", "∞", "\\infty"]
  ]],
  ["Relations", [
    ["Equals", "="], ["Not equal", "≠", "\\neq"], ["Approximately equal", "≈", "\\approx"],
    ["Equivalent", "≡", "\\equiv"], ["Less than", "<"], ["Greater than", ">"],
    ["At most", "≤", "\\leq"], ["At least", "≥", "\\geq"], ["Much less than", "≪", "\\ll"],
    ["Much greater than", "≫", "\\gg"], ["Proportional to", "∝", "\\propto"], ["Similar to", "∼", "\\sim"]
  ]],
  ["Calculus", [
    ["Partial derivative", "∂", "\\partial"], ["Nabla", "∇", "\\nabla"],
    ["Prime", "′", "{}^{\\prime}"], ["Double prime", "″", "{}^{\\prime\\prime}"],
    ["Degree", "°", "{}^{\\circ}"]
  ]]
];

const notationGroups = [
  ["Sets", [
    ["Element of", "∈", "\\in"], ["Not an element of", "∉", "\\notin"], ["Union", "∪", "\\cup"],
    ["Intersection", "∩", "\\cap"], ["Subset", "⊂", "\\subset"], ["Subset or equal", "⊆", "\\subseteq"],
    ["Superset", "⊃", "\\supset"], ["Superset or equal", "⊇", "\\supseteq"],
    ["Set difference", "∖", "\\setminus"], ["Empty set", "∅", "\\varnothing"]
  ]],
  ["Number systems", [
    ["Natural numbers", "ℕ", "\\mathbb{N}"], ["Integers", "ℤ", "\\mathbb{Z}"],
    ["Rational numbers", "ℚ", "\\mathbb{Q}"], ["Real numbers", "ℝ", "\\mathbb{R}"],
    ["Complex numbers", "ℂ", "\\mathbb{C}"]
  ]],
  ["Logic", [
    ["For all", "∀", "\\forall"], ["Exists", "∃", "\\exists"], ["Does not exist", "∄", "\\nexists"],
    ["Logical and", "∧", "\\land"], ["Logical or", "∨", "\\lor"], ["Negation", "¬", "\\neg"],
    ["Implies", "⇒", "\\Rightarrow"], ["If and only if", "⇔", "\\Leftrightarrow"]
  ]],
  ["Arrows and geometry", [
    ["Left arrow", "←", "\\leftarrow"], ["Right arrow", "→", "\\to"],
    ["Left-right arrow", "↔", "\\leftrightarrow"], ["Maps to", "↦", "\\mapsto"],
    ["Angle", "∠", "\\angle"], ["Perpendicular", "⊥", "\\perp"], ["Parallel", "∥", "\\parallel"],
    ["Horizontal ellipsis", "…", "\\ldots"], ["Centered ellipsis", "⋯", "\\cdots"]
  ]]
];

const greekTools = (symbols, prefix = "") => Array.from(symbols, symbol => {
  if (symbol === "ς") return ["Final sigma", symbol];
  const name = greekCommands[symbol] === "o" ? "omicron" : greekCommands[symbol].replace(/^var/, "");
  return [prefix + name[0].toUpperCase() + name.slice(1), symbol];
});
const greekGroups = [
  ["Lowercase", greekTools("αβγδεζηθικλμνξοπρστυφχψω")],
  ["Uppercase", greekTools("ΓΔΘΛΞΠΣΥΦΨΩ", "Capital ")],
  ["Variants", greekTools("ϵϑϕϱςϖ", "Variant ")]
];
const symbolLatex = Object.fromEntries([
  ...Object.entries(greekCommands).map(([symbol, command]) => [symbol, symbol === "ο" ? command : "\\" + command]),
  ...[...symbolGroups, ...notationGroups].flatMap(([, tools]) => tools.map(([, symbol, latex]) => [symbol, latex ?? symbol]))
]);

const templates = Object.fromEntries([...templateTools, ...extraTools, ...functionTools].map(tool => [tool[2], tool]));
const functionNames = Object.fromEntries(functionTools.map(([, , type]) => [type, type === "logBase" ? "log" : type]));
const pickTemplates = (...types) => types.map(type => templates[type]);
const symbolTools = groups => groups.map(([name, tools]) => [name, tools.map(([label, symbol]) => [label, symbol])]);
const categories = [
  ["Structures", false, [
    ["Basics", pickTemplates("fraction", "root", "power", "subscript")],
    ["Delimiters", pickTemplates("group", "delimited")],
    ["Layout", pickTemplates("splitAcross", "splitDown")],
    ["Calculus", pickTemplates("integral", "sum", "limit")]
  ]],
  ["Greek", true, greekGroups],
  ["Symbols", true, symbolTools(symbolGroups)],
  ["Notation", true, symbolTools(notationGroups)],
  ["Advanced", false, [
    ["Roots and groups", pickTemplates("indexedRoot", "absolute", "binomial")],
    ["Calculus", pickTemplates("product", "doubleIntegral")],
    ["Matrices", pickTemplates("matrix2", "matrix3", "customMatrix")],
    ["Functions", functionTools]
  ]]
];
const shortToolLabels = {
  subscript: "Sub", group: "Parens", delimited: "Delims", absolute: "Abs.", binomial: "Binom.",
  log: "Log", logBase: "Log base", ln: "Ln", exp: "Exp", splitAcross: "Side by side", splitDown: "Stack"
};
const operators = { integral: ["∫", "int"], doubleIntegral: ["∬", "iint"], sum: ["∑", "sum"], product: ["∏", "prod"], limit: ["lim", "lim"] };
const delimiters = {
  round: ["Parenthesis", ["(", "("], [")", ")"]],
  square: ["Square bracket", ["[", "["], ["]", "]"]],
  brace: ["Curly brace", ["{", "\\{"], ["}", "\\}"]],
  angle: ["Angle bracket", ["⟨", "\\langle "], ["⟩", "\\rangle "]],
  bar: ["Vertical bar", ["|", "|"], ["|", "|"]],
  doubleBar: ["Double bar", ["‖", "\\lVert "], ["‖", "\\rVert "]],
  floor: ["Floor bracket", ["⌊", "\\lfloor "], ["⌋", "\\rfloor "]],
  ceiling: ["Ceiling bracket", ["⌈", "\\lceil "], ["⌉", "\\rceil "]],
  none: ["None", ["", "."], ["", "."]]
};
const mathEscapes = {
  " ": "\\,", "\\": "\\backslash ", "{": "\\{", "}": "\\}", "%": "\\%",
  "$": "\\$", "#": "\\#", "&": "\\&", "_": "\\_", "^": "\\hat{}", "~": "\\sim "
};
const draftKey = "formula-studio:draft:v3";
let lines = [row()];
let entries = [];
let lastEntry;
let currentLatex = "";
let copyTimer;
let savedLines;
let saveDraft = false;
const undoStack = [];
const redoStack = [];

try {
  const saved = localStorage.getItem(draftKey) ?? localStorage.getItem("formula-studio:draft:v2");
  const draft = JSON.parse(saved ?? localStorage.getItem("formula-studio:draft:v1"));
  const oldStarter = saved === null && JSON.stringify(draft?.model) === JSON.stringify(samples[0][1]());
  if (Array.isArray(draft?.lines) && draft.lines.length) savedLines = draft.lines;
  else if (!oldStarter && Array.isArray(draft?.model) && draft.model.length) savedLines = [draft.model];
  if (Array.from(format.options).some(option => option.value === draft?.format)) format.value = draft.format;
} catch { /* The editor also works when browser storage is unavailable. */ }
resumeDraft.hidden = !savedLines?.some(parts => parts.some(part => typeof part !== "string" || part.trim()));

function element(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content !== undefined) node.textContent = content;
  return node;
}

function textLatex(value) {
  return Array.from(value, symbol => {
    const latex = symbolLatex[symbol] ?? mathEscapes[symbol] ?? symbol;
    return /^\\[a-zA-Z]+$/.test(latex) ? latex + " " : latex;
  }).join("");
}

function toLatex(parts) {
  return parts.map(part => typeof part === "string" ? textLatex(part) : structureLatex(part)).join("");
}

function structureLatex({ type, slots, columns, brackets, left, right }) {
  const values = slots.map(toLatex);
  const [a, b] = values;
  if (Object.hasOwn(functionNames, type)) {
    const base = type === "logBase" ? `_{${a.trimEnd()}}` : "";
    const argument = (type === "logBase" ? b : a).trimEnd();
    return `\\${functionNames[type]}${base}\\left(${argument}\\right)`;
  }
  switch (type) {
    case "fraction": return `\\frac{${a.trimEnd()}}{${b.trimEnd()}}`;
    case "binomial": return `\\binom{${a.trimEnd()}}{${b.trimEnd()}}`;
    case "root": return `\\sqrt{${a.trimEnd()}}`;
    case "indexedRoot": return `\\sqrt[${b.trimEnd()}]{${a.trimEnd()}}`;
    case "power":
    case "subscript": {
      const base = a.trimEnd();
      const singleAtom = /^[\p{L}\p{N}]$/u.test(base) || /^\\[a-zA-Z]+$/.test(base);
      const groupedBase = singleAtom ? base : `{${base}}`;
      return groupedBase + (type === "power" ? "^" : "_") + `{${b.trimEnd()}}`;
    }
    case "group": return `\\left(${a.trimEnd()}\\right)`;
    case "absolute": return `\\left|${a.trimEnd()}\\right|`;
    case "delimited":
      return `\\left${delimiters[left][1][1]}${a.trimEnd()}\\right${delimiters[right][2][1]}`;
    case "splitAcross":
      return `\\begin{array}{cc}${a.trimEnd()} & ${b.trimEnd()}\\end{array}`;
    case "splitDown":
      return `\\begin{gathered}${a.trimEnd() || "{}"} \\\\ ${b.trimEnd() || "{}"}\\end{gathered}`;
    case "matrix": {
      const cells = values.map(value => value.trim());
      const rows = Array.from({ length: cells.length / columns }, (_, i) => cells.slice(i * columns, (i + 1) * columns).join(" & "));
      return `\\begin{${brackets}}` + rows.join(" \\\\ ") + `\\end{${brackets}}`;
    }
    default: {
      const command = "\\" + operators[type][1];
      if (!a.trim() && !b?.trim()) return command + " ";
      return command + (a.trim() ? `_{${a.trimEnd()}}` : "") + (b?.trim() ? `^{${b.trimEnd()}}` : "") + " ";
    }
  }
}

function updateOutput() {
  const rows = lines.map(parts => toLatex(parts).trim());
  currentLatex = rows[0];
  if (rows.length > 1 && rows.some(Boolean)) {
    currentLatex = "\\begin{gathered}\n" + rows.map(value => value || "{}").join(" \\\\ \n") + "\n\\end{gathered}";
  }
  renderPreview(currentLatex);
  if (currentLatex && format.value === "inline") currentLatex = `\\(${currentLatex}\\)`;
  if (currentLatex && format.value === "display") currentLatex = `\\[\n${currentLatex}\n\\]`;
  output.replaceChildren();
  output.classList.toggle("empty-output", !currentLatex);
  if (currentLatex) {
    const commands = currentLatex.split(/(\\[a-zA-Z]+)/g);
    commands.forEach((value, i) => output.append(i % 2 ? element("span", "command", value) : value));
  } else {
    output.textContent = "Your LaTeX will appear here.";
  }
  copy.disabled = !currentLatex;
  byId("print").disabled = !currentLatex;
  byId("clear").disabled = lines.length === 1 && !currentLatex;
  byId("remove-row").disabled = lines.length === 1;
  byId("undo").disabled = !undoStack.length;
  byId("redo").disabled = !redoStack.length;
  if (saveDraft) {
    resumeDraft.hidden = true;
    try {
      localStorage.setItem(draftKey, JSON.stringify({ lines, format: format.value }));
    } catch { /* Keep this edit in memory if storage is unavailable. */ }
  }
}

function renderPreview(latex) {
  let message = "Enter an equation to see its preview.";
  if (latex) {
    try {
      window.katex.render(latex, preview, {
        output: "mathml",
        displayMode: format.value !== "inline",
        trust: false,
        maxExpand: 200
      });
      return;
    } catch {
      message = "This LaTeX could not be rendered.";
    }
  }
  preview.replaceChildren(element("p", "preview-message", message));
}

const measure = document.createElement("canvas").getContext("2d");
function resizeEntry(input) {
  const style = getComputedStyle(input);
  measure.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  input.style.width = `${Math.ceil(measure.measureText(input.value || input.placeholder).width) + 3}px`;
}

function makeEntry(parts, index, label) {
  const input = element("input", "math-entry");
  input.type = "text";
  input.value = parts[index];
  input.autocomplete = "off";
  input.autocapitalize = "off";
  input.spellcheck = false;
  const isEmptyRow = parts.length === 1;
  const line = lines.indexOf(parts);
  input.placeholder = isEmptyRow ? "□" : "";
  input.classList.toggle("gap", !isEmptyRow);
  input.setAttribute("aria-label", line >= 0 ? (lines.length === 1 ? "Equation term" : `Equation row ${line + 1} term`) : label);
  const entry = { input, parts, index };
  entries.push(entry);

  input.addEventListener("focus", () => { lastEntry = entry; });
  input.addEventListener("input", event => {
    if (!event.isComposing && input.value.includes("-")) {
      const { selectionStart, selectionEnd } = input;
      input.value = input.value.replaceAll("-", "−");
      input.setSelectionRange(selectionStart, selectionEnd);
    }
    recordChange(entry, parts[index].length);
    parts[index] = input.value;
    updateOutput();
    resizeEntry(input);
  });
  input.addEventListener("keydown", event => handleEntryKey(event, entry));
  return input;
}

function renderRow(parts, label) {
  const container = element("span", "math-row");
  parts.forEach((part, index) => {
    container.append(typeof part === "string" ? makeEntry(parts, index, label) : renderStructure(part));
  });
  return container;
}

function renderStructure(node) {
  const { type, slots, columns, brackets, left, right } = node;
  const labels = type === "matrix" ? [] : templates[type].slice(3);
  const slot = i => renderRow(slots[i], labels[i] ?? `Row ${Math.floor(i / columns) + 1} column ${i % columns + 1}`);
  const wrap = (className, ...children) => {
    const wrapper = element("span", className);
    wrapper.append(...children);
    return wrapper;
  };
  const sign = text => element("span", "sign", text);
  const bracket = text => element("span", "bracket", text);
  const script = (tag, content) => {
    const node = element(tag);
    node.append(content);
    return node;
  };
  if (Object.hasOwn(functionNames, type)) {
    const name = element("span", "function-name", functionNames[type]);
    const label = type === "logBase" ? wrap("expression script", name, script("sub", slot(0))) : name;
    const argument = wrap("expression delimited", bracket("("), slot(type === "logBase" ? 1 : 0), bracket(")"));
    return wrap("expression", label, argument);
  }

  switch (type) {
    case "fraction": return wrap("fraction", wrap("", slot(0)), wrap("", slot(1)));
    case "splitAcross": return wrap("expression split-across", slot(0), slot(1));
    case "splitDown": return wrap("split-down", slot(0), slot(1));
    case "binomial": return wrap("expression", bracket("("), wrap("fraction binomial", wrap("", slot(0)), wrap("", slot(1))), bracket(")"));
    case "root":
    case "indexedRoot": {
      const radicand = slot(0);
      const radical = wrap("expression radical", sign("√"), wrap("radicand", radicand));
      if (type === "indexedRoot") radical.prepend(wrap("root-index", slot(1)));
      return radical;
    }
    case "power":
    case "subscript": {
      const base = slot(0);
      const value = slot(1);
      return wrap("expression script", base, script(type === "power" ? "sup" : "sub", value));
    }
    case "group":
    case "absolute":
    case "delimited": {
      const style = type === "group" ? "round" : "bar";
      const opening = delimiters[left ?? style][1][0];
      const closing = delimiters[right ?? style][2][0];
      return wrap("expression delimited", bracket(opening), slot(0), bracket(closing));
    }
    case "matrix": {
      const grid = wrap("matrix-grid", ...slots.map((_, i) => slot(i)));
      grid.style.gridTemplateColumns = `repeat(${columns}, max-content)`;
      if (brackets === "matrix") return wrap("expression", grid);
      return wrap(`expression matrix ${brackets}`, bracket(""), grid, bracket(""));
    }
    default: {
      const lower = slot(0);
      const upper = slots[1] ? slot(1) : null;
      const operator = sign(operators[type][0]);
      if (type === "integral" || type === "doubleIntegral") return wrap("expression large-op", operator, wrap("limits", upper, lower));
      return wrap("expression large-op stacked", ...(upper ? [wrap("limits", upper)] : []), operator, wrap("limits", lower));
    }
  }
}

function render(focus) {
  entries = [];
  equation.replaceChildren(...lines.map((parts, index) => {
    const line = element("div", "equation-line");
    line.dataset.row = index;
    line.append(renderRow(parts, "Equation term"));
    return line;
  }));
  const entryByInput = new Map(entries.map(entry => [entry.input, entry]));
  entries = Array.from(equation.querySelectorAll("input"), input => entryByInput.get(input));
  updateOutput();
  entries.forEach(entry => resizeEntry(entry.input));
  resizeDelimiters();
  lastEntry = entries.at(-1);
  if (focus) {
    const target = focus.parts
      ? entries.find(entry => entry.parts === focus.parts && entry.index === focus.index)
      : entries[focus.index];
    focusEntry(target ?? lastEntry, focus.end);
  }
}

function resizeDelimiters() {
  for (const expression of equation.querySelectorAll(".delimited")) {
    const [opening, contents, closing] = expression.children;
    for (const bracket of [opening, closing]) {
      if (!bracket.textContent) continue;
      const scale = Math.max(1, contents.offsetHeight / bracket.offsetHeight);
      bracket.style.transform = `scaleY(${scale})`;
    }
  }
}

function focusEntry(entry, position = entry.input.value.length) {
  entry.input.focus();
  entry.input.setSelectionRange(position, position);
}

function snapshot(entry = lastEntry, end = entry?.input.selectionEnd) {
  return { lines: JSON.stringify(lines), index: entries.indexOf(entry), end };
}

function recordChange(entry, end) {
  saveDraft = true;
  undoStack.push(snapshot(entry, end));
  redoStack.length = 0;
}

function restore(from, to) {
  if (!from.length) return;
  to.push(snapshot());
  const state = from.pop();
  lines = JSON.parse(state.lines);
  render(state);
}

function handleEntryKey(event, entry) {
  const { input, parts, index } = entry;
  if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
  const shortcuts = { "/": "fraction", "^": "power", "_": "subscript" };
  if (Object.hasOwn(shortcuts, event.key)) {
    event.preventDefault();
    insertStructure(shortcuts[event.key]);
    return;
  }
  if (event.shiftKey) return;
  if (input.selectionStart !== input.selectionEnd) return;
  const position = input.selectionStart;
  const start = position === 0;
  const end = position === input.value.length;
  const direction = event.key === "ArrowLeft" && start ? -1 : event.key === "ArrowRight" && end ? 1 : 0;
  if (direction) {
    const neighbor = entries[entries.indexOf(entry) + direction];
    if (neighbor) {
      event.preventDefault();
      focusEntry(neighbor, direction === 1 ? 0 : neighbor.input.value.length);
    }
    return;
  }
  if ((event.key === "Backspace" && start && index > 0) || (event.key === "Delete" && end && index < parts.length - 1)) {
    event.preventDefault();
    recordChange();
    const before = event.key === "Backspace" ? index - 2 : index;
    const caret = parts[before].length;
    parts.splice(before, 3, parts[before] + parts[before + 2]);
    render({ parts, index: before, end: caret });
    return;
  }
}

function insertStructure(type, createNode) {
  const labels = templates[type]?.slice(3) ?? [];
  const { parts, index, input } = lastEntry;
  let start = input.selectionStart;
  const end = input.selectionEnd;
  const value = parts[index];
  let selected = value.slice(start, end);
  if (!selected && (type === "power" || type === "subscript" || type === "fraction")) {
    const previous = value.slice(0, start).match(/(?:[0-9.]+|[\p{L})\]])$/u)?.[0];
    if (previous) {
      selected = previous;
      start -= previous.length;
    }
  }

  recordChange();
  if ((type === "splitAcross" || type === "splitDown") && start === end && value) {
    const node = structure(type, value.slice(0, start), value.slice(start));
    parts.splice(index, 1, "", node, "");
    render({ parts: node.slots[start === 0 ? 0 : 1], index: 0 });
    return;
  }
  const isPostfix = !selected && start === 0 && index > 0 && (type === "power" || type === "subscript");
  const node = createNode
    ? createNode(selected)
    : structure(type, selected, ...labels.slice(1).map(() => ""));
  if (isPostfix) {
    node.slots[0] = ["", parts[index - 1], ""];
    parts.splice(index - 1, 2, node, value.slice(end));
  } else {
    parts.splice(index, 1, value.slice(0, start), node, value.slice(end));
  }
  const next = !createNode && ((selected && type !== "indexedRoot") || isPostfix)
    ? (node.slots[1] ?? node.slots[0]) : node.slots[0];
  render({ parts: next, index: 0 });
}

function insertSymbol(symbol) {
  const { parts, index, input } = lastEntry;
  const start = input.selectionStart;
  recordChange();
  parts[index] = parts[index].slice(0, start) + symbol + parts[index].slice(input.selectionEnd);
  input.value = parts[index];
  updateOutput();
  resizeEntry(input);
  focusEntry(lastEntry, start + symbol.length);
}

function makeTool(tool, compact) {
  const [label, symbol, type] = tool;
  const button = element("button", "tool");
  button.type = "button";
  button.title = label;
  button.setAttribute("aria-label", label);
  const icon = element("span", "tool-symbol", symbol);
  icon.setAttribute("aria-hidden", "true");
  if (symbol === "fraction") {
    const fraction = element("span", "mini-fraction");
    fraction.append(element("span", "", "a"), element("span", "", "b"));
    icon.replaceChildren(fraction);
  } else if (symbol === "stack") {
    const stack = element("span", "split-down mini-stack");
    stack.append(element("span", "", "□"), element("span", "", "□"));
    icon.replaceChildren(stack);
  }
  button.append(icon);
  if (!compact) {
    const shortLabel = shortToolLabels[type];
    button.append(element("span", shortLabel ? "tool-name tool-name-full" : "tool-name", label));
    if (shortLabel) button.append(element("span", "tool-name tool-name-short", shortLabel));
  }
  button.addEventListener("click", () => {
    if (type === "customMatrix" || type === "delimited") {
      const dialog = type === "customMatrix" ? matrixDialog : delimiterDialog;
      dialog.returnValue = "";
      dialog.showModal();
    } else if (type === "matrix2" || type === "matrix3") {
      const size = Number(type.at(-1));
      insertStructure("matrix", selected => matrix(size, size, "bmatrix", [selected]));
    } else if (type) {
      insertStructure(type);
    } else {
      insertSymbol(symbol);
    }
  });
  return button;
}

function makeCategory([name, compact, subcategories]) {
  const id = name.toLowerCase();
  const section = element("section", "tool-category");
  section.setAttribute("aria-labelledby", `${id}-heading`);
  const header = element("div", "category-header");
  const title = element("h3");
  title.id = `${id}-heading`;
  const button = element("button", "category-button", name);
  button.type = "button";
  const chevron = element("span", "chevron");
  chevron.setAttribute("aria-hidden", "true");
  button.append(chevron);
  title.append(button);
  const submenu = element("div", "subcategory-menu");
  submenu.id = `${id}-subcategories`;
  button.setAttribute("aria-controls", submenu.id);
  const grid = element("div", compact ? "tools compact-tools" : "tools");
  let pinned = false;

  function showSubcategories(open) {
    submenu.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
    if (!open) pinned = false;
  }

  for (const [label, tools] of subcategories) {
    const subgroup = element("div", "subcategory");
    const heading = element("h4", "subcategory-title", label);
    const subgroupTools = element("div", compact ? "tools compact-tools" : "tools");
    for (const tool of tools) {
      grid.append(makeTool(tool, compact));
      subgroupTools.append(makeTool(tool, compact));
    }
    subgroup.append(heading, subgroupTools);
    submenu.append(subgroup);
  }

  showSubcategories(false);
  button.addEventListener("pointerenter", event => {
    if (event.pointerType === "mouse") showSubcategories(true);
  });
  header.addEventListener("pointerleave", () => {
    if (!pinned && !submenu.contains(document.activeElement)) showSubcategories(false);
  });
  button.addEventListener("click", () => {
    pinned = !pinned;
    showSubcategories(pinned);
  });
  button.addEventListener("keydown", event => {
    if (event.key !== "ArrowDown") return;
    event.preventDefault();
    pinned = true;
    showSubcategories(true);
    submenu.querySelector("button").focus();
  });
  submenu.addEventListener("click", event => {
    if (event.target.closest(".tool")) showSubcategories(false);
  });
  header.addEventListener("focusout", event => {
    if (!header.contains(event.relatedTarget)) showSubcategories(false);
  });
  header.addEventListener("keydown", event => {
    if (event.key === "Escape" && !submenu.hidden) {
      showSubcategories(false);
      button.focus();
    }
  });
  document.addEventListener("click", event => {
    if (!header.contains(event.target)) showSubcategories(false);
  });
  header.append(title, submenu);
  section.append(header, grid);
  return section;
}

byId("categories").append(...categories.map(makeCategory));

resumeDraft.addEventListener("click", () => {
  recordChange();
  lines = savedLines;
  render({ index: Infinity });
});

for (const [label, build] of samples) {
  const button = element("button", "", label);
  button.type = "button";
  button.addEventListener("click", () => {
    recordChange();
    lines = [build()];
    examples.open = false;
    render({ index: Infinity });
  });
  byId("examples-menu").append(button);
}

document.addEventListener("click", event => {
  if (!examples.contains(event.target)) examples.open = false;
});
examples.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    examples.open = false;
    examples.querySelector("summary").focus();
  }
});
function activeRow() {
  return Number(lastEntry.input.closest(".equation-line").dataset.row);
}

function addRow() {
  recordChange();
  const parts = row();
  lines.splice(activeRow() + 1, 0, parts);
  render({ parts, index: 0 });
}

canvas.addEventListener("click", event => {
  if (event.target.classList.contains("equation-line")) {
    const parts = lines[Number(event.target.dataset.row)];
    focusEntry(entries.find(entry => entry.parts === parts && entry.index === parts.length - 1));
  } else if (event.target === canvas || event.target === equation) {
    focusEntry(entries.at(-1));
  }
});
byId("clear").addEventListener("click", () => {
  recordChange();
  lines = [row()];
  render({ index: 0 });
});
byId("add-row").addEventListener("click", addRow);
byId("remove-row").addEventListener("click", () => {
  const index = activeRow();
  recordChange();
  lines.splice(index, 1);
  const parts = lines[Math.min(index, lines.length - 1)];
  render({ parts, index: parts.length - 1 });
});
byId("undo").addEventListener("click", () => restore(undoStack, redoStack));
byId("redo").addEventListener("click", () => restore(redoStack, undoStack));
equation.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.isComposing && !event.altKey && !event.ctrlKey && !event.metaKey) {
    event.preventDefault();
    if (!event.repeat) addRow();
    return;
  }
  if ((!event.metaKey && !event.ctrlKey) || event.altKey) return;
  const key = event.key.toLowerCase();
  if (key === "z" || key === "y") {
    event.preventDefault();
    if (key === "y" || event.shiftKey) restore(redoStack, undoStack);
    else restore(undoStack, redoStack);
  }
});
window.addEventListener("resize", () => {
  entries.forEach(entry => resizeEntry(entry.input));
  resizeDelimiters();
});
format.addEventListener("change", updateOutput);

function configureDialog(name, label, insert) {
  const dialog = byId(`${name}-dialog`);
  byId(`${name}-cancel`).addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    if (dialog.returnValue !== "insert") {
      document.querySelector(`.tool-category > .tools [aria-label="${label}"]`).focus();
    }
  });
  byId(`${name}-form`).addEventListener("submit", event => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    dialog.close("insert");
    insert(fields);
  });
}

configureDialog("matrix", "Custom matrix", fields => {
  insertStructure("matrix", selected => matrix(
    Number(fields.get("rows")), Number(fields.get("columns")), fields.get("brackets"), [selected]
  ));
});

const delimiterFields = Array.from(delimiterDialog.querySelectorAll("select"));
delimiterFields.forEach((select, index) => {
  for (const [value, [label, left, right]] of Object.entries(delimiters)) {
    const [glyph] = index === 0 ? left : right;
    const option = element("option", "", glyph ? `${glyph}  ${label}` : label);
    option.value = value;
    select.append(option);
  }
  select.addEventListener("change", () => {
    byId("delimiter-insert").disabled = delimiterFields.every(field => field.value === "none");
  });
});
configureDialog("delimiter", "Delimiters", fields => {
  insertStructure("delimited", selected => ({
    ...structure("delimited", selected),
    left: fields.get("left"),
    right: fields.get("right")
  }));
});

byId("print").addEventListener("click", () => window.print());
window.addEventListener("beforeprint", () => {
  const math = equation.cloneNode(true);
  for (const input of math.querySelectorAll("input")) {
    if (input.value || input.placeholder === "□") {
      input.replaceWith(element("span", "print-term", input.value));
    } else {
      input.remove();
    }
  }
  byId("print-equation").replaceChildren(...math.children);
});
window.addEventListener("afterprint", () => byId("print-equation").replaceChildren());

copy.addEventListener("click", async () => {
  const latex = currentLatex;
  let copied = false;
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(latex);
      copied = true;
    } catch { /* Try the document clipboard command below. */ }
  }
  if (!copied) {
    const temporary = element("textarea", "sr-only");
    temporary.value = latex;
    document.body.append(temporary);
    temporary.select();
    try { copied = document.execCommand("copy"); } catch { /* Offer the selected code for manual copying. */ }
    temporary.remove();
    copy.focus();
  }
  if (!copied) {
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(output);
    selection.removeAllRanges();
    selection.addRange(range);
  }
  byId("copy-label").textContent = copied ? "Copied!" : "LaTeX selected";
  byId("status").textContent = copied ? "LaTeX copied to clipboard." : "Use your browser’s copy shortcut to copy the selected LaTeX.";
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => { byId("copy-label").textContent = "Copy LaTeX"; }, 2000);
});

render();
