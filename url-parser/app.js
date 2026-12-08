"use strict";

const get = (id) => document.getElementById(id);
const source = get("source");
const base = get("base");
const resolvedField = get("resolved-field");
const resolved = get("resolved");
const params = get("params");
const paramCount = get("param-count");
const add = get("add");
const clear = get("clear");
const copyURL = get("copy-url");
const removeTracking = get("remove-tracking");
const undoCleanup = get("undo-cleanup");
const status = get("status");
const template = get("row-template");
const codecInput = get("codec-input");
const codecOutput = get("codec-output");
const codecMode = get("codec-mode");
const codecStatus = get("codec-status");
const copyCodec = get("copy-codec");
const reuseCodec = get("reuse-codec");
const clickIds = new Set(["fbclid", "gclid", "dclid", "gbraid", "wbraid", "msclkid", "ttclid", "twclid", "igshid", "mc_cid", "mc_eid"]);
let url;
let baseURL;
let previousSource;

function report(target, message, state = "") {
  target.textContent = message;
  target.dataset.state = state;
}

function refreshParts() {
  const values = {
    scheme: url?.protocol.slice(0, -1),
    host: url?.hostname,
    port: url?.port,
    path: url?.pathname,
    fragment: url?.hash.slice(1),
    origin: url?.origin === "null" ? "" : url?.origin
  };
  for (const [id, value] of Object.entries(values)) get(id).value = value ?? "";
  resolved.value = url?.href ?? "";
  resolvedField.hidden = !url || resolved.value === source.value.trim();
  clear.disabled = !source.value && !base.value;
  add.disabled = !url;
  copyURL.disabled = !url;
}

function trackingRow(row) {
  if (row.hasAttribute("data-draft")) return false;
  const key = row.querySelector("[data-key]").value.toLowerCase();
  return key.startsWith("utm_") || clickIds.has(key);
}

function refreshQuery() {
  const rows = [...params.children];
  const count = rows.filter((row) => !row.hasAttribute("data-draft")).length;
  paramCount.textContent = url ? count + (count === 1 ? " parameter" : " parameters") : "Query parameters appear here.";
  removeTracking.disabled = !rows.some(trackingRow);
  undoCleanup.hidden = previousSource === undefined;
}

function clearUndo() {
  previousSource = undefined;
}

function encodeFormValue(value) {
  return new URLSearchParams([["", value]]).toString().slice(1);
}

function updateQuery(message = "Query parameters updated.") {
  const query = Array.from(params.children, (row) => row.dataset.raw || "").filter(Boolean).join("&");
  const input = source.value.trim();
  const hashIndex = input.indexOf("#");
  const head = hashIndex === -1 ? input : input.slice(0, hashIndex);
  const fragment = hashIndex === -1 ? "" : input.slice(hashIndex);
  const path = head.split("?")[0];
  let edited = path + (query ? "?" + query : "") + fragment;
  // A relative fragment or empty path can inherit the base URL's query.
  if (!query && (!edited || new URL(edited, baseURL).search)) edited = path + "?" + fragment;
  url = new URL(edited, baseURL);
  source.value = edited;
  refreshParts();
  refreshQuery();
  report(status, message, "success");
}

function addRow(key, value, raw = "") {
  const row = template.content.firstElementChild.cloneNode(true);
  row.toggleAttribute("data-draft", !raw);
  row.dataset.raw = raw;
  const keyInput = row.querySelector("[data-key]");
  const valueInput = row.querySelector("[data-value]");
  keyInput.value = key;
  valueInput.value = value;
  row.addEventListener("input", () => {
    const original = row.dataset.raw;
    const originalKey = original.split("=")[0];
    const separator = original.indexOf("=");
    const originalValue = separator === -1 ? "" : original.slice(separator + 1);
    const [pair] = new URLSearchParams("?" + original);
    const nextKey = pair && keyInput.value === pair[0] ? originalKey : encodeFormValue(keyInput.value);
    const nextValue = pair && valueInput.value === pair[1] ? originalValue : encodeFormValue(valueInput.value);
    row.dataset.raw = pair && separator === -1 && valueInput.value === "" && nextKey ? nextKey : nextKey + "=" + nextValue;
    row.removeAttribute("data-draft");
    clearUndo();
    updateQuery();
  });
  row.querySelector("[data-remove]").addEventListener("click", () => {
    const neighbor = row.nextElementSibling || row.previousElementSibling;
    const isDraft = row.hasAttribute("data-draft");
    row.remove();
    if (isDraft) {
      refreshQuery();
    } else {
      clearUndo();
      updateQuery();
    }
    (neighbor?.querySelector("[data-key]") || add).focus();
  });
  params.append(row);
  return keyInput;
}

function parseURL(message = "URL parsed.") {
  const input = source.value.trim();
  url = undefined;
  baseURL = undefined;
  source.removeAttribute("aria-invalid");
  base.removeAttribute("aria-invalid");
  params.replaceChildren();
  const baseText = base.value.trim();
  if (baseText) {
    try {
      baseURL = new URL(baseText);
    } catch {
      base.setAttribute("aria-invalid", "true");
      report(status, "Enter an absolute base URL.", "error");
    }
  }
  if (!baseText || baseURL) {
    if (input) {
      try {
        url = new URL(input, baseURL);
        // Keep the original percent-encoding and bare flags in untouched rows.
        for (const raw of url.search.slice(1).split("&")) {
          if (!raw) continue;
          const [[key, value]] = new URLSearchParams("?" + raw);
          addRow(key, value, raw);
        }
        report(status, message, "success");
      } catch {
        source.setAttribute("aria-invalid", "true");
        report(status, "Enter an absolute URL or supply a base for a relative URL.", "error");
      }
    } else {
      report(status, "Enter a URL to inspect.");
    }
  }
  refreshParts();
  refreshQuery();
}

async function copyText(field, target, message) {
  try {
    await navigator.clipboard.writeText(field === source ? field.value.trim() : field.value);
    report(target, message, "success");
  } catch {
    field.select();
    report(target, "Text selected. Use your keyboard to copy it.", "error");
  }
}

function codecRecipe() {
  if (codecMode.value === "component") {
    return {
      encode: encodeURIComponent,
      decode: decodeURIComponent,
      summary: "URL components use %20 for spaces. A literal + stays unchanged when decoding."
    };
  }
  return {
    encode: encodeFormValue,
    decode: (value) => decodeURIComponent(value.replaceAll("+", " ")),
    summary: "Form values use + for spaces and %2B for a literal plus."
  };
}

function setCodecControls(hasOutput) {
  copyCodec.disabled = !hasOutput;
  reuseCodec.disabled = !hasOutput;
}

function convert(action) {
  const recipe = codecRecipe();
  try {
    codecOutput.value = recipe[action](codecInput.value);
    setCodecControls(Boolean(codecOutput.value));
    report(codecStatus, recipe.summary, "success");
  } catch {
    codecOutput.value = "";
    setCodecControls(false);
    report(codecStatus, action === "decode" ? "Enter valid %XX escapes and UTF-8 bytes." :
      "The input contains an invalid Unicode character.", "error");
  }
}

function resetCodec() {
  codecOutput.value = "";
  setCodecControls(false);
  report(codecStatus, codecRecipe().summary);
}

for (const field of [source, base]) {
  field.addEventListener("input", () => {
    clearUndo();
    parseURL();
  });
}
get("example").addEventListener("click", () => {
  source.value = "https://example.com:8443/search?q=Greek%20islands&tag=travel&tag=maps&utm_source=newsletter#results";
  base.value = "";
  get("base-options").open = false;
  clearUndo();
  parseURL();
  source.focus();
});
clear.addEventListener("click", () => {
  source.value = "";
  base.value = "";
  clearUndo();
  parseURL();
  source.focus();
});
add.addEventListener("click", () => {
  addRow("", "").focus();
  refreshQuery();
});
removeTracking.addEventListener("click", () => {
  const removed = Array.from(params.children).filter(trackingRow);
  if (!removed.length) return;
  previousSource = source.value;
  removed.forEach((row) => row.remove());
  updateQuery("Removed " + removed.length + (removed.length === 1 ? " tracking parameter." : " tracking parameters."));
  undoCleanup.focus();
});
undoCleanup.addEventListener("click", () => {
  source.value = previousSource;
  clearUndo();
  parseURL("Restored tracking parameters.");
  removeTracking.focus();
});
copyURL.addEventListener("click", () => copyText(resolvedField.hidden ? source : resolved, status, "Copied URL."));
get("encode").addEventListener("click", () => convert("encode"));
get("decode").addEventListener("click", () => convert("decode"));
codecInput.addEventListener("input", resetCodec);
codecMode.addEventListener("change", resetCodec);
reuseCodec.addEventListener("click", () => {
  codecInput.value = codecOutput.value;
  resetCodec();
  codecInput.focus();
});
copyCodec.addEventListener("click", () => copyText(codecOutput, codecStatus, "Copied result."));
