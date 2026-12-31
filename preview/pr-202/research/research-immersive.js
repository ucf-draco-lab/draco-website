/*
 * The research scene full screen, built like a game, and the choice that opens
 * the research page (markup in _includes/research-scene.html, styles in
 * _styles/research-immersive.scss).
 *
 * The scene (research-scene.js) runs the same in both views. Full screen, its
 * root leaves its place on the page for the end of the body and fills the
 * screen in four parts: a bar across the top (the view's name, the routes
 * traced so far, and the ways out), the stage, the slider under it, and a
 * panel that holds the scene's words and controls. The panel sits beside the
 * stage or under it, whichever leaves the drawing more room on the screen in
 * hand. Leaving puts every part back where it stood on the page.
 *
 * The page opens on a choice between the two views (the dialog after the
 * scene), shown over the scene already full screen, so "Explore the stack"
 * only lifts the veil. The choice waits when the address makes it (?view=stack,
 * ?view=page, or a #place on the page) or this visit has made it before
 * (sessionStorage); the cover from the page's head
 * (_includes/research-cover.html) hides the page until then.
 *
 * Full screen, the scene takes the wheel and a trackpad's pinch (a zoom
 * through the layers), a swipe or a pinch on a touch screen, and keys of its
 * own, which the controls panel lists. The browser's own full screen comes
 * with it where the browser has one. The address gains ?view=stack, so the
 * Back button leaves the view and a link with it opens the view directly.
 */
(function () {
  "use strict";

  var html = document.documentElement;
  var root = document.querySelector("[data-rs]");
  var gate = document.querySelector("[data-rs-gate]");
  var scene = root && root.rsStage;

  // the cover from the page's head fades, then goes
  function uncover() {
    if (!html.classList.contains("rs-cover")) return;
    html.classList.add("rs-uncovering");
    window.setTimeout(function () {
      html.classList.remove("rs-cover", "rs-uncovering");
    }, still() ? 0 : 400);
  }

  function still() {
    return !!window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  // without the scene (a browser with no canvas, or a script that did not run) the page shows as it is
  if (!root || !scene || root.hidden) {
    uncover();
    return;
  }

  function one(selector) {
    return root.querySelector(selector);
  }

  var bar = one("[data-rs-bar]");
  var score = one("[data-rs-score]");
  var helpOpen = one("[data-rs-help-open]");
  var fullButton = one("[data-rs-full]");
  var exitButton = one("[data-rs-exit]");
  var immerseButton = one("[data-rs-immerse]");
  var help = one("[data-rs-help]");
  var helpClose = one("[data-rs-help-close]");
  var keysList = one("[data-rs-help-keys]");
  var touchList = one("[data-rs-help-touch]");
  var toast = one("[data-rs-toast]");
  var stage = one("[data-rs-stage]");
  var zoom = one(".rs-zoom");
  var brief = one("[data-rs-brief]");
  if (!bar || !stage || !zoom) {
    uncover();
    return;
  }

  var words = scene.words || {};
  var KEPT = "draco-research-view"; // the view this visit chose last: "stack" or "page"
  var SEEN = "draco-research-help-seen"; // the controls have shown once in this browser
  var NUMBERS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
  // keys that move through the stack: down goes one layer closer in
  var STEPS = { ArrowDown: 1, PageDown: 1, s: 1, "+": 1, "=": 1, ArrowUp: -1, PageUp: -1, w: -1, "-": -1, _: -1 };

  var immersed = false;
  var gating = false; // the choice that opens the page is on screen
  var pushed = false; // this script added the history entry the view stands on
  var savedY = 0; // where the page stood when the view opened
  var holder = null; // the scene's place on the page while it fills the screen
  var moved = []; // the parts the panel holds, and where each stood on the page
  var shut = []; // the parts of the page made inert behind the view
  var lastFocus = null; // where the focus was before the controls opened
  var toastTimer = 0;
  var panel = document.createElement("div");
  panel.className = "rs-panel";

  function clamp(value, low, high) {
    return Math.max(low, Math.min(high, value));
  }

  function spell(n) {
    return n < 10 ? NUMBERS[n] : String(n);
  }

  function count(n, thing) {
    return spell(n) + " " + thing + (n === 1 ? "" : "s");
  }

  function capital(text) {
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  function fill(text, values) {
    return String(text || "").replace(/\{(\w+)\}/g, function (all, name) {
      return Object.prototype.hasOwnProperty.call(values, name) ? values[name] : all;
    });
  }

  function routeOf(id) {
    return scene.routes.filter(function (item) { return item.id === id; })[0] || { id: id, name: id };
  }

  function keep(view) {
    try {
      window.sessionStorage.setItem(KEPT, view);
    } catch (error) {
      // a browser that keeps nothing for the visit asks again next time
    }
  }

  function kept() {
    try {
      return window.sessionStorage.getItem(KEPT);
    } catch (error) {
      return null;
    }
  }

  function asked() {
    try {
      return new URLSearchParams(window.location.search).get("view");
    } catch (error) {
      return null;
    }
  }

  // this page's address with the view named in it, or without one
  function address(view) {
    var url = new URL(window.location.href);
    if (view) {
      url.searchParams.set("view", view);
      url.hash = "";
    } else {
      url.searchParams.delete("view");
    }
    return url.pathname + url.search + url.hash;
  }

  // ── The layout ────────────────────────────────────────────────────────────

  // The panel beside the stage or under it, whichever gives the drawing more
  // room. A drawing is three units wide and two high, so the room it gets is
  // the lesser of a third of the stage's width and half its height.
  function layout() {
    if (!immersed) return;
    var w = window.innerWidth, h = window.innerHeight;
    var short = h < 560;
    var barH = short ? 42 : 52, zoomH = short ? 58 : 76;
    var side = short ? clamp(w * 0.3, 220, 300) : clamp(w * 0.26, 270, 390);
    var besideRoom = Math.min((w - side) / 3, (h - barH - zoomH) / 2);
    var tall = Math.round(clamp(Math.min(h - barH - zoomH - Math.max(170, h * 0.3), (w * 2) / 3 + 24), 150, h));
    var belowRoom = Math.min(w / 3, tall / 2);
    var beside = besideRoom >= belowRoom;
    root.classList.toggle("rs-side", beside);
    root.classList.toggle("rs-below", !beside);
    root.classList.toggle("rs-short", short);
    root.style.setProperty("--rs-panel-w", Math.round(side) + "px");
    root.style.setProperty("--rs-stage-h", tall + "px");
  }

  // the parts that go to the panel, in the order they stand on the page
  function panelParts() {
    return Array.prototype.filter.call(root.children, function (part) {
      return part.matches(".rs-head, [data-rs-views], [data-rs-pick], [data-rs-probe], [data-rs-said], [data-rs-brief], [data-rs-at]");
    });
  }

  // everything on the page but the view (and the choice over it) waits behind it
  function shutPage(on) {
    if (on) {
      shut = Array.prototype.filter.call(document.body.children, function (node) {
        return node !== root && node !== gate && node.tagName !== "SCRIPT" && !node.inert;
      });
      shut.forEach(function (node) { node.inert = true; });
    } else {
      shut.forEach(function (node) { node.inert = false; });
      shut = [];
    }
  }

  // ── Into the view and out of it ───────────────────────────────────────────

  function enter() {
    if (immersed) return;
    immersed = true;
    var had = root.contains(document.activeElement) ? document.activeElement : null;
    savedY = window.pageYOffset || 0;
    // the scene's place on the page keeps its height, so nothing below it moves
    holder = document.createElement("div");
    holder.className = "rs-holder";
    holder.style.height = root.offsetHeight + "px";
    root.parentNode.insertBefore(holder, root);
    moved = panelParts().map(function (part) {
      return { part: part, parent: part.parentNode, next: part.nextSibling };
    });
    moved.forEach(function (item) { panel.appendChild(item.part); });
    root.insertBefore(panel, zoom.nextSibling);
    document.body.appendChild(root);
    root.classList.add("rs-immersive");
    html.classList.add("rs-immersed");
    bar.hidden = false;
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", words.title || "Research");
    root.tabIndex = -1;
    shutPage(true);
    layout();
    scene.immerse(true);
    showScore();
    if (had && root.contains(had)) had.focus({ preventScroll: true });
  }

  function exit(focusBack) {
    if (!immersed) return;
    immersed = false;
    var had = root.contains(document.activeElement) ? document.activeElement : null;
    closeHelp(false);
    hideToast();
    letGo();
    goFull(false);
    holder.parentNode.insertBefore(root, holder);
    holder.remove();
    holder = null;
    for (var n = moved.length - 1; n >= 0; n--) moved[n].parent.insertBefore(moved[n].part, moved[n].next);
    moved = [];
    panel.remove();
    root.classList.remove("rs-immersive", "rs-side", "rs-below", "rs-short", "rs-gating");
    html.classList.remove("rs-immersed");
    bar.hidden = true;
    root.removeAttribute("role");
    root.removeAttribute("aria-modal");
    root.removeAttribute("aria-label");
    root.removeAttribute("tabindex");
    root.inert = false;
    shutPage(false);
    scene.immerse(false);
    window.scrollTo(0, savedY);
    keep("page");
    if (focusBack && immerseButton) immerseButton.focus({ preventScroll: true });
    else if (had && had !== root && had.offsetParent) had.focus({ preventScroll: true });
  }

  // into the view on the visitor's word: a history entry of its own, and the browser's full screen too
  function open() {
    enter();
    keep("stack");
    if (asked() !== "stack") {
      window.history.pushState({ rsView: "stack" }, "", address("stack"));
      pushed = true;
    }
    goFull(true);
    root.focus({ preventScroll: true });
    firstHelp();
  }

  // back to the page on the visitor's word: the view's history entry goes, if this script made it
  function leave(focusBack) {
    if (!immersed) return;
    exit(focusBack);
    if (pushed) {
      pushed = false;
      window.history.back();
    } else if (asked() === "stack") {
      window.history.replaceState(window.history.state, "", address(""));
    }
  }

  // the Back and Forward buttons move between the page and the view
  window.addEventListener("popstate", function () {
    var wanted = asked() === "stack";
    if (gating) {
      closeGate();
      if (!wanted) {
        exit(false);
        return;
      }
      root.classList.remove("rs-gating");
    } else if (wanted && !immersed) {
      enter();
    } else {
      if (!wanted && immersed) {
        pushed = false;
        exit(false);
      }
      return;
    }
    keep("stack");
    root.focus({ preventScroll: true });
  });

  // A link to a place on this page (a thrust, a layer, the publications) leads
  // there from the view too: the page comes back first, and the link follows.
  root.addEventListener("click", function (event) {
    if (!immersed || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    var link = event.target.closest ? event.target.closest("a[href], [data-rs-pubs]") : null;
    if (!link) return;
    var here = link.hasAttribute("data-rs-pubs") ||
      (!!link.hash && link.host === window.location.host && link.pathname === window.location.pathname);
    if (!here) return;
    // the view's entry stays, without its view, and the link's own entry follows it
    pushed = false;
    exit(false);
    window.history.replaceState(window.history.state, "", address(""));
  }, true);

  // ── The choice that opens the page ────────────────────────────────────────

  function showGate() {
    gating = true;
    enter();
    root.classList.add("rs-gating");
    root.inert = true;
    gate.hidden = false;
    gate.classList.remove("is-leaving");
    var first = gate.querySelector("[data-rs-choose]");
    if (first) first.focus({ preventScroll: true });
  }

  function closeGate() {
    gating = false;
    root.inert = false;
    gate.classList.add("is-leaving");
    window.setTimeout(function () {
      gate.hidden = true;
      gate.classList.remove("is-leaving");
    }, still() ? 0 : 450);
  }

  function choose(view) {
    if (!gating) return;
    closeGate();
    if (view === "stack") {
      root.classList.remove("rs-gating");
      open();
    } else {
      exit(false);
    }
  }

  if (gate) {
    // the choice leaves the page's flow for the end of the body, where the view goes too
    document.body.appendChild(gate);
    gate.addEventListener("click", function (event) {
      var button = event.target.closest ? event.target.closest("[data-rs-choose]") : null;
      if (button) choose(button.getAttribute("data-rs-choose"));
    });
  }

  // Escape reads the page; Tab keeps between the two choices
  function gateKeys(event) {
    if (event.key === "Escape" || event.key === "Esc") {
      event.preventDefault();
      choose("page");
    } else if (event.key === "Tab") {
      var choices = gate.querySelectorAll("[data-rs-choose]");
      var first = choices[0], end = choices[choices.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        end.focus();
      } else if (!event.shiftKey && document.activeElement === end) {
        event.preventDefault();
        first.focus();
      } else if (!gate.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
      }
    }
  }

  // ── The bar ───────────────────────────────────────────────────────────────

  // the routes traced to the bottom of the stack: a mark for each route, and the count in words
  var pips = document.createElement("span");
  pips.className = "rs-pips";
  pips.setAttribute("aria-hidden", "true");
  scene.routes.forEach(function (item) {
    var pip = document.createElement("span");
    pip.className = "rs-pip";
    pip.setAttribute("data-route", item.id);
    pip.title = item.name;
    pips.appendChild(pip);
  });
  var scoreText = document.createElement("span");
  scoreText.className = "rs-score-text";
  if (score) {
    score.appendChild(pips);
    score.appendChild(scoreText);
  }

  function showScore() {
    if (!score) return;
    var state = scene.state();
    var done = state.traced || [];
    var total = scene.routes.length;
    Array.prototype.forEach.call(pips.children, function (pip) {
      var id = pip.getAttribute("data-route");
      pip.classList.toggle("is-done", done.indexOf(id) >= 0);
      pip.classList.toggle("is-on", id === state.route);
    });
    scoreText.textContent = done.length >= total
      ? words.score_all || ""
      : done.length
        ? capital(fill(words.score, { n: spell(done.length), total: spell(total) }))
        : words.score_none || "";
  }

  root.addEventListener("rs:progress", showScore);
  root.addEventListener("rs:route", showScore);

  // the browser's own full screen, where it has one (an iPhone keeps it for video)
  var canFull = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);

  function fullOn() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement);
  }

  function goFull(on) {
    if (!canFull || on === fullOn()) return;
    try {
      var asking = on
        ? (html.requestFullscreen || html.webkitRequestFullscreen).call(html, { navigationUI: "hide" })
        : (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      if (asking && asking.catch) asking.catch(function () {});
    } catch (error) {
      // the browser said no (no click behind the request, or a frame that may not): the view goes on without it
    }
  }

  function showFull() {
    if (!fullButton) return;
    var on = fullOn();
    fullButton.setAttribute("aria-pressed", on ? "true" : "false");
    var icon = fullButton.querySelector(".icon");
    if (icon) {
      icon.classList.toggle("fa-expand", !on);
      icon.classList.toggle("fa-compress", on);
    }
  }

  document.addEventListener("fullscreenchange", showFull);
  document.addEventListener("webkitfullscreenchange", showFull);

  // ── The controls, and the note when a trace ends ──────────────────────────

  // a touch screen gets its gestures; a mouse and keyboard get the keys
  var touchy = !!window.matchMedia && window.matchMedia("(hover: none) and (pointer: coarse)").matches;
  if (keysList) keysList.hidden = touchy;
  if (touchList) touchList.hidden = !touchy;

  function openHelp(focus) {
    if (!help) return;
    lastFocus = document.activeElement;
    help.hidden = false;
    if (helpOpen) helpOpen.setAttribute("aria-expanded", "true");
    if (focus && helpClose) helpClose.focus({ preventScroll: true });
  }

  function closeHelp(restore) {
    if (!help || help.hidden) return;
    var inside = help.contains(document.activeElement);
    help.hidden = true;
    if (helpOpen) helpOpen.setAttribute("aria-expanded", "false");
    try {
      window.localStorage.setItem(SEEN, "1");
    } catch (error) {
      // a browser that keeps nothing shows the controls again next time
    }
    if (restore && inside) (lastFocus && root.contains(lastFocus) && lastFocus.offsetParent ? lastFocus : root).focus({ preventScroll: true });
  }

  function toggleHelp() {
    if (!help) return;
    if (help.hidden) openHelp(true);
    else closeHelp(true);
  }

  // the controls show by themselves the first time this browser opens the view
  function firstHelp() {
    var seen = true;
    try {
      seen = !!window.localStorage.getItem(SEEN);
    } catch (error) {
      seen = true;
    }
    if (!seen) openHelp(true);
  }

  function showToast(detail) {
    if (!toast) return;
    var all = (scene.state().traced || []).length >= scene.routes.length;
    var title = document.createElement("span");
    var line = document.createElement("span");
    title.className = "rs-toast-title";
    title.textContent = words.toast || "";
    line.className = "rs-toast-line";
    line.textContent = all
      ? words.toast_all || ""
      : fill(words.toast_line, { route: routeOf(detail.route).name, probes: count(detail.probes || 0, "probe") });
    toast.textContent = "";
    toast.appendChild(title);
    toast.appendChild(line);
    toast.hidden = false;
    toast.classList.remove("is-on");
    void toast.offsetWidth; // the note shows again from its start
    toast.classList.add("is-on");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(hideToast, 4300);
  }

  function hideToast() {
    window.clearTimeout(toastTimer);
    if (!toast) return;
    toast.hidden = true;
    toast.classList.remove("is-on");
  }

  root.addEventListener("rs:trace", function (event) {
    if (!immersed) return;
    var detail = event.detail || {};
    if (detail.state === "start") {
      // the clue for the first layer is at the top of the panel
      hideToast();
      panel.scrollTop = 0;
    } else if (detail.state === "done") {
      showToast(detail);
      // the chain of causes waits in the panel
      if (brief) {
        window.requestAnimationFrame(function () {
          panel.scrollTop = Math.max(0, brief.offsetTop - 14);
        });
      }
    }
  });

  if (helpOpen) helpOpen.addEventListener("click", toggleHelp);
  if (helpClose) helpClose.addEventListener("click", function () { closeHelp(true); });
  if (exitButton) exitButton.addEventListener("click", function () { leave(true); });
  if (fullButton) {
    fullButton.hidden = !canFull;
    fullButton.addEventListener("click", function () { goFull(!fullOn()); });
  }
  if (immerseButton) {
    immerseButton.hidden = false;
    immerseButton.addEventListener("click", open);
  }

  // ── The wheel, gestures, and keys ─────────────────────────────────────────

  // The wheel zooms through the stack as the slider does (down goes closer in),
  // and so does a pinch on a trackpad, which comes as a wheel with Ctrl held.
  var wheel = null;
  stage.addEventListener("wheel", function (event) {
    if (!immersed || gating) return;
    var state = scene.state();
    if (state.lens !== "system") return;
    event.preventDefault();
    var dy = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1);
    var by = event.ctrlKey ? -dy / 120 : dy / 500;
    if (!wheel) wheel = { at: state.pos, timer: 0 };
    wheel.at = clamp(wheel.at + by, 0, state.reach);
    scene.scrub(wheel.at);
    window.clearTimeout(wheel.timer);
    wheel.timer = window.setTimeout(function () {
      wheel = null;
      scene.settle();
    }, 170);
  }, { passive: false });

  // Safari's trackpad pinch comes as gestures of its own
  var gesture = null;
  stage.addEventListener("gesturestart", function (event) {
    if (!immersed || gating || scene.state().lens !== "system") return;
    event.preventDefault();
    gesture = { from: scene.state().pos };
  });
  stage.addEventListener("gesturechange", function (event) {
    if (!gesture) return;
    event.preventDefault();
    scene.scrub(clamp(gesture.from + Math.log(event.scale || 1) / Math.LN2, 0, scene.state().reach));
  });
  stage.addEventListener("gestureend", function (event) {
    if (!gesture) return;
    event.preventDefault();
    gesture = null;
    scene.settle();
  });

  // On a touch screen a pinch zooms (fingers apart go closer in, one layer for
  // each doubling of the space between them), and a quick swipe moves one
  // layer: up goes closer in, as a feed moves on to what lies below.
  var touches = {};
  var pinch = null, swipe = null, quiet = 0;

  function fingers() {
    return Object.keys(touches).map(function (id) { return touches[id]; });
  }

  function apart(list) {
    var dx = list[0].x - list[1].x, dy = list[0].y - list[1].y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function letGo() {
    touches = {};
    if (pinch) scene.settle();
    pinch = swipe = null;
    if (wheel) {
      window.clearTimeout(wheel.timer);
      wheel = null;
      scene.settle();
    }
  }

  stage.addEventListener("pointerdown", function (event) {
    if (!immersed || gating || event.pointerType !== "touch") return;
    touches[event.pointerId] = { x: event.clientX, y: event.clientY };
    var list = fingers();
    if (list.length === 1) {
      swipe = { x: event.clientX, y: event.clientY, t: event.timeStamp };
    } else if (list.length === 2 && scene.state().lens === "system") {
      swipe = null;
      pinch = { d: apart(list), from: scene.state().pos };
    }
  });

  stage.addEventListener("pointermove", function (event) {
    if (!touches[event.pointerId]) return;
    touches[event.pointerId] = { x: event.clientX, y: event.clientY };
    var list = fingers();
    if (pinch && list.length >= 2 && pinch.d > 12) {
      scene.scrub(clamp(pinch.from + Math.log(apart(list) / pinch.d) / Math.LN2, 0, scene.state().reach));
    }
  });

  function lift(event) {
    if (!touches[event.pointerId]) return;
    delete touches[event.pointerId];
    if (pinch) {
      if (fingers().length < 2) {
        pinch = null;
        quiet = event.timeStamp;
        scene.settle();
      }
      return;
    }
    if (swipe && event.type === "pointerup") {
      var dx = event.clientX - swipe.x, dy = event.clientY - swipe.y;
      if (Math.abs(dy) > 48 && Math.abs(dy) > Math.abs(dx) * 1.4 && event.timeStamp - swipe.t < 600) {
        quiet = event.timeStamp;
        scene.step(dy < 0 ? 1 : -1);
      }
    }
    swipe = null;
  }

  stage.addEventListener("pointerup", lift);
  stage.addEventListener("pointercancel", lift);

  // a swipe or a pinch is not a tap: the click that may follow one neither steers the swarm nor probes a part
  stage.addEventListener("click", function (event) {
    if (quiet && event.timeStamp - quiet < 450) {
      event.stopPropagation();
      event.preventDefault();
    }
  }, true);

  document.addEventListener("keydown", function (event) {
    if (gating) {
      gateKeys(event);
      return;
    }
    if (!immersed || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    var key = event.key && event.key.length === 1 ? event.key.toLowerCase() : event.key;
    // Escape closes the controls, then leaves the view (the scene uses it first to clear a probe or a choice)
    if (key === "Escape" || key === "Esc") {
      event.preventDefault();
      if (help && !help.hidden) closeHelp(true);
      else leave(true);
      return;
    }
    var at = event.target && event.target.closest ? event.target : null;
    var field = at ? at.closest("input, textarea, select, [contenteditable]") : null;
    if (field && field.type !== "range") return;
    var by = STEPS[key];
    if (by) {
      // the arrows move among the parts on the stage, and the slider keeps its own
      if (/^(Arrow|Page)/.test(key) && at && (field || at.closest("[data-rs-marks]"))) return;
      event.preventDefault();
      scene.step(by);
      return;
    }
    if (key === "t") scene.trace();
    else if (key === "m") scene.lens();
    else if (key === "f" && canFull) goFull(!fullOn());
    else if (key === "p") scene.pause();
    else if (key === "?" || key === "h") toggleHelp();
    else if (/^[1-9]$/.test(key) && scene.routes[Number(key) - 1]) scene.route(scene.routes[Number(key) - 1].id);
    else return;
    event.preventDefault();
  });

  window.addEventListener("resize", layout);

  // ── Start ─────────────────────────────────────────────────────────────────

  var view = asked(), chose = kept();
  if (view === "stack" || (view !== "page" && !window.location.hash && chose === "stack")) {
    // the address, or this visit's last choice, opens the view directly
    enter();
    keep("stack");
    if (view !== "stack") window.history.replaceState({ rsView: "stack" }, "", address("stack"));
    root.focus({ preventScroll: true });
    firstHelp();
  } else if (gate && view !== "page" && !window.location.hash && chose !== "page") {
    showGate();
  }
  uncover();
})();
