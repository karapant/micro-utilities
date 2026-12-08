"use strict";

(() => {
  const shortcuts = document.querySelector(".category-shortcuts");
  const content = document.getElementById("directory-content");
  const workspace = document.getElementById("utility-workspace");
  const currentTitle = document.getElementById("current-utility");
  const frameSlot = document.getElementById("utility-frame-slot");
  const loading = document.getElementById("utility-loading");
  const standalone = document.getElementById("open-standalone");
  const tools = new Map();
  for (const card of document.querySelectorAll("[data-directory-entry]")) {
    const id = card.dataset.directoryEntry;
    const link = card.querySelector("h3 a");
    link.dataset.openUtility = id;
    tools.set(id, { id, link, name: link.textContent.trim() });
  }
  let openMenu;
  let pinned = false;
  let visibleTool;
  let frame;
  let loadTimer;
  let animation;
  let transition = 0;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

  function closeMenu() {
    if (!openMenu) return;
    openMenu.trigger.setAttribute("aria-expanded", "false");
    openMenu.panel.hidden = true;
    openMenu = undefined;
    pinned = false;
  }

  function showMenu(menu, keepOpen = false) {
    if (openMenu !== menu) closeMenu();
    openMenu = menu;
    pinned = keepOpen;
    menu.trigger.setAttribute("aria-expanded", "true");
    menu.panel.hidden = false;
  }

  for (const jump of Array.from(shortcuts.querySelectorAll("a[href^='#']"))) {
    const category = document.getElementById(jump.hash.slice(1));
    const name = jump.textContent.trim();
    const wrapper = document.createElement("div");
    wrapper.className = "category-menu";
    wrapper.dataset.theme = jump.dataset.theme;
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "category-trigger";
    trigger.setAttribute("aria-expanded", "false");
    trigger.append(...jump.childNodes);

    const panel = document.createElement("div");
    panel.className = "category-popover";
    panel.id = "category-menu-" + category.id;
    panel.hidden = true;
    trigger.setAttribute("aria-controls", panel.id);
    const list = document.createElement("ul");
    for (const card of category.querySelectorAll("[data-directory-entry]")) {
      const item = document.createElement("li");
      const link = card.querySelector("h3 a").cloneNode(true);
      link.prepend(card.querySelector(".card-icon").cloneNode());
      link.querySelector(".directory-icon").classList.remove("card-icon");
      link.addEventListener("click", closeMenu);
      item.append(link);
      list.append(item);
    }
    const overview = jump.cloneNode();
    overview.removeAttribute("data-theme");
    overview.className = "category-overview";
    overview.textContent = "View category";
    overview.setAttribute("aria-label", "View " + name + " category");
    overview.addEventListener("click", () => {
      closeMenu();
      category.focus({ preventScroll: true });
    });
    category.tabIndex = -1;
    panel.append(list, overview);
    wrapper.append(trigger, panel);
    jump.replaceWith(wrapper);

    const menu = { wrapper, trigger, panel };
    wrapper.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "mouse" && !openMenu?.panel.contains(document.activeElement) && openMenu !== menu) {
        showMenu(menu);
      }
    });
    wrapper.addEventListener("pointerleave", (event) => {
      if (event.pointerType === "mouse" && openMenu === menu && !pinned && !panel.contains(document.activeElement)) {
        closeMenu();
      }
    });
    wrapper.addEventListener("focusout", (event) => {
      if (openMenu === menu && !wrapper.contains(event.relatedTarget)) closeMenu();
    });
    trigger.addEventListener("click", () => {
      if (openMenu === menu && pinned) closeMenu();
      else showMenu(menu, true);
    });
    trigger.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();
      showMenu(menu, true);
      const links = panel.querySelectorAll("a");
      links[event.key === "ArrowDown" ? 0 : links.length - 1].focus();
    });
  }

  document.addEventListener("pointerdown", (event) => {
    if (openMenu && !openMenu.wrapper.contains(event.target)) closeMenu();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !openMenu) return;
    const { wrapper, trigger } = openMenu;
    const returnFocus = wrapper.contains(document.activeElement);
    closeMenu();
    if (returnFocus) {
      event.preventDefault();
      trigger.focus();
    }
  });

  function displayFrame(tool) {
    clearTimeout(loadTimer);
    currentTitle.textContent = tool.name;
    standalone.href = tool.link.href;
    frame = document.createElement("iframe");
    frame.title = tool.name;
    frame.allow = "clipboard-read; clipboard-write";
    const source = new URL(tool.link.href);
    source.searchParams.set("utility-embed", "directory");
    frame.src = source.href;
    frameSlot.setAttribute("aria-busy", "true");
    frameSlot.replaceChildren(frame);
    loading.textContent = "Opening " + tool.name + "…";
    loading.hidden = false;
    loadTimer = setTimeout(() => {
      frameSlot.setAttribute("aria-busy", "false");
      loading.textContent = "If the utility doesn’t load here, use Open separately.";
    }, 3500);
  }

  window.addEventListener("message", (event) => {
    const sameOrigin = event.origin === location.origin || (location.protocol === "file:" && event.origin === "null");
    if (!frame || event.source !== frame.contentWindow || !sameOrigin ||
      event.data?.type !== "micro-utility-ready") return;
    clearTimeout(loadTimer);
    frameSlot.setAttribute("aria-busy", "false");
    loading.hidden = true;
  });

  function animate(element, entering) {
    if (motion.matches || typeof element.animate !== "function") return undefined;
    const shown = { opacity: 1, transform: "translateY(0)" };
    const hidden = { opacity: 0, transform: entering ? "translateY(8px)" : "translateY(-8px)" };
    return element.animate(entering ? [hidden, shown] : [shown, hidden], {
      duration: entering ? 200 : 135,
      easing: "ease-out"
    });
  }

  async function route(animateChange = true) {
    const tool = tools.get(location.hash.slice("#tool/".length));
    const destination = location.hash.startsWith("#tool/") ? tool : undefined;
    const request = ++transition;
    animation?.cancel();
    closeMenu();
    if (visibleTool === destination) return;

    animation = animateChange ? animate(visibleTool ? workspace : content, false) : undefined;
    if (animation) await animation.finished.catch(() => {});
    if (request !== transition) return;

    const previous = visibleTool;
    visibleTool = destination;
    document.body.classList.toggle("showing-utility", Boolean(destination));
    content.hidden = Boolean(destination);
    workspace.hidden = !destination;
    document.title = destination ? destination.name + " · Utility Directory" : "Utility Directory";
    if (destination) {
      window.scrollTo(0, 0);
      displayFrame(destination);
      currentTitle.focus({ preventScroll: true });
    } else {
      clearTimeout(loadTimer);
      frameSlot.replaceChildren();
      frame = undefined;
      currentTitle.textContent = "";
      const anchor = document.getElementById(location.hash.slice(1));
      const link = previous?.link;
      if (anchor) anchor.scrollIntoView();
      else if (link && !link.closest("[data-directory-entry]").hidden) link.focus();
    }
    animation = animateChange ? animate(destination ? workspace : content, true) : undefined;
  }

  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest("a[data-open-utility]");
    if (!link || !tools.has(link.dataset.openUtility)) return;
    event.preventDefault();
    location.hash = "tool/" + link.dataset.openUtility;
  });

  window.addEventListener("hashchange", () => route());
  route(false);
})();
