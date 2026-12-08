"use strict";

(() => {
  const params = new URLSearchParams(location.search);
  if (window.parent !== window && params.get("utility-embed") === "directory") {
    document.documentElement.classList.add("micro-embedded");
    // Some browsers give file URLs opaque origins. This message only signals readiness.
    window.parent.postMessage({ type: "micro-utility-ready" }, location.protocol === "file:" ? "*" : location.origin);
    return;
  }

  const container = document.querySelector("[data-browser-bookmark]");
  if (!container) return;
  const help = document.createElement("details");
  help.className = "micro-bookmark-help";
  const toggle = document.createElement("summary");
  const icon = document.createElement("span");
  icon.className = "utility-toolbar-icon bookmark-icon";
  icon.setAttribute("aria-hidden", "true");
  toggle.append(icon, "Browser bookmark");
  const instructions = document.createElement("div");
  instructions.className = "micro-bookmark-instructions";
  for (const line of [
    "On Mac, press ⌘D. On Windows or Linux, press Ctrl+D.",
    "On a phone or tablet, use your browser’s Share or menu button and choose Add Bookmark."
  ]) {
    const paragraph = document.createElement("p");
    paragraph.textContent = line;
    instructions.append(paragraph);
  }
  help.append(toggle, instructions);
  container.append(help);
  document.addEventListener("pointerdown", (event) => {
    if (help.open && !help.contains(event.target)) help.open = false;
  });
  document.addEventListener("keydown", (event) => {
    if (help.open && event.key === "Escape") {
      help.open = false;
      if (help.contains(document.activeElement)) {
        event.preventDefault();
        toggle.focus();
      }
    }
  });
  window.addEventListener("hashchange", () => { help.open = false; });
})();
