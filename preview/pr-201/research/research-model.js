/*
 * The research model on /research/ (markup in _includes/research-model.html).
 *
 * Shows one view of the model at a time: the thrust index, one layer, or one
 * thrust. The stack's rows and columns switch views, and so does every layer
 * or thrust link inside the panel. The choice is kept in ?layer= or ?thrust=
 * so a view can be linked. Without this script the page shows every view, one
 * after another, and the same links jump between them.
 *
 * Three events tie the model to the rest of the page. "rm:view" leaves the
 * model each time a view is drawn (detail: kind, id), and "rm:choose", sent to
 * the model, asks it for a view (same detail; an empty kind is the thrust
 * index). "rm:route", sent by the scene above, names the route down the stack
 * that the scene follows (detail: id, name, cells, key), and the stack marks
 * the cells where the lab's work along that route sits. The scene may start
 * before this script does, so it also leaves its route on the model's root as
 * rsRoute.
 */
(function () {
  "use strict";

  var root = document.querySelector("[data-rm]");
  if (!root) return;

  function all(selector) {
    return Array.prototype.slice.call(root.querySelectorAll(selector));
  }

  var rows = all(".rm-row"); // layers on the stack, top to bottom
  var bands = all(".rm-band");
  var cols = all(".rm-col"); // thrusts on the stack, left to right
  var slots = all(".rm-slot");
  var notes = all("[data-rm-layer-note]");
  var thrusts = all("[data-rm-thrust-panel]");
  var cells = all("[data-rm-cell]");
  var panel = root.querySelector("[data-rm-panel]");
  var overview = root.querySelector("[data-rm-overview]");
  var caption = root.querySelector("[data-rm-caption]");
  var jump = root.querySelector("[data-rm-jump]"); // the way down from the stack to the panel
  var jumpText = jump ? jump.querySelector("[data-rm-jump-text]") : null;
  var jumpHome = jumpText ? jumpText.textContent : "";
  var prompt = root.getAttribute("data-rm-prompt") || "";
  if (!panel || !caption || !rows.length || !cols.length) return;

  var layerIds = rows.map(function (row) { return row.getAttribute("data-rm-layer"); });
  var thrustIds = cols.map(function (col) { return col.getAttribute("data-rm-thrust"); });
  var state = { kind: "", id: "" }; // kind is "", "layer" or "thrust"

  function reducedMotion() {
    return !!window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  // ── Drawing a view ────────────────────────────────────────────────────────

  function render() {
    var layer = state.kind === "layer" ? state.id : "";
    var thrust = state.kind === "thrust" ? state.id : "";
    var level = 0;
    var say = prompt;

    root.setAttribute("data-rm-view", state.kind || "overview");

    rows.forEach(function (row) {
      var on = row.getAttribute("data-rm-layer") === layer;
      row.classList.toggle("is-sel", on);
      row.setAttribute("aria-pressed", on ? "true" : "false");
      if (on) {
        level = Number(row.getAttribute("data-rm-level"));
        say = row.getAttribute("data-rm-say") || say;
      }
    });
    // every layer above the chosen one inherits its weakness
    rows.forEach(function (row) {
      row.classList.toggle("is-above", level > 0 && Number(row.getAttribute("data-rm-level")) > level);
    });
    bands.forEach(function (band) {
      var bandLevel = Number(band.getAttribute("data-rm-level"));
      var above = level > 0 && bandLevel > level;
      band.classList.toggle("is-above", above);
      band.style.setProperty("--rm-step", above ? String(bandLevel - level - 1) : "0");
    });

    cols.forEach(function (col) {
      var on = col.getAttribute("data-rm-thrust") === thrust;
      var crosses = !!layer && !!col.querySelector('.rm-slot[data-on][data-rm-slot="' + layer + '"]');
      col.classList.toggle("is-sel", on);
      col.classList.toggle("is-dim", (!!thrust && !on) || (!!layer && !crosses));
      col.setAttribute("aria-pressed", on ? "true" : "false");
      if (on) say = col.getAttribute("data-rm-say") || say;
    });
    slots.forEach(function (slot) {
      slot.classList.toggle("is-hit", !!layer && slot.getAttribute("data-rm-slot") === layer);
    });

    notes.forEach(function (note) {
      note.hidden = note.getAttribute("data-rm-layer-note") !== layer;
    });
    var first = true;
    thrusts.forEach(function (item) {
      var works = (item.getAttribute("data-rm-layers") || "").split(/\s+/);
      var open = !!thrust && item.getAttribute("data-rm-thrust-panel") === thrust;
      var show = thrust ? open : works.indexOf(layer) >= 0;
      var heading = item.querySelector(".rm-title a");
      item.hidden = !show;
      item.classList.toggle("is-first", show && first);
      if (show) first = false;
      // the heading of the thrust on show leads nowhere new: take it out of the tab order
      if (heading) {
        if (open) {
          heading.setAttribute("tabindex", "-1");
          heading.setAttribute("aria-current", "true");
        } else {
          heading.removeAttribute("tabindex");
          heading.removeAttribute("aria-current");
        }
      }
    });
    cells.forEach(function (cell) {
      cell.hidden = !!layer && cell.getAttribute("data-rm-cell") !== layer;
    });

    if (caption.textContent !== say) caption.textContent = say;
    if (jumpText) {
      jumpText.textContent = (state.kind && jump.getAttribute("data-rm-jump-" + state.kind)) || jumpHome;
    }

    // the scene above the stack (research-scene.js) follows the view on show
    root.dispatchEvent(new CustomEvent("rm:view", { bubbles: true, detail: { kind: state.kind, id: state.id } }));
  }

  // ── Keeping the view in the address ───────────────────────────────────────

  function readAddress() {
    var hash = window.location.hash.replace(/^#/, "");
    if (hash.indexOf("rm-thrust-") === 0 && thrustIds.indexOf(hash.slice(10)) >= 0) {
      return { kind: "thrust", id: hash.slice(10) };
    }
    if (hash.indexOf("rm-layer-") === 0 && layerIds.indexOf(hash.slice(9)) >= 0) {
      return { kind: "layer", id: hash.slice(9) };
    }
    var params = new URLSearchParams(window.location.search);
    var thrust = params.get("thrust");
    var layer = params.get("layer");
    if (thrust && thrustIds.indexOf(thrust) >= 0) return { kind: "thrust", id: thrust };
    if (layer && layerIds.indexOf(layer) >= 0) return { kind: "layer", id: layer };
    return null;
  }

  // A linked view opens at the model: the address carries #research-model
  // while a layer or thrust is chosen. replaceState does not scroll the page.
  function writeAddress(hash) {
    if (!window.history || !window.history.replaceState) return;
    var url = new URL(window.location.href);
    url.searchParams.delete("layer");
    url.searchParams.delete("thrust");
    if (state.kind) url.searchParams.set(state.kind, state.id);
    if (hash) url.hash = hash;
    else if (state.kind) url.hash = root.id;
    else if (url.hash === "#" + root.id || /^#rm-(thrust|layer)-/.test(url.hash)) url.hash = "";
    // A sandboxed frame refuses the rewrite, and some browsers refuse it once it
    // has been called too often. The view has already changed either way.
    try {
      window.history.replaceState(null, "", url);
    } catch (error) {
      return;
    }
  }

  // ── Moving the page and the focus with the view ───────────────────────────

  function headerHeight() {
    var header = document.querySelector("header");
    return header ? header.clientHeight : 0;
  }

  function scrollToY(y) {
    window.scrollTo({ top: Math.max(0, y), behavior: reducedMotion() ? "auto" : "smooth" });
  }

  // A choice on the stack leaves the page where it is: the stack shows the
  // answer, and the link under it leads down to the details.

  // after a choice inside the panel: read the new view from its first line
  function showPanelTop(always) {
    var top = panel.getBoundingClientRect().top;
    var limit = headerHeight() + 16;
    if (always || top < limit || top > window.innerHeight * 0.72) scrollToY(window.scrollY + top - limit);
  }

  function focusView() {
    var target = overview;
    if (state.kind === "layer") {
      target = root.querySelector('[data-rm-layer-note="' + state.id + '"] .rm-title');
    } else if (state.kind === "thrust") {
      target = root.querySelector('[data-rm-thrust-panel="' + state.id + '"] .rm-title');
    }
    if (target) target.focus({ preventScroll: true });
  }

  function choose(kind, id, control) {
    var fromPanel = !!control && panel.contains(control);
    var same = state.kind === kind && state.id === id;
    if (same && fromPanel) return; // a thrust's own heading
    if (same) { kind = ""; id = ""; } // a second press on the stack returns to the index
    state = { kind: kind, id: id };
    render();
    writeAddress();
    if (fromPanel) {
      focusView();
      showPanelTop();
    }
  }

  // the publications of a thrust: set the filter on the list below and go to it
  function showPublications(event, link) {
    var tag = link.getAttribute("data-rm-pubs");
    var filter = document.querySelector('.pub-filter[data-filter="' + tag + '"]');
    var section = document.getElementById("publications");
    if (!filter || !section) return; // the link itself still works
    event.preventDefault();
    filter.click();
    filter.focus({ preventScroll: true });
    writeAddress(section.id); // a link copied now opens at the filtered list
    scrollToY(window.scrollY + section.getBoundingClientRect().top - headerHeight());
  }

  // ── Listening ─────────────────────────────────────────────────────────────

  var switches = "[data-rm-layer], [data-rm-thrust], [data-rm-home]";

  root.addEventListener("click", function (event) {
    if (event.defaultPrevented || event.button > 0) return;
    // a link opened in a new tab or window goes there as an ordinary link
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    var pubs = event.target.closest("[data-rm-pubs]");
    if (pubs) return showPublications(event, pubs);
    if (event.target.closest("[data-rm-jump]")) {
      event.preventDefault();
      focusView();
      showPanelTop(true);
      return;
    }
    var control = event.target.closest(switches);
    if (!control) return;
    event.preventDefault();
    if (control.hasAttribute("data-rm-home")) {
      state = { kind: "", id: "" };
      render();
      writeAddress();
      focusView();
      showPanelTop();
    } else if (control.hasAttribute("data-rm-layer")) {
      choose("layer", control.getAttribute("data-rm-layer"), control);
    } else {
      choose("thrust", control.getAttribute("data-rm-thrust"), control);
    }
  });

  // These links act as buttons here: Space presses them, and the arrow keys
  // move along the layers or across the thrusts.
  root.addEventListener("keydown", function (event) {
    var control = event.target.closest(switches);
    if (!control) return;
    if (event.key === " " || event.key === "Spacebar") {
      event.preventDefault();
      control.click();
      return;
    }
    var list = control.classList.contains("rm-row") ? rows : control.classList.contains("rm-col") ? cols : null;
    if (!list) return;
    var step = 0;
    if (list === rows) step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    else step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    var next = step ? list[list.indexOf(control) + step] : null;
    if (next) {
      event.preventDefault();
      next.focus();
    }
  });

  // pointing at a layer or thrust named in the panel lights it up on the stack
  function peek(event, on) {
    var control = event.target.closest ? event.target.closest(switches) : null;
    if (!control || !panel.contains(control)) return;
    var layer = control.getAttribute("data-rm-layer");
    var thrust = control.getAttribute("data-rm-thrust");
    rows.forEach(function (row) {
      row.classList.toggle("is-peek", on && !!layer && row.getAttribute("data-rm-layer") === layer);
    });
    cols.forEach(function (col) {
      col.classList.toggle("is-peek", on && !!thrust && col.getAttribute("data-rm-thrust") === thrust);
    });
  }
  ["mouseover", "focusin"].forEach(function (type) {
    panel.addEventListener(type, function (event) { peek(event, true); });
  });
  ["mouseout", "focusout"].forEach(function (type) {
    panel.addEventListener(type, function (event) { peek(event, false); });
  });

  // Another part of the page asks for a view: the scene above the stack does,
  // as its slider moves. Nothing toggles, and the page and the focus stay put.
  root.addEventListener("rm:choose", function (event) {
    var asked = event.detail || {};
    var list = asked.kind === "layer" ? layerIds : asked.kind === "thrust" ? thrustIds : null;
    if (asked.kind && (!list || list.indexOf(asked.id) < 0)) return;
    var next = asked.kind ? { kind: asked.kind, id: asked.id } : { kind: "", id: "" };
    if (next.kind === state.kind && next.id === state.id) return;
    state = next;
    render();
    writeAddress();
  });

  // The scene above the stack follows one route down it, and asks for a dot
  // on each cell where the lab's work along that route sits (detail: cells,
  // each "thrust:layer", and key, the words for the dots).
  var routeKey = root.querySelector("[data-rm-route-key]");
  var routeText = routeKey ? routeKey.querySelector("[data-rm-route-text]") : null;
  function showRoute(asked) {
    var cells = (asked && asked.cells) || [];
    slots.forEach(function (slot) {
      var col = slot.closest(".rm-col");
      var cell = (col ? col.getAttribute("data-rm-thrust") : "") + ":" + slot.getAttribute("data-rm-slot");
      slot.classList.toggle("is-route", slot.hasAttribute("data-on") && cells.indexOf(cell) >= 0);
    });
    if (routeKey) routeKey.hidden = !cells.length;
    if (routeText) routeText.textContent = (asked && asked.key) || "";
  }
  root.addEventListener("rm:route", function (event) { showRoute(event.detail); });

  window.addEventListener("hashchange", function () {
    var asked = readAddress();
    if (!asked || !/^#rm-(thrust|layer)-/.test(window.location.hash)) return;
    state = asked;
    render();
    writeAddress();
    showPanelTop();
  });

  // ── Start ─────────────────────────────────────────────────────────────────

  all(switches).forEach(function (control) {
    control.setAttribute("role", "button");
  });
  rows.concat(cols).forEach(function (control) {
    control.setAttribute("aria-controls", panel.id);
  });

  // the stylesheet keeps a thrust's heading clear of the sticky site header
  function measureHeader() {
    root.style.setProperty("--rm-header", headerHeight() + "px");
  }
  measureHeader();
  window.addEventListener("resize", measureHeader);
  window.addEventListener("load", measureHeader);

  var asked = readAddress();
  if (asked) state = asked;
  render();
  if (root.rsRoute) showRoute(root.rsRoute);
})();
