"use strict";

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const svg = $("#canvas");
const gridSurface = $("#grid-surface");
const storageKey = "diagram-studio-v1";
const canvasWidth = 760;
const canvasHeight = 510;
const gridSize = 12;
const grips = {
  nw: [-1, -1], n: [0, -1], ne: [1, -1], e: [1, 0],
  se: [1, 1], s: [0, 1], sw: [-1, 1], w: [-1, 0],
};
const connectorPaths = [
  ["straight", "Straight"], ["curve", "Curved"],
  ["horizontal", "Elbow, horizontal first"], ["vertical", "Elbow, vertical first"],
];
const loopPaths = [["loop-above", "Loop above"], ["loop-below", "Loop below"]];
const shapes = {
  process: { name: "Process", label: "Process", width: 144, height: 54, color: "blue", tikz: "rectangle, rounded corners=3pt" },
  decision: { name: "Decision", label: "Decision?", width: 150, height: 88, color: "amber", tikz: "diamond, aspect=1.6" },
  terminal: { name: "Start / end", label: "Start", width: 142, height: 53, color: "green", tikz: "ellipse" },
  data: { name: "Input / output", label: "Input / output", width: 156, height: 56, color: "violet", tikz: "trapezium, trapezium left angle=72, trapezium right angle=108" },
  text: { name: "Text", label: "Label", width: 144, height: 45, color: "neutral", tikz: "rectangle" },
  initial: { name: "Initial marker", label: "", width: 18, height: 18, color: "neutral", tikz: "circle" },
  state: { name: "State", label: "State", width: 92, height: 92, color: "blue", tikz: "circle" },
  final: { name: "Accepting state", label: "Accept", width: 96, height: 96, color: "green", tikz: "circle, double, double distance=1.2pt" },
};
const colors = {
  blue: { name: "Blue", fill: "#E8F1FC", stroke: "#517AA7" },
  green: { name: "Green", fill: "#E1F2EC", stroke: "#467F70" },
  amber: { name: "Amber", fill: "#FFF1D9", stroke: "#A67332" },
  violet: { name: "Violet", fill: "#F0E9FA", stroke: "#7A64A0" },
  rose: { name: "Rose", fill: "#F9E8ED", stroke: "#A85D73" },
  neutral: { name: "Slate", fill: "#F1F4F8", stroke: "#677A90" },
};
const icons = {
  help: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M9 9a3 3 0 1 1 4 2.8c-1 .4-1 1.2-1 2.2 M12 17h.01",
  layers: "m12 3 9 5-9 5-9-5zm-9 9 9 5 9-5m-18 4 9 5 9-5",
  chevron: "m6 9 6 6 6-6",
  plus: "M12 5v14 M5 12h14",
  minus: "M5 12h14",
  diagram: "M8 3h8v5H8zm-5 13h7v5H3zm11 0h7v5h-7zM12 8v4M6.5 16v-4h11v4",
  undo: "M8 6 3 11l5 5 M3 11h11a5 5 0 0 1 5 5v2",
  redo: "m16 6 5 5-5 5 M21 11H10a5 5 0 0 0-5 5v2",
  trash: "M4 7h16 M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5",
  cursor: "m5 3 14 10-7 1-3 6z",
  arrow: "M4 18 19 5m-7 0h7v7",
  hand: "m7 13-1-3a1.5 1.5 0 0 1 3-.8l1 3V5a1.5 1.5 0 1 1 3 0v5-2a1.5 1.5 0 1 1 3 0v3-1a1.5 1.5 0 1 1 3 0v4c0 4-2 7-6 7-3 0-4-1-6-4l-2-3a1.5 1.5 0 1 1 2-1z",
  process: "M3 6h18v12H3z",
  decision: "m12 3 10 9-10 9-10-9z",
  terminal: "M8 6h8a6 6 0 0 1 0 12H8A6 6 0 0 1 8 6z",
  data: "M7 6h15l-5 12H2z",
  text: "M5 5h14m-7 0v14m-4 0h8M5 5v3m14-3v3",
  initial: "M12 12h.01 M12 8a4 4 0 1 1 0 8 4 4 0 1 1 0-8z",
  state: "M12 4a8 8 0 1 1 0 16 8 8 0 1 1 0-16z",
  final: "M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18z M12 6a6 6 0 1 1 0 12 6 6 0 1 1 0-12z",
  fit: "M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5m4-7h8v8H8z",
  sliders: "M5 4v5m0 4v7m7-16v9m0 4v3m7-16v2m0 4v10 M3 9h4v4H3zm7 4h4v4h-4zm7-7h4v4h-4z",
  code: "m8 6-6 6 6 6m8-12 6 6-6 6m-2-15-4 18",
  copy: "M8 8h12v13H8z M16 8V3H4v13h4",
  file: "M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6m-6 4h6",
  download: "M12 3v13m-4-4 4 4 4-4 M4 16v5h16v-5",
};

function svgNode(tag, attributes = {}) {
  const element = document.createElementNS(svg.namespaceURI, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  return element;
}

for (const element of $$("[data-icon]")) {
  const icon = svgNode("svg", {
    class: "icon", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
    "stroke-width": 1.65, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true",
  });
  icon.append(svgNode("path", { d: icons[element.dataset.icon] }));
  element.append(icon);
}

function node(id, shape, x, y, label = shapes[shape].label, color = shapes[shape].color) {
  return { id, shape, x, y, label, color, width: shapes[shape].width, height: shapes[shape].height };
}

function link(id, from, to, label = "", route = "straight") {
  return { id, from, to, label, route, arrow: "end", line: "solid" };
}

function blank() {
  return { nodes: [], links: [], next: 1, standalone: false, snap: true, connectorPath: "auto" };
}

function defaultView() {
  return { x: canvasWidth / 2, y: canvasHeight / 2, zoom: 1 };
}

function example(name) {
  if (name === "fsm") {
    return {
      ...blank(), next: 10,
      nodes: [
        node(1, "initial", 98, 265), node(2, "state", 242, 265, "Idle"),
        node(3, "state", 418, 265, "Running", "amber"), node(4, "final", 632, 265),
      ],
      links: [link(5, 1, 2), link(6, 2, 3, "start", "curve"), link(7, 3, 3, "tick", "loop-above"),
        link(8, 3, 2, "cancel", "curve"), link(9, 3, 4, "finish")],
    };
  }
  if (name === "cycle") {
    return {
      ...blank(), next: 9,
      nodes: [
        node(1, "process", 230, 136, "Draft"), node(2, "process", 515, 136, "Review", "violet"),
        node(3, "process", 515, 349, "Revise", "amber"), node(4, "terminal", 230, 349, "Approve"),
      ],
      links: [link(5, 1, 2), link(6, 2, 3, "Changes needed"), link(7, 3, 4), link(8, 4, 1, "Next iteration")],
    };
  }
  return {
    ...blank(), next: 12,
    nodes: [
      node(1, "terminal", 330, 53, "Request received"),
      node(2, "process", 330, 147, "Validate request"),
      node(3, "decision", 330, 251, "Valid?"),
      node(4, "data", 568, 251, "Return error", "rose"),
      node(5, "process", 330, 365, "Process request"),
      node(6, "terminal", 330, 459, "Done"),
    ],
    links: [link(7, 1, 2), link(8, 2, 3), link(9, 3, 4, "No"), link(10, 3, 5, "Yes"), link(11, 5, 6)],
  };
}

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(saved?.nodes) && Array.isArray(saved.links) && Number.isInteger(saved.next)) {
      const { camera, ...diagram } = saved;
      const validCamera = Number.isFinite(camera?.x) && Number.isFinite(camera?.y)
        && Number.isFinite(camera.zoom) && camera.zoom >= .35 && camera.zoom <= 3;
      return { diagram, camera: validCamera ? camera : null };
    }
  } catch {
    // The editor can run without browser storage.
  }
  return { diagram: example("flow"), camera: null };
}

const saved = load();
let state = saved.diagram;
let selection = null;
let mode = "select";
let source = null;
let spaceHeld = false;
let gesture = null;
let view = saved.camera || defaultView();
let undo = [];
let redo = [];
let tikz = "";

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const findNode = (id) => state.nodes.find((item) => item.id === id);
const selectedItem = () => selection && selection.type !== "group"
  ? state[selection.type === "node" ? "nodes" : "links"].find((item) => item.id === selection.id) : null;
const activeConnector = () => mode === "select" && selection?.type === "link" ? selectedItem() : null;
const announce = (message) => { $("#status").textContent = message; };

function isSelected(type, id) {
  if (!selection) return false;
  if (selection.type === "group") return selection[type === "node" ? "nodes" : "links"].has(id);
  return selection.type === type && selection.id === id;
}

function groupedSelection(nodes, links) {
  if (nodes.size + links.size > 1) return { type: "group", nodes, links };
  if (nodes.size) return { type: "node", id: nodes.values().next().value };
  if (links.size) return { type: "link", id: links.values().next().value };
  return null;
}

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ ...state, camera: view }));
    $("#save-status").textContent = "Saved in this browser";
  } catch {
    $("#save-status").textContent = "Browser storage unavailable";
  }
}

function checkpoint(previous = JSON.stringify(state)) {
  undo.push(previous);
  if (undo.length > 60) undo.shift();
  redo = [];
}

function change(update) {
  checkpoint();
  update();
  render();
  save();
}

function history(back) {
  const stack = back ? undo : redo;
  if (!stack.length) return;
  (back ? redo : undo).push(JSON.stringify(state));
  state = JSON.parse(stack.pop());
  if (selection?.type === "group") {
    const nodes = new Set(state.nodes.filter((item) => isSelected("node", item.id)).map((item) => item.id));
    const links = new Set(state.links.filter((item) => isSelected("link", item.id)).map((item) => item.id));
    selection = groupedSelection(nodes, links);
  } else if (!selectedItem()) {
    selection = null;
  }
  source = null;
  if (state.nodes.length && !state.nodes.some((item) => inView(item))) fit();
  render();
  save();
}

function select(type, id) {
  showSelection(type ? { type, id } : null);
}

function showSelection(next) {
  selection = next;
  renderCanvas();
  renderInspector();
  updateControls();
}

function setMode(next) {
  mode = next;
  source = null;
  renderCanvas();
  updateControls();
  if (next === "connect") announce("Select a start node, then a destination node.");
}

function updateControls() {
  for (const button of $$("[data-mode]")) button.setAttribute("aria-pressed", String(button.dataset.mode === mode));
  svg.dataset.mode = spaceHeld ? "pan" : mode;
  $("#undo").disabled = !undo.length;
  $("#redo").disabled = !redo.length;
  $("#remove").disabled = !selection;
  $("#standalone").checked = state.standalone;
  $("#snap").checked = state.snap;
  const edge = activeConnector();
  const pathControl = $("#connector-path");
  const pathKind = !edge ? "new" : edge.from === edge.to ? "loop" : "edge";
  if (pathControl.dataset.kind !== pathKind) {
    const choices = pathKind === "new" ? [["auto", "Automatic"], ...connectorPaths]
      : pathKind === "loop" ? loopPaths : connectorPaths;
    pathControl.replaceChildren(...choices.map(([value, name]) => new Option(name, value)));
    pathControl.dataset.kind = pathKind;
  }
  pathControl.value = edge?.route || state.connectorPath || "auto";
  $("#canvas-hint").textContent = mode === "connect"
    ? (source === null ? "Choose the start node." : "Choose the destination node. Esc cancels.")
    : mode === "pan" ? "Drag the canvas to pan."
    : selection?.type === "node" ? "Drag the handles to resize the selected shape."
      : edge ? "Connector selected. Use Connector path to change it."
        : selection?.type === "group" ? (selection.nodes.size
          ? "Drag a selected node to move the group. Delete removes the selection."
          : "Use Delete to remove the selected connectors.")
          : "Drag across empty canvas space to select multiple elements.";
}

function updateView() {
  const width = canvasWidth / view.zoom;
  const height = canvasHeight / view.zoom;
  svg.setAttribute("viewBox", [view.x - width / 2, view.y - height / 2, width, height].join(" "));
  const scale = Math.min(svg.clientWidth / width, svg.clientHeight / height);
  if (scale > 0) {
    const worldWidth = svg.clientWidth / scale;
    const worldHeight = svg.clientHeight / scale;
    gridSurface.setAttribute("x", view.x - worldWidth / 2);
    gridSurface.setAttribute("y", view.y - worldHeight / 2);
    gridSurface.setAttribute("width", worldWidth);
    gridSurface.setAttribute("height", worldHeight);
  }
  $("#zoom-level").textContent = Math.round(view.zoom * 100) + "%";
  $("#zoom-out").disabled = view.zoom <= 0.35;
  $("#zoom-in").disabled = view.zoom >= 3;
  renderHandles();
}

function viewport() {
  const scale = Math.min(svg.clientWidth / canvasWidth, svg.clientHeight / canvasHeight) * view.zoom;
  return scale > 0
    ? { halfWidth: svg.clientWidth / scale / 2, halfHeight: svg.clientHeight / scale / 2 }
    : { halfWidth: canvasWidth / 2 / view.zoom, halfHeight: canvasHeight / 2 / view.zoom };
}

function inView({ x, y }, width = 0, height = 0, margin = 0, { halfWidth, halfHeight } = viewport()) {
  return Math.abs(x - view.x) + width / 2 + margin <= halfWidth
    && Math.abs(y - view.y) + height / 2 + margin <= halfHeight;
}

function fit() {
  if (!state.nodes.length) {
    view = defaultView();
  } else {
    const points = state.nodes.flatMap((item) => {
      const { width, height } = geometry(item);
      return [{ x: item.x - width / 2, y: item.y - height / 2 }, { x: item.x + width / 2, y: item.y + height / 2 }];
    });
    for (const edge of state.links) points.push(...edgeGeometry(edge, findNode(edge.from), findNode(edge.to)).points);
    const left = Math.min(...points.map(({ x }) => x));
    const top = Math.min(...points.map(({ y }) => y));
    const right = Math.max(...points.map(({ x }) => x));
    const bottom = Math.max(...points.map(({ y }) => y));
    const baseScale = Math.min(svg.clientWidth / canvasWidth, svg.clientHeight / canvasHeight);
    const fitScale = Math.min(svg.clientWidth / (right - left + 92), svg.clientHeight / (bottom - top + 72));
    view = {
      x: (left + right) / 2, y: (top + bottom) / 2,
      zoom: clamp(baseScale ? fitScale / baseScale : 1, .35, 1.9),
    };
  }
  updateView();
}

function zoom(multiplier) {
  view.zoom = clamp(view.zoom * multiplier, .35, 3);
  updateView();
  save();
}

function canvasPoint(clientX, clientY) {
  return new DOMPoint(clientX, clientY).matrixTransform(svg.getScreenCTM().inverse());
}

function snap(value, enabled = state.snap) {
  return enabled ? Math.round(value / gridSize) * gridSize : Math.round(value);
}

function wrap(text, limit) {
  return text.split("\n").flatMap((line) => {
    const rows = [];
    let remaining = line.trim();
    while (remaining.length > limit) {
      const breakAt = remaining.lastIndexOf(" ", limit);
      const split = breakAt > 0 ? breakAt : limit;
      rows.push(remaining.slice(0, split));
      remaining = remaining.slice(split).trimStart();
    }
    return [...rows, remaining];
  });
}

function geometry(item) {
  if (item.shape === "initial") return { width: item.width, height: item.width, lines: [] };
  const padding = item.shape === "decision" ? 65 : item.shape === "data" ? 42 : 22;
  const lines = wrap(item.label, Math.max(5, Math.floor((item.width - padding) / 7.4)));
  const contentHeight = lines.length * 17 + (item.shape === "decision" ? 46 : 20);
  if (isCircular(item.shape)) {
    const diameter = Math.max(item.width, contentHeight);
    return { width: diameter, height: diameter, lines };
  }
  const height = Math.max(item.height, contentHeight);
  return { width: item.width, height, lines };
}

const isRound = (shape) => ["terminal", "initial", "state", "final"].includes(shape);
const isCircular = (shape) => ["initial", "state", "final"].includes(shape);

function nodeShape(item, width, height, attributes) {
  if (isRound(item.shape)) return svgNode("ellipse", { rx: width / 2, ry: height / 2, ...attributes });
  if (item.shape === "decision") {
    return svgNode("polygon", { points: [[0, -height / 2], [width / 2, 0], [0, height / 2], [-width / 2, 0]].map((pair) => pair.join(",")).join(" "), ...attributes });
  }
  if (item.shape === "data") {
    const slope = Math.min(20, width / 5);
    return svgNode("polygon", {
      points: [[-width / 2 + slope, -height / 2], [width / 2, -height / 2], [width / 2 - slope, height / 2], [-width / 2, height / 2]]
        .map((pair) => pair.join(",")).join(" "), ...attributes,
    });
  }
  return svgNode("rect", { x: -width / 2, y: -height / 2, width, height, rx: 7, ...attributes });
}

function boundary(item, dx, dy) {
  const { width, height } = geometry(item);
  const x = dx / (width / 2);
  const y = dy / (height / 2);
  let length = Math.max(Math.abs(x), Math.abs(y));
  if (isRound(item.shape)) length = Math.hypot(x, y);
  if (item.shape === "decision") length = Math.abs(x) + Math.abs(y);
  if (item.shape === "data") {
    const slope = Math.min(20, width / 5);
    length = Math.max(Math.abs(dy / (height / 2)), Math.abs(dx + slope / height * dy) / ((width - slope) / 2));
  }
  return { x: item.x + dx / (length || 1), y: item.y + dy / (length || 1) };
}

function routeFor(edge, from, to) {
  if (from.id === to.id) return edge.route === "loop-below" ? "loop-below" : "loop-above";
  if (edge.route === "curve") return "curve";
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) < 1 || Math.abs(dy) < 1) return "straight";
  return edge.route;
}

function edgeGeometry(edge, from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const route = routeFor(edge, from, to);
  if (route.startsWith("loop")) {
    const direction = route === "loop-above" ? -1 : 1;
    const start = boundary(from, -1, direction);
    const end = boundary(to, 1, direction);
    const height = geometry(from).height;
    return {
      points: [start, { x: start.x - 26, y: from.y + direction * (height / 2 + 74) },
        { x: end.x + 26, y: from.y + direction * (height / 2 + 74) }, end], curved: true,
    };
  }
  if (route === "curve") {
    const offset = Math.hypot(dx, dy) * 0.39 || 1;
    const nx = dy * 30 / offset;
    const ny = -dx * 30 / offset;
    const start = boundary(from, dx / 3 + nx, dy / 3 + ny);
    const end = boundary(to, -dx / 3 + nx, -dy / 3 + ny);
    return { points: [
      start, { x: from.x + dx / 3 + nx, y: from.y + dy / 3 + ny },
      { x: to.x - dx / 3 + nx, y: to.y - dy / 3 + ny }, end,
    ], curved: true };
  }
  if (route === "horizontal") {
    const start = boundary(from, dx, 0);
    const end = boundary(to, 0, -dy);
    return { points: [start, { x: end.x, y: start.y }, end] };
  }
  if (route === "vertical") {
    const start = boundary(from, 0, dy);
    const end = boundary(to, -dx, 0);
    return { points: [start, { x: start.x, y: end.y }, end] };
  }
  return { points: [boundary(from, dx, dy), boundary(to, -dx, -dy)] };
}

function edgeLabelPoint(points) {
  const segments = points.slice(1).map((end, i) => ({
    start: points[i], end, length: Math.hypot(end.x - points[i].x, end.y - points[i].y),
  }));
  let remaining = segments.reduce((sum, segment) => sum + segment.length, 0) / 2;
  for (const { start, end, length } of segments) {
    if (remaining <= length) {
      const vertical = Math.abs(end.y - start.y) > Math.abs(end.x - start.x);
      const fraction = length ? remaining / length : 0;
      return {
        x: start.x + (end.x - start.x) * fraction + (vertical ? 10 : 0),
        y: start.y + (end.y - start.y) * fraction + (vertical ? 4 : -8),
        align: vertical ? "start" : "middle",
      };
    }
    remaining -= length;
  }
  return { ...points[0], align: "middle" };
}

function renderCanvas() {
  const focused = document.activeElement;
  const focusedItem = focused?.closest("[data-node], [data-link]");
  const focusedType = focusedItem?.hasAttribute("data-node") ? "node" : "link";
  const focusedId = focusedItem?.getAttribute("data-" + focusedType);
  const links = document.createDocumentFragment();
  for (const edge of state.links) {
    const from = findNode(edge.from);
    const to = findNode(edge.to);
    if (!from || !to) continue;
    const { points, curved } = edgeGeometry(edge, from, to);
    const path = curved
      ? "M " + points[0].x + " " + points[0].y + " C " + points.slice(1).map(({ x, y }) => x + " " + y).join(" ")
      : points.map(({ x, y }, i) => (i ? "L" : "M") + x + " " + y).join(" ");
    const active = isSelected("link", edge.id);
    const group = svgNode("g", {
      class: "link" + (active ? " selected" : ""), "data-link": edge.id, tabindex: 0, role: "button",
      "aria-label": edge.label || "Connection from " + from.label + " to " + to.label, "aria-pressed": String(active),
    });
    const target = active ? "url(#arrow-selected)" : "url(#arrow-tip)";
    const line = svgNode("path", { d: path, class: "edge-line" });
    if (edge.arrow === "both") line.setAttribute("marker-start", target);
    if (edge.arrow !== "none") line.setAttribute("marker-end", target);
    if (edge.line === "dashed") line.setAttribute("stroke-dasharray", "7 5");
    if (edge.line === "dotted") line.setAttribute("stroke-dasharray", "2 4");
    if (active) group.append(svgNode("path", { d: path, class: "edge-selection", "aria-hidden": "true" }));
    group.append(line, svgNode("path", { d: path, class: "edge-hit" }));
    if (edge.label) {
      const point = curved
        ? { x: (points[0].x + 3 * points[1].x + 3 * points[2].x + points[3].x) / 8,
          y: (points[0].y + 3 * points[1].y + 3 * points[2].y + points[3].y) / 8 + (edge.route === "loop-below" ? 13 : -7), align: "middle" }
        : edgeLabelPoint(points);
      const text = svgNode("text", { x: point.x, y: point.y, "text-anchor": point.align, class: "edge-label" });
      text.textContent = edge.label;
      group.append(text);
    }
    links.append(group);
  }
  const nodes = document.createDocumentFragment();
  for (const item of state.nodes) {
    const { width, height, lines } = geometry(item);
    const active = isSelected("node", item.id);
    const color = colors[item.color];
    const group = svgNode("g", {
      transform: "translate(" + item.x + " " + item.y + ")",
      class: "node" + (active ? " selected" : "") + (source === item.id ? " source" : ""),
      "data-node": item.id, tabindex: 0, role: "button", "aria-label": item.label || shapes[item.shape].name,
      "aria-pressed": String(active),
    });
    group.append(nodeShape(item, width, height, {
      class: "node-outline", fill: item.shape === "text" ? "transparent" : item.shape === "initial" ? color.stroke : color.fill,
      stroke: item.shape === "text" ? "transparent" : color.stroke, "stroke-width": 1.55,
    }));
    if (item.shape === "final") group.append(svgNode("ellipse", {
      rx: width / 2 - 4.5, ry: height / 2 - 4.5, fill: "none", stroke: color.stroke, "stroke-width": 1.4,
      "pointer-events": "none",
    }));
    const label = svgNode("text", { class: "node-label", "text-anchor": "middle" });
    if (item.shape === "text") label.style.fill = color.stroke;
    lines.forEach((value, i) => {
      const line = svgNode("tspan", { x: 0, y: 5 + (i - (lines.length - 1) / 2) * 17 });
      line.textContent = value;
      label.append(line);
    });
    group.append(label);
    nodes.append(group);
  }
  $("#links").replaceChildren(links);
  $("#nodes").replaceChildren(nodes);
  $("#empty").hidden = state.nodes.length > 0;
  renderHandles();
  if (focusedId) {
    const restored = svg.querySelector('[data-' + focusedType + '="' + focusedId + '"]');
    (restored || svg).focus({ preventScroll: true });
  }
}

function renderHandles() {
  const handles = $("#resize-handles");
  handles.replaceChildren();
  if (mode !== "select" || selection?.type !== "node") return;
  const item = selectedItem();
  if (!item) return;
  const scale = svg.getScreenCTM()?.a || 1;
  const { width, height } = geometry(item);
  const hit = Math.min(19 / scale, Math.min(width, height) * 0.63);
  const size = Math.min(8 / scale, hit * 0.82);
  const group = svgNode("g", { transform: "translate(" + item.x + " " + item.y + ")" });
  group.append(svgNode("rect", { x: -width / 2, y: -height / 2, width, height, class: "resize-box" }));
  for (const [direction, [horizontal, vertical]] of Object.entries(grips)) {
    if (item.shape === "initial" && horizontal && vertical) continue;
    const grip = svgNode("g", {
      class: "resize-grip", "data-grip": direction,
      transform: "translate(" + horizontal * width / 2 + " " + vertical * height / 2 + ")",
    });
    grip.append(svgNode("rect", { x: -hit / 2, y: -hit / 2, width: hit, height: hit, fill: "transparent" }));
    grip.append(svgNode("rect", { x: -size / 2, y: -size / 2, width: size, height: size, rx: 1.25 / scale, class: "resize-dot" }));
    group.append(grip);
  }
  handles.append(group);
}

function resizeNode(gesture, dx, dy) {
  const { item, original, box, grip: [horizontal, vertical] } = gesture;
  const circular = isCircular(item.shape);
  const minimum = item.shape === "initial" ? 10 : 44;
  const maximum = item.shape === "initial" ? 72 : 320;
  if (circular) {
    const delta = (dx * horizontal + dy * vertical) / (Math.abs(horizontal) + Math.abs(vertical));
    item.width = clamp(snap(box.width + delta), minimum, maximum);
    item.height = item.width;
  } else {
    item.width = horizontal && Math.abs(dx) >= 0.5
      ? clamp(snap(box.width + dx * horizontal), minimum, maximum) : original.width;
    item.height = vertical && Math.abs(dy) >= 0.5
      ? clamp(snap(box.height + dy * vertical), minimum, maximum) : original.height;
  }
  const resized = geometry(item);
  item.x = original.x + horizontal * (resized.width - box.width) / 2;
  item.y = original.y + vertical * (resized.height - box.height) / 2;
}

function openPosition(shape) {
  const { width, height } = geometry(node(0, shape, 0, 0));
  const occupied = state.nodes.map((item) => ({ x: item.x, y: item.y, ...geometry(item) }));
  const bounds = viewport();
  const { halfWidth, halfHeight } = bounds;
  const gap = 18;
  const stepX = Math.ceil((width + gap) / gridSize) * gridSize;
  const stepY = Math.ceil((height + gap) / gridSize) * gridSize;
  const maxColumn = Math.ceil(halfWidth / stepX);
  const maxRow = Math.ceil(halfHeight / stepY);
  const centerX = snap(view.x);
  const centerY = snap(view.y);
  const candidates = [];
  for (let row = -maxRow; row <= maxRow; row++) {
    for (let column = -maxColumn; column <= maxColumn; column++) {
      const point = { x: centerX + column * stepX, y: centerY + row * stepY };
      if (inView(point, width, height, gap, bounds)) candidates.push(point);
    }
  }
  candidates.sort((a, b) => Math.hypot(a.x - centerX, a.y - centerY) - Math.hypot(b.x - centerX, b.y - centerY));
  const free = candidates.find(({ x, y }) => occupied.every((item) =>
    Math.abs(x - item.x) >= (width + item.width) / 2 + gap
      || Math.abs(y - item.y) >= (height + item.height) / 2 + gap));
  if (free) return free;
  const right = occupied.reduce((edge, item) => Math.max(edge, item.x + item.width / 2), centerX);
  return { x: snap(right + width / 2 + gap + gridSize), y: centerY, recenter: true };
}

function addShape(shape, point) {
  if (!Object.hasOwn(shapes, shape)) return;
  const { x, y, recenter } = point || openPosition(shape);
  change(() => {
    const item = node(state.next++, shape, snap(x), snap(y));
    state.nodes.push(item);
    selection = { type: "node", id: item.id };
    if (recenter) {
      view.x = item.x;
      view.y = item.y;
      updateView();
    }
  });
  setMode("select");
  announce(shapes[shape].name + " added.");
}

function addConnection(id) {
  if (source === null) {
    source = id;
    renderCanvas();
    updateControls();
    return;
  }
  if (source === id && findNode(id).shape === "initial") {
    announce("Choose a state for this initial marker.");
    return;
  }
  if (state.links.some((item) => item.from === source && item.to === id)) {
    announce("These nodes already have a connection in this direction.");
    return;
  }
  const reverse = state.links.some((item) => item.from === id && item.to === source);
  const preferred = state.connectorPath || "auto";
  const route = source === id ? "loop-above" : preferred === "auto" ? (reverse ? "curve" : "straight") : preferred;
  change(() => {
    const edge = link(state.next++, source, id, "", route);
    state.links.push(edge);
    selection = { type: "link", id: edge.id };
    source = null;
  });
  setMode("select");
  announce("Connection added.");
}

function removeSelection() {
  if (!selection) return;
  change(() => {
    state.nodes = state.nodes.filter((item) => !isSelected("node", item.id));
    state.links = state.links.filter((item) =>
      !isSelected("link", item.id) && !isSelected("node", item.from) && !isSelected("node", item.to));
    selection = null;
    source = null;
  });
  announce("Selection deleted.");
}

function field(label, control) {
  const wrapper = document.createElement("label");
  wrapper.className = "field";
  wrapper.append(label, control);
  return wrapper;
}

function stashInput(control, item, name) {
  let recorded = false;
  control.addEventListener("focus", () => { recorded = false; });
  control.addEventListener("input", () => {
    if (item[name] === control.value) return;
    if (!recorded) {
      checkpoint();
      recorded = true;
    }
    item[name] = control.value;
    renderCanvas();
    renderOutput();
    updateControls();
    save();
  });
}

function labelInput(item, isNode) {
  const control = document.createElement(isNode ? "textarea" : "input");
  control.id = "item-label";
  control.value = item.label;
  control.maxLength = isNode ? 180 : 65;
  if (isNode) control.rows = 2;
  else control.placeholder = "e.g. accepted";
  stashInput(control, item, "label");
  return field(isNode ? "Label" : "Label / condition", control);
}

function selectField(item, name, label, options) {
  const control = document.createElement("select");
  control.id = "property-" + name;
  for (const [value, title] of options) {
    control.add(new Option(title, value));
  }
  control.value = String(item[name]);
  control.addEventListener("change", () => {
    change(() => {
      item[name] = control.value;
      if (name === "shape") {
        const { width, height } = shapes[item.shape];
        Object.assign(item, { width, height });
        if (item.shape === "initial") item.label = "";
      }
    });
    document.getElementById(control.id)?.focus({ preventScroll: true });
  });
  return field(label, control);
}

function numberField(item, name, label) {
  const control = document.createElement("input");
  control.id = "property-" + name;
  control.type = "number";
  control.min = item.shape === "initial" ? 10 : 44;
  control.max = item.shape === "initial" ? 72 : 320;
  control.step = 1;
  control.value = item[name];
  control.addEventListener("change", () => {
    const value = Number.isFinite(control.valueAsNumber)
      ? clamp(control.valueAsNumber, Number(control.min), Number(control.max)) : item[name];
    if (value !== item[name]) {
      change(() => { item[name] = value; });
      document.getElementById(control.id)?.focus({ preventScroll: true });
    } else {
      control.value = value;
    }
  });
  return field(label, control);
}

function colorChoices(item) {
  const wrapper = document.createElement("div");
  wrapper.className = "field";
  const choices = document.createElement("fieldset");
  choices.setAttribute("aria-label", "Node color");
  for (const [value, color] of Object.entries(colors)) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "swatch";
    button.dataset.color = value;
    button.title = color.name;
    button.setAttribute("aria-label", color.name);
    button.setAttribute("aria-pressed", String(value === item.color));
    button.style.setProperty("--swatch-fill", color.fill);
    button.style.setProperty("--swatch-border", color.stroke);
    button.addEventListener("click", () => {
      if (item.color !== value) {
        change(() => { item.color = value; });
        $('[data-color="' + value + '"]').focus({ preventScroll: true });
      }
    });
    choices.append(button);
  }
  wrapper.append("Color", choices);
  return wrapper;
}

function renderInspector() {
  const panel = $("#properties");
  const kind = $("#selection-kind");
  const item = selectedItem();
  panel.replaceChildren();
  panel.classList.toggle("empty-properties", !item);
  if (selection?.type === "group") {
    const { nodes, links } = selection;
    const counts = [];
    if (nodes.size) counts.push(nodes.size + (nodes.size === 1 ? " node" : " nodes"));
    if (links.size) counts.push(links.size + (links.size === 1 ? " connector" : " connectors"));
    kind.textContent = nodes.size + links.size + " selected";
    panel.textContent = counts.join(" and ") + " selected.";
    return;
  }
  if (!item) {
    kind.textContent = "";
    panel.textContent = "Select a node or connector to edit it.";
    return;
  }
  if (selection.type === "node") {
    kind.textContent = shapes[item.shape].name;
    if (item.shape !== "initial") panel.append(labelInput(item, true));
    panel.append(selectField(item, "shape", "Shape", Object.entries(shapes).map(([value, shape]) => [value, shape.name])));
    panel.append(colorChoices(item));
    const pair = document.createElement("div");
    pair.className = "property-pair";
    if (isCircular(item.shape)) pair.append(numberField(item, "width", "Diameter"));
    else pair.append(numberField(item, "width", "Width"), numberField(item, "height", "Height"));
    panel.append(pair);
    return;
  }
  kind.textContent = item.from === item.to ? "Self-loop" : "Connector";
  const endpoint = document.createElement("p");
  endpoint.className = "endpoint";
  const name = (id) => {
    const item = findNode(id);
    return item.label || shapes[item.shape].name;
  };
  endpoint.textContent = name(item.from) + " → " + name(item.to);
  const routes = item.from === item.to ? loopPaths : connectorPaths;
  const pair = document.createElement("div");
  pair.className = "property-pair";
  pair.append(selectField(item, "arrow", "Arrowheads", [["end", "End"], ["both", "Both ends"], ["none", "None"]]));
  pair.append(selectField(item, "line", "Line style", [["solid", "Solid"], ["dashed", "Dashed"], ["dotted", "Dotted"]]));
  panel.append(endpoint, labelInput(item, false), selectField(item, "route", "Path", routes), pair);
}

const latexEscapes = {
  "\\": "\\textbackslash{}", "{": "\\{", "}": "\\}", "#": "\\#", "$": "\\$",
  "%": "\\%", "&": "\\&", "_": "\\_", "^": "\\textasciicircum{}", "~": "\\textasciitilde{}",
  "<": "\\textless{}", ">": "\\textgreater{}", "|": "\\textbar{}",
  "≤": "\\ensuremath{\\leq}", "≥": "\\ensuremath{\\geq}", "≠": "\\ensuremath{\\ne}",
  "→": "\\ensuremath{\\to}", "∧": "\\ensuremath{\\land}", "∨": "\\ensuremath{\\lor}", "¬": "\\ensuremath{\\neg}",
};

function latexText(text) {
  return text.replace(/[\\{}#$%&_^~<>|≤≥≠→∧∨¬]/g, (char) => latexEscapes[char]);
}

const scaled = (value) => Number((value / 64).toFixed(3));
const coordinate = ({ x, y }) => "(" + scaled(x) + "," + scaled(canvasHeight - y) + ")";
const named = (id, anchor) => "(n" + id + (anchor === undefined ? "" : "." + anchor) + ")";

function angle(point, center) {
  return Math.round((Math.atan2(center.y - point.y, point.x - center.x) * 180 / Math.PI + 360) % 360);
}

function exportNode(item) {
  const { width, height, lines } = geometry(item);
  const palette = "diagram" + item.color;
  const styles = [shapes[item.shape].tikz, "minimum width=" + scaled(width) + "cm", "minimum height=" + scaled(height) + "cm"];
  if (item.shape === "text") styles.push("text=" + palette + "Stroke");
  else {
    styles.push("draw=" + palette + "Stroke");
    styles.push("fill=" + palette + (item.shape === "initial" ? "Stroke" : "Fill"));
  }
  const label = lines.map(latexText).join(" \\\\ ");
  return "  \\node[" + styles.join(", ") + "] (n" + item.id + ") at " + coordinate(item) + " {" + label + "};";
}

function exportEdge(edge) {
  const from = findNode(edge.from);
  const to = findNode(edge.to);
  const route = routeFor(edge, from, to);
  const styles = ["diagramEdge", edge.line];
  if (edge.arrow === "end") styles.push("-{Stealth}");
  if (edge.arrow === "both") styles.push("{Stealth}-{Stealth}");
  let start = named(from.id);
  let end = named(to.id);
  let path = "--";
  let labelAlign = Math.abs(to.x - from.x) < Math.abs(to.y - from.y) ? "right" : "above";
  if (route === "curve" || route.startsWith("loop")) {
    const { points } = edgeGeometry(edge, from, to);
    start = named(from.id, angle(points[0], from));
    end = named(to.id, angle(points[3], to));
    path = ".. controls " + coordinate(points[1]) + " and " + coordinate(points[2]) + " ..";
    if (route === "loop-below") labelAlign = "below";
  } else if (route === "vertical") {
    start = named(from.id, to.y > from.y ? "south" : "north");
    end = named(to.id, to.x > from.x ? "west" : "east");
    path = "|-";
  } else if (route === "horizontal") {
    start = named(from.id, to.x > from.x ? "east" : "west");
    end = named(to.id, to.y > from.y ? "north" : "south");
    path = "-|";
  }
  const label = edge.label.trim() ? " node[midway, " + labelAlign + ", diagramLabel] {" + latexText(edge.label) + "}" : "";
  return "  \\draw[" + styles.join(", ") + "] " + start + " " + path + label + " " + end + ";";
}

function exportTikz() {
  const commands = [];
  if (state.standalone) {
    commands.push("\\documentclass[tikz,border=8pt]{standalone}", "\\usetikzlibrary{arrows.meta,shapes.geometric}", "", "\\begin{document}");
  } else {
    commands.push("% Preamble: \\usepackage{tikz}", "% Preamble: \\usetikzlibrary{arrows.meta,shapes.geometric}", "");
  }
  const palette = new Set(state.nodes.map((item) => item.color));
  for (const color of palette) {
    commands.push("\\definecolor{diagram" + color + "Stroke}{HTML}{" + colors[color].stroke.slice(1) + "}");
    commands.push("\\definecolor{diagram" + color + "Fill}{HTML}{" + colors[color].fill.slice(1) + "}");
  }
  commands.push("\\definecolor{diagramLine}{HTML}{62748A}");
  commands.push("\\begin{tikzpicture}[", "  every node/.style={align=center, font=\\sffamily\\small, line width=0.65pt},",
    "  diagramEdge/.style={draw=diagramLine, line width=0.75pt},",
    "  diagramLabel/.style={font=\\sffamily\\scriptsize, fill=white, inner sep=1.5pt}", "]");
  if (state.nodes.length) commands.push(...state.nodes.map(exportNode));
  if (state.links.length) commands.push("", ...state.links.map(exportEdge));
  commands.push("\\end{tikzpicture}");
  if (state.standalone) commands.push("\\end{document}");
  return commands.join("\n") + "\n";
}

function renderOutput() {
  tikz = exportTikz();
  const fragment = document.createDocumentFragment();
  let end = 0;
  for (const token of tikz.matchAll(/\\(?:[a-zA-Z]+|[^\n])|%[^\n]*|[{}[\]]/g)) {
    fragment.append(tikz.slice(end, token.index));
    const span = document.createElement("span");
    span.textContent = token[0];
    span.className = token[0][0] === "%" ? "token-comment" : token[0][0] === "\\" ? "token-command" : "token-delim";
    fragment.append(span);
    end = token.index + token[0].length;
  }
  fragment.append(tikz.slice(end));
  $("#code").replaceChildren(fragment);
}

function render() {
  renderCanvas();
  renderInspector();
  renderOutput();
  updateControls();
}

for (const button of $$("[data-mode]")) {
  button.addEventListener("click", () => setMode(button.dataset.mode));
}

$("#connector-path").addEventListener("change", (event) => {
  const edge = activeConnector();
  const path = event.target.value;
  change(() => {
    if (edge) edge.route = path;
    else state.connectorPath = path;
  });
});

for (const button of $$("[data-shape]")) {
  button.addEventListener("click", () => addShape(button.dataset.shape));
  button.addEventListener("dragstart", (event) => {
    event.dataTransfer.setData("application/x-diagram-shape", button.dataset.shape);
    event.dataTransfer.effectAllowed = "copy";
    $(".canvas-wrap").classList.add("drop-ready");
  });
  button.addEventListener("dragend", () => $(".canvas-wrap").classList.remove("drop-ready"));
}
svg.addEventListener("dragover", (event) => {
  if (event.dataTransfer.types.includes("application/x-diagram-shape")) {
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  }
});
svg.addEventListener("drop", (event) => {
  const shape = event.dataTransfer.getData("application/x-diagram-shape");
  if (!Object.hasOwn(shapes, shape)) return;
  event.preventDefault();
  addShape(shape, canvasPoint(event.clientX, event.clientY));
});

function startMove(event, anchor) {
  const positions = state.nodes.filter((item) => isSelected("node", item.id))
    .map((item) => ({ item, original: { x: item.x, y: item.y } }));
  gesture = {
    id: event.pointerId, positions, origin: { x: anchor.x, y: anchor.y },
    start: canvasPoint(event.clientX, event.clientY), moved: false,
    previous: JSON.stringify(state),
  };
  svg.setPointerCapture(event.pointerId);
}

function boxBounds(start, end) {
  const { halfWidth, halfHeight } = viewport();
  const x = clamp(end.x, view.x - halfWidth, view.x + halfWidth);
  const y = clamp(end.y, view.y - halfHeight, view.y + halfHeight);
  return { x: Math.min(start.x, x), y: Math.min(start.y, y), width: Math.abs(x - start.x), height: Math.abs(y - start.y) };
}

function selectInside(box) {
  const contains = (element) => element.x >= box.x && element.y >= box.y
    && element.x + element.width <= box.x + box.width && element.y + element.height <= box.y + box.height;
  const nodes = new Set();
  const links = new Set();
  for (const item of state.nodes) {
    const { width, height } = geometry(item);
    if (contains({ x: item.x - width / 2, y: item.y - height / 2, width, height })) nodes.add(item.id);
  }
  for (const line of $$("#links .edge-line")) {
    if (contains(line.getBBox())) links.add(Number(line.parentElement.dataset.link));
  }
  showSelection(groupedSelection(nodes, links));
  const count = nodes.size + links.size;
  announce(count ? count + (count === 1 ? " element selected." : " elements selected.") : "No elements in the selection box.");
}

svg.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 || !event.isPrimary || gesture) return;
  svg.focus({ preventScroll: true });
  if (mode === "pan" || spaceHeld) {
    const matrix = svg.getScreenCTM();
    gesture = { id: event.pointerId, pan: true, x: event.clientX, y: event.clientY, view: { ...view }, scale: matrix.a };
    svg.setPointerCapture(event.pointerId);
    svg.classList.add("dragging");
    return;
  }
  const grip = event.target.closest("[data-grip]");
  if (grip && mode === "select" && selection?.type === "node") {
    const item = selectedItem();
    gesture = {
      id: event.pointerId, item, grip: grips[grip.dataset.grip], box: geometry(item),
      original: { x: item.x, y: item.y, width: item.width, height: item.height },
      start: canvasPoint(event.clientX, event.clientY), moved: false,
      previous: JSON.stringify(state),
    };
    svg.setPointerCapture(event.pointerId);
    return;
  }
  const nodeGroup = event.target.closest("[data-node]");
  if (nodeGroup && mode === "connect") {
    addConnection(Number(nodeGroup.dataset.node));
    return;
  }
  if (mode === "connect") return;
  if (nodeGroup) {
    const item = findNode(Number(nodeGroup.dataset.node));
    if (!isSelected("node", item.id)) select("node", item.id);
    startMove(event, item);
    return;
  }
  const edgeGroup = event.target.closest("[data-link]");
  if (edgeGroup) {
    const id = Number(edgeGroup.dataset.link);
    if (selection?.type === "group" && isSelected("link", id)) {
      const anchor = state.nodes.find((item) => isSelected("node", item.id));
      if (anchor) startMove(event, anchor);
    } else {
      select("link", id);
    }
    return;
  }
  gesture = { id: event.pointerId, marquee: true, start: canvasPoint(event.clientX, event.clientY), moved: false };
  svg.setPointerCapture(event.pointerId);
});

svg.addEventListener("pointermove", (event) => {
  if (gesture?.id !== event.pointerId) return;
  if (gesture.pan) {
    view.x = gesture.view.x - (event.clientX - gesture.x) / gesture.scale;
    view.y = gesture.view.y - (event.clientY - gesture.y) / gesture.scale;
    updateView();
    return;
  }
  const point = canvasPoint(event.clientX, event.clientY);
  const dx = point.x - gesture.start.x;
  const dy = point.y - gesture.start.y;
  if (!gesture.moved && Math.hypot(dx, dy) * svg.getScreenCTM().a < 3) return;
  gesture.moved = true;
  if (gesture.marquee) {
    const box = boxBounds(gesture.start, point);
    const marquee = $("#marquee");
    for (const [name, value] of Object.entries(box)) marquee.setAttribute(name, value);
    marquee.setAttribute("visibility", "visible");
    svg.classList.add("box-selecting");
    return;
  }
  if (gesture.grip) {
    resizeNode(gesture, dx, dy);
  } else {
    const offsetX = snap(gesture.origin.x + dx) - gesture.origin.x;
    const offsetY = snap(gesture.origin.y + dy) - gesture.origin.y;
    for (const { item, original } of gesture.positions) {
      item.x = original.x + offsetX;
      item.y = original.y + offsetY;
    }
    svg.classList.add("dragging");
  }
  renderCanvas();
  renderOutput();
});

function endGesture(event) {
  if (gesture?.id !== event.pointerId) return;
  const ended = gesture;
  gesture = null;
  const canceled = event.type !== "pointerup";
  svg.classList.remove("dragging", "box-selecting");
  if (ended.marquee) {
    $("#marquee").setAttribute("visibility", "hidden");
    if (!canceled) {
      if (ended.moved) selectInside(boxBounds(ended.start, canvasPoint(event.clientX, event.clientY)));
      else select(null);
    }
    return;
  }
  if (ended.pan) {
    if (canceled) {
      view = ended.view;
      updateView();
    } else {
      save();
    }
    return;
  }
  if (!ended.moved) return;
  const positions = ended.grip ? [{ item: ended.item, original: ended.original }] : ended.positions;
  if (canceled) {
    for (const { item, original } of positions) Object.assign(item, original);
  } else if (positions.some(({ item, original }) => Object.keys(original).some((key) => item[key] !== original[key]))) {
    checkpoint(ended.previous);
    save();
  }
  render();
}

svg.addEventListener("pointerup", endGesture);
svg.addEventListener("pointercancel", endGesture);
svg.addEventListener("lostpointercapture", endGesture);

svg.addEventListener("wheel", (event) => {
  if (!event.ctrlKey && !event.metaKey) return;
  event.preventDefault();
  if (!gesture) zoom(event.deltaY < 0 ? 1.12 : 1 / 1.12);
}, { passive: false });

function loadDiagram(next) {
  change(() => {
    state = { ...next, standalone: state.standalone, snap: state.snap, connectorPath: state.connectorPath || "auto" };
    selection = null;
    mode = "select";
    source = null;
    view = defaultView();
    if (matchMedia("(max-width: 570px)").matches) fit();
    else updateView();
  });
}

$("#new").addEventListener("click", () => {
  loadDiagram(blank());
  announce("New diagram created. Use Undo to restore the previous diagram.");
});
for (const button of $$("[data-example]")) {
  button.addEventListener("click", () => {
    loadDiagram(example(button.dataset.example));
    $("#examples").open = false;
    $("#examples summary").focus();
    announce(button.textContent + " example loaded.");
  });
}
document.addEventListener("click", (event) => {
  if (!event.target.closest("#examples")) $("#examples").open = false;
});

$("#undo").addEventListener("click", () => history(true));
$("#redo").addEventListener("click", () => history(false));
$("#remove").addEventListener("click", removeSelection);
$("#fit").addEventListener("click", () => { fit(); save(); });
$("#zoom-out").addEventListener("click", () => zoom(1 / 1.2));
$("#zoom-in").addEventListener("click", () => zoom(1.2));
$("#help").addEventListener("click", () => $("#help-dialog").showModal());
$("#snap").addEventListener("change", (event) => change(() => { state.snap = event.target.checked; }));
$("#standalone").addEventListener("change", (event) => change(() => { state.standalone = event.target.checked; }));

document.addEventListener("keydown", (event) => {
  if (event.target.closest("dialog, input, textarea, select, [contenteditable]") || $("#help-dialog").open) return;
  const key = event.key.toLowerCase();
  if (gesture) {
    if (key === "escape") {
      event.preventDefault();
      const { id } = gesture;
      endGesture({ pointerId: id, type: "pointercancel" });
      if (svg.hasPointerCapture(id)) svg.releasePointerCapture(id);
    }
    return;
  }
  if (event.metaKey || event.ctrlKey) {
    if (key === "z" || key === "y") {
      event.preventDefault();
      history(key === "z" && !event.shiftKey);
    }
    return;
  }
  if (event.altKey) return;
  const nodeGroup = event.target.closest("[data-node]");
  const edgeGroup = event.target.closest("[data-link]");
  const focusedItem = nodeGroup || edgeGroup;
  if (key === "enter" && (focusedItem || event.target === svg)) {
    event.preventDefault();
    if (nodeGroup && mode === "connect") {
      addConnection(Number(nodeGroup.dataset.node));
      return;
    }
    if (nodeGroup) select("node", Number(nodeGroup.dataset.node));
    if (edgeGroup) select("link", Number(edgeGroup.dataset.link));
    ($("#item-label") || $("#property-shape"))?.focus();
  } else if (key === " " && (event.target === svg || focusedItem)) {
    event.preventDefault();
    spaceHeld = true;
    updateControls();
  } else if (key === "escape") {
    if (source !== null) setMode("connect");
    else if (mode !== "select") setMode("select");
    else select(null);
  } else if (key === "v") {
    setMode("select");
  } else if (key === "c") {
    setMode("connect");
  } else if (key === "h") {
    setMode("pan");
  } else if ((key === "delete" || key === "backspace") && (focusedItem || selection)) {
    event.preventDefault();
    if (nodeGroup && !isSelected("node", Number(nodeGroup.dataset.node))) selection = { type: "node", id: Number(nodeGroup.dataset.node) };
    if (edgeGroup && !isSelected("link", Number(edgeGroup.dataset.link))) selection = { type: "link", id: Number(edgeGroup.dataset.link) };
    removeSelection();
  } else if (key.startsWith("arrow") && mode === "select" && (nodeGroup || (selection && event.target === svg))) {
    const direction = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[key];
    if (!direction) return;
    const id = nodeGroup && Number(nodeGroup.dataset.node);
    if (id && !isSelected("node", id)) selection = { type: "node", id };
    const nodes = state.nodes.filter((item) => isSelected("node", item.id));
    if (!nodes.length) return;
    event.preventDefault();
    const amount = event.shiftKey ? 24 : state.snap ? gridSize : 2;
    change(() => {
      for (const item of nodes) {
        item.x += direction[0] * amount;
        item.y += direction[1] * amount;
      }
    });
  }
});
function releaseSpace() {
  if (!spaceHeld) return;
  spaceHeld = false;
  updateControls();
}
document.addEventListener("keyup", (event) => { if (event.key === " ") releaseSpace(); });
window.addEventListener("blur", releaseSpace);
new ResizeObserver(updateView).observe(svg);

let copyTimer;
$("#copy").addEventListener("click", async () => {
  let copied = false;
  try {
    await navigator.clipboard.writeText(tikz);
    copied = true;
  } catch {
    const field = document.createElement("textarea");
    field.value = tikz;
    field.className = "sr-only";
    document.body.append(field);
    field.select();
    try { copied = document.execCommand("copy"); } catch { /* The output remains selectable. */ }
    field.remove();
    $("#copy").focus();
  }
  if (!copied) {
    const range = document.createRange();
    range.selectNodeContents($("#code"));
    window.getSelection().removeAllRanges();
    window.getSelection().addRange(range);
  }
  $("#copy-text").textContent = copied ? "Copied" : "Code selected";
  announce(copied ? "TikZ copied." : "Code selected. Use your keyboard shortcut to copy it.");
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => { $("#copy-text").textContent = "Copy TikZ"; }, 1600);
});

$("#download").addEventListener("click", () => {
  const url = URL.createObjectURL(new Blob([tikz], { type: "application/x-tex;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "diagram.tex";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  announce("Downloaded diagram.tex.");
});

if (!saved.camera && (matchMedia("(max-width: 570px)").matches || (state.nodes.length && !state.nodes.some((item) => inView(item))))) fit();
else updateView();
render();
save();
