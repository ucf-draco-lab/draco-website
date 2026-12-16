/*
 * The scene on /research/ (markup in _includes/research-scene.html, drawings in
 * research-scene-levels.js): the stage, the slider that zooms through the
 * layers, the tie to the research model below it, and the fault trace.
 *
 * The view is one number, pos: 0 is the top of the stack (the swarm), each
 * whole number is one layer down, and a fraction is part of the way through a
 * zoom. A zoom from one layer to the next enlarges the upper drawing about the
 * spot where the lower one sits inside it, and fades the lower one in.
 *
 * The layer in view and the layer chosen on the research model stay in step
 * through two events (see research-model.js): this script sends "rm:choose"
 * when a visitor moves the scene, and follows "rm:view" when they choose a
 * layer on the stack.
 *
 * The fault trace is an optional game. Each drawing hides one faulty part;
 * finding it opens the way one layer down, where the cause is.
 */
(function () {
  "use strict";

  var root = document.querySelector("[data-rs]");
  var kit = window.dracoScene;
  if (!root || !kit) return;

  function one(selector) {
    return root.querySelector(selector);
  }

  function all(selector) {
    return Array.prototype.slice.call(root.querySelectorAll(selector));
  }

  var stage = one("[data-rs-stage]");
  var canvas = one("[data-rs-canvas]");
  var marks = one("[data-rs-marks]");
  var range = one("[data-rs-range]");
  var store = one("[data-rs-data]");
  var ctx = canvas && canvas.getContext ? canvas.getContext("2d") : null;
  if (!stage || !ctx || !marks || !range || !store) return;

  var data;
  try {
    data = JSON.parse(store.textContent);
  } catch (error) {
    return;
  }
  var layers = data.layers || []; // the top of the stack first
  var levels = layers.map(function (layer) {
    var make = kit.levels[layer.id];
    return make ? make() : null;
  });
  if (layers.length < 2 || levels.indexOf(null) >= 0) return;
  var last = layers.length - 1;
  var words = data.hunt || {};

  var ticks = all("[data-rs-level]");
  var steps = all("[data-rs-step]");
  var ats = all("[data-rs-at]");
  var kicker = one("[data-rs-kicker]");
  var nameText = one("[data-rs-name]");
  var whatText = one("[data-rs-what]");
  var said = one("[data-rs-said]");
  var pauseButton = one("[data-rs-pause]");
  var pauseText = one("[data-rs-pause-text]");
  var huntButton = one("[data-rs-hunt]");
  var huntText = one("[data-rs-hunt-text]");
  var head = one(".rs-head");
  var probeRow = one("[data-rs-probe]");
  var resultText = one("[data-rs-result]");
  var descendButton = one("[data-rs-descend]");
  var descendText = one("[data-rs-descend-text]");
  var brief = one("[data-rs-brief]");
  var briefKicker = one("[data-rs-brief-kicker]");
  var chainList = one("[data-rs-chain]");
  var againButton = one("[data-rs-again]");
  var leaveButton = one("[data-rs-leave]");
  var zoomBar = one(".rs-zoom");
  var model = document.querySelector("[data-rm]");

  var clamp = kit.clamp;
  var smooth = kit.smooth;
  var MONO = '"IBM Plex Mono", ui-monospace, monospace';
  var NUMBERS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
  var QUIET = { pointer: null, hunt: false, found: false };

  var W = 1, H = 1, dpr = 1, base = 100; // base: pixels to one unit of a drawing at rest
  var pos = 0; // the layer in view
  var dest = 0; // the layer the view is at or heading for
  var shown = -1; // the layer the words around the stage describe
  var glide = null; // a zoom in progress
  var dragging = false, grabbed = 0;
  var started = false; // false until the page has loaded or the visitor has moved the scene
  var paused = false;
  var visible = true;
  var frame = 0, before = 0, clock = 0;
  var pointer = { x: 0, y: 0, on: false, mouse: false };
  var keys = false; // the keyboard was the last thing used
  var focused = null; // the part whose button has the focus
  var marked = -1; // the layer whose parts have buttons on the stage
  var buttons = [];
  var door = null; // the button over the way into the next layer
  var doorOver = false, doorFocus = false; // the pointer is on that button, or the focus is
  var refresh = 0;
  var toParts = false; // the next set of part buttons takes the focus
  var hunt = null;
  var modelLayer = "";
  var colors = {};

  function still() {
    return !!window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function two(n) {
    return (n < 10 ? "0" : "") + n;
  }

  function count(n, thing) {
    return (n < 10 ? NUMBERS[n] : String(n)) + " " + thing + (n === 1 ? "" : "s");
  }

  // ── The pen: a drawing's units in, pixels out ─────────────────────────────

  var pen = {
    ox: 0, oy: 0, k: 1, z: 1, alpha: 1, thin: 1,
    ctx: ctx,
    // z is the size of the drawing against its size at rest
    set: function (ox, oy, k, z, alpha) {
      this.ox = ox;
      this.oy = oy;
      this.k = k;
      this.z = z;
      this.alpha = alpha;
      this.thin = z < 1 ? 0.35 + 0.65 * z : Math.min(1.7, Math.pow(z, 0.18));
    },
    X: function (x) { return this.ox + x * this.k; },
    Y: function (y) { return this.oy + y * this.k; },
    begin: function () { ctx.beginPath(); return this; },
    M: function (x, y) { ctx.moveTo(this.X(x), this.Y(y)); return this; },
    L: function (x, y) { ctx.lineTo(this.X(x), this.Y(y)); return this; },
    Q: function (cx, cy, x, y) { ctx.quadraticCurveTo(this.X(cx), this.Y(cy), this.X(x), this.Y(y)); return this; },
    Z: function () { ctx.closePath(); return this; },
    arc: function (x, y, r, from, to, back) { ctx.arc(this.X(x), this.Y(y), r * this.k, from, to, !!back); return this; },
    circle: function (x, y, r) {
      ctx.moveTo(this.X(x) + r * this.k, this.Y(y));
      ctx.arc(this.X(x), this.Y(y), r * this.k, 0, Math.PI * 2);
      return this;
    },
    rect: function (x, y, w, h) { ctx.rect(this.X(x), this.Y(y), w * this.k, h * this.k); return this; },
    round: function (x, y, w, h, r) {
      var left = this.X(x), top = this.Y(y), wide = w * this.k, tall = h * this.k, bend = r * this.k;
      ctx.moveTo(left + bend, top);
      ctx.arcTo(left + wide, top, left + wide, top + tall, bend);
      ctx.arcTo(left + wide, top + tall, left, top + tall, bend);
      ctx.arcTo(left, top + tall, left, top, bend);
      ctx.arcTo(left, top, left + wide, top, bend);
      ctx.closePath();
      return this;
    },
    fill: function (color, alpha) {
      ctx.globalAlpha = this.alpha * (alpha == null ? 1 : alpha);
      ctx.fillStyle = colors[color] || color;
      ctx.fill();
      return this;
    },
    stroke: function (color, alpha, width, dash, offset) {
      ctx.globalAlpha = this.alpha * (alpha == null ? 1 : alpha);
      ctx.strokeStyle = colors[color] || color;
      ctx.lineWidth = (width || 1.25) * this.thin;
      ctx.setLineDash(dash || []);
      ctx.lineDashOffset = offset || 0;
      ctx.stroke();
      return this;
    },
    // a filled dot whose radius is in pixels
    dot: function (x, y, radius, color, alpha) {
      ctx.globalAlpha = this.alpha * (alpha == null ? 1 : alpha);
      ctx.fillStyle = colors[color] || color;
      ctx.beginPath();
      ctx.arc(this.X(x), this.Y(y), radius * Math.min(1.3, this.thin), 0, Math.PI * 2);
      ctx.fill();
      return this;
    },
    // Text keeps its size in pixels. It shows only once the drawing is near
    // its size at rest, and "min" names the scale below which it would not fit.
    text: function (text, x, y, o) {
      o = o || {};
      var show = smooth(0.5, 0.88, this.z) * (o.min ? smooth(o.min * 0.82, o.min, Math.min(this.k, base)) : 1);
      if (show < 0.02) return this;
      ctx.globalAlpha = this.alpha * show * (o.alpha == null ? 1 : o.alpha);
      ctx.font = "500 " + (o.size || 10) + "px " + MONO;
      ctx.textAlign = o.align || "center";
      ctx.textBaseline = o.base || "middle";
      ctx.fillStyle = colors[o.color || "gray"];
      ctx.fillText(text, this.X(x) + (o.dx || 0), this.Y(y) + (o.dy || 0));
      return this;
    },
    // a haze that hides everything from y0 up and thins out by y1
    haze: function (y0, y1) {
      var top = this.Y(y0), bottom = this.Y(y1);
      var fade = ctx.createLinearGradient(0, top, 0, bottom);
      fade.addColorStop(0, colors.bg);
      fade.addColorStop(1, colors.clear);
      ctx.globalAlpha = this.alpha;
      ctx.fillStyle = fade;
      ctx.fillRect(0, Math.min(0, top), W, bottom - Math.min(0, top));
      return this;
    }
  };

  // the theme's colors, read from the page so the drawing follows the theme picker
  function readColors() {
    var style = window.getComputedStyle(root);
    function read(name, fallback) {
      return (style.getPropertyValue(name) || "").trim() || fallback;
    }
    colors = {
      primary: read("--primary", "#60a5fa"),
      accent: read("--accent", "#22d3ee"),
      text: read("--text", "#e0eafc"),
      gray: read("--gray", "#6b8fc4"),
      soft: read("--dark-gray", "#a3c4f0"),
      line: read("--light-gray", "#1e3a5f"),
      bg: read("--background", "#060d1f")
    };
    var hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(colors.bg);
    colors.clear = hex
      ? "rgba(" + parseInt(hex[1], 16) + "," + parseInt(hex[2], 16) + "," + parseInt(hex[3], 16) + ",0)"
      : "rgba(0,0,0,0)";
  }

  // ── What is in view ───────────────────────────────────────────────────────

  // the two layers a view lies between, and how far it is from the upper to the lower
  function span() {
    var low = Math.min(last - 1, Math.floor(pos));
    return { low: low, f: pos - low };
  }

  // the layer the view rests on, or -1 while it is moving
  function resting() {
    return !glide && !dragging && pos === Math.round(pos) ? pos : -1;
  }

  // the deepest layer the visitor may reach: a fault trace opens the stack one layer at a time
  function reach() {
    return hunt && !hunt.done ? hunt.open : last;
  }

  function env(index) {
    var here = resting() === index && pointer.on && !paused;
    var above = index > 0 ? levels[index - 1].portal({ found: !!hunt && !!hunt.found[index - 1] }) : null;
    return {
      hunt: !!hunt,
      found: !!hunt && !!hunt.found[index],
      from: above ? above.id : -1,
      pointer: here ? { x: (pointer.x - W / 2) / base, y: (pointer.y - H / 2) / base, on: true } : null
    };
  }

  // The part of a fault trace under a point of the stage: of the parts whose
  // frames hold the point, the one with the nearest center. Parts overlap on a
  // small screen, so the pointer is matched to a part here, not by the buttons.
  function partAt(x, y) {
    var index = resting();
    var best = null, nearest = Infinity;
    if (!hunt || index < 0 || hunt.found[index]) return null;
    levels[index].parts().forEach(function (part) {
      var box = frameOf(part);
      var dx = x - W / 2 - part.x * base, dy = y - H / 2 - part.y * base;
      if (Math.abs(dx) > Math.max(22, box.w / 2) || Math.abs(dy) > Math.max(22, box.h / 2)) return;
      if (dx * dx + dy * dy < nearest) {
        nearest = dx * dx + dy * dy;
        best = part;
      }
    });
    return best;
  }

  function partOf(index, id) {
    var found = null;
    levels[index].parts().forEach(function (part) {
      if (part.id === id) found = part;
    });
    return found;
  }

  function warm(seconds) {
    levels.forEach(function (level) {
      for (var n = 0; n < seconds * 30; n++) level.step(1 / 30, QUIET);
    });
  }

  // ── Drawing a frame ───────────────────────────────────────────────────────

  function corners(x, y, w, h, length, color, alpha, width) {
    var l = x - w / 2, r = x + w / 2, t = y - h / 2, b = y + h / 2;
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = colors[color];
    ctx.lineWidth = width;
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(l, t + length); ctx.lineTo(l, t); ctx.lineTo(l + length, t);
    ctx.moveTo(r - length, t); ctx.lineTo(r, t); ctx.lineTo(r, t + length);
    ctx.moveTo(r, b - length); ctx.lineTo(r, b); ctx.lineTo(r - length, b);
    ctx.moveTo(l + length, b); ctx.lineTo(l, b); ctx.lineTo(l, b - length);
    ctx.stroke();
  }

  // a line of text on a plate of the background color, kept inside the stage;
  // a lit plate swaps the two colors
  function plate(text, x, y, color, alpha, align, lit) {
    ctx.font = "500 10px " + MONO;
    var wide = ctx.measureText(text).width + 12;
    var left = align === "left" ? x : align === "right" ? x - wide : x - wide / 2;
    left = clamp(left, 6, Math.max(6, W - wide - 6));
    var top = clamp(y - 9, 6, H - 24);
    ctx.globalAlpha = lit ? alpha : alpha * 0.86;
    ctx.fillStyle = lit ? colors[color] : colors.bg;
    ctx.fillRect(left, top, wide, 18);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = lit ? colors.bg : colors[color];
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(text, left + 6, top + 9.5);
  }

  // A label on a leader from a frame. "way" names where the leader leaves the
  // frame: a corner (ne, se, sw, nw) or the middle of a side (e, w). "lead" is
  // the leader's length in units of the drawing. The label changes sides if it
  // would not fit on the stage.
  function callout(text, x, y, wide, tall, way, lit, lead) {
    var flat = way.length === 1;
    var up = way.charAt(0) === "n", east = way.charAt(way.length - 1) === "e";
    var reach = lead ? lead * base : 16;
    ctx.font = "500 10px " + MONO;
    var room = ctx.measureText(text).width + reach + 28;
    if (east ? x + wide / 2 + room > W : x - wide / 2 - room < 0) east = !east;
    if (!flat && (up ? y - tall / 2 - reach - 16 < 0 : y + tall / 2 + reach + 16 > H)) up = !up;
    var sx = east ? 1 : -1, sy = flat ? 0 : up ? -1 : 1;
    var fromX = x + (sx * wide) / 2, fromY = y + (sy * tall) / 2;
    var toX = fromX + sx * reach, toY = fromY + sy * reach;
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(fromX + sx * 3, fromY + sy * 3);
    ctx.lineTo(toX, toY);
    if (!flat) ctx.lineTo(toX + sx * 8, toY);
    ctx.stroke();
    plate(text, toX + sx * (flat ? 3 : 9), toY, "accent", 1, east ? "left" : "right", lit);
  }

  // the frame drawn around a part, in pixels
  function frameOf(part) {
    return {
      w: Math.max(30, (part.w || part.r * 2) * base + 8),
      h: Math.max(30, (part.h || part.r * 2) * base + 8)
    };
  }

  function render() {
    var view = span();
    var low = view.low, f = view.f;
    var cx = W / 2, cy = H / 2;
    var outer = levels[low], inner = levels[low + 1];
    var rest = resting();

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0.5px";

    // the upper drawing grows about the spot where the lower one sits inside it
    var spot = outer.portal(env(low)) || { x: 0, y: 0, s: 0.05 };
    var zoom = Math.pow(1 / spot.s, f);
    var camX = (spot.x * (1 - 1 / zoom)) / (1 - spot.s);
    var camY = (spot.y * (1 - 1 / zoom)) / (1 - spot.s);
    var k = zoom * base;
    if (f < 0.995) {
      pen.set(cx - camX * k, cy - camY * k, k, zoom, 1 - smooth(0.45, 0.95, f));
      outer.draw(pen, env(low));
    }

    // the frame of the lower drawing: the whole stage, made small
    var scale = zoom * spot.s;
    var fx = cx + (spot.x - camX) * k, fy = cy + (spot.y - camY) * k;
    var fw = W * scale, fh = H * scale;
    var rise = smooth(0.22, 0.85, f);
    if (rise > 0.004) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(fx - fw / 2, fy - fh / 2, fw, fh);
      ctx.clip();
      ctx.globalAlpha = rise;
      ctx.fillStyle = colors.bg;
      ctx.fillRect(fx - fw / 2, fy - fh / 2, fw, fh);
      pen.set(fx, fy, scale * base, scale, rise);
      inner.draw(pen, env(low + 1));
      ctx.restore();
    }

    // The frame on the stage: the way into the next layer. At rest it stands
    // around the part the next layer sits in, and a zoom opens it to fill the
    // stage. A fault trace keeps it shut until the faulty part is found, and
    // the frame then marks that part.
    ctx.setLineDash([]);
    var caught = !!hunt && !!hunt.found[low];
    var open = f < 0.995 && (!hunt || caught);
    var lit = doorOver || (doorFocus && keys);
    var host = open && spot.id != null ? partOf(low, spot.id) : null;
    var around = host ? frameOf(host) : { w: Math.max(fw, 34), h: Math.max(fh, 26) };
    var shrink = 1 - smooth(0, 0.3, f);
    var dw = Math.max(fw, around.w * shrink), dh = Math.max(fh, around.h * shrink);
    if (open) {
      var glow = (lit || caught || f > 0 ? 1 : 0.72 + 0.28 * Math.sin(clock * 3)) * (1 - smooth(0.7, 1, f));
      corners(fx, fy, dw, dh, Math.min(10, dw / 3), "accent", glow, caught ? 1.8 : 1.5);
      if (f > 0) {
        ctx.globalAlpha = 0.3 * (1 - smooth(0.7, 1, f));
        ctx.strokeRect(fx - fw / 2, fy - fh / 2, fw, fh);
      } else if (lit) {
        ctx.globalAlpha = 0.55;
        ctx.strokeRect(fx - dw / 2, fy - dh / 2, dw, dh);
      }
      if (rest === low) {
        // what the frame holds: a fault that has been found, or the layer behind it
        var next = layers[low + 1];
        var behind = two(next.level) + " " + next.name.toUpperCase();
        callout(caught && !lit ? "FAULT" : behind, fx, fy, dw, dh, (host && host.tag) || "ne", lit, host && host.lead);
      }
    }
    // the deepest layer has no way down: its faulty part is marked where it stands
    if (hunt && rest === last && hunt.found[last]) {
      var deep = partOf(last, levels[last].fault());
      if (deep) {
        var mark = frameOf(deep);
        var mx = cx + deep.x * base, my = cy + deep.y * base;
        corners(mx, my, mark.w, mark.h, Math.min(10, mark.w / 3), "accent", 1, 1.8);
        callout("FAULT", mx, my, mark.w, mark.h, deep.tag || "ne", false, deep.lead);
      }
    }

    if (hunt && rest >= 0 && !hunt.found[rest]) {
      var parts = levels[rest].parts();
      var under = pointer.on && pointer.mouse ? partAt(pointer.x, pointer.y) : null;
      var hot = under ? under.id : keys ? focused : null;
      parts.forEach(function (part) {
        var x = cx + part.x * base, y = cy + part.y * base;
        var box = frameOf(part);
        if (hunt.checked[rest][part.id]) corners(x, y, box.w, box.h, Math.min(7, box.w / 4), "gray", 0.6, 1.1);
        if (part.id === hot) {
          corners(x, y, box.w, box.h, Math.min(10, box.w / 3), "accent", 1, 1.8);
          plate(part.name + " · " + part.reading, x, y + box.h / 2 + 16 > H - 20 ? y - box.h / 2 - 14 : y + box.h / 2 + 14, "text", 1);
        }
      });
      // a cross-hair under the mouse
      if (pointer.on && pointer.mouse) {
        ctx.globalAlpha = 0.22;
        ctx.strokeStyle = colors.accent;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, pointer.y); ctx.lineTo(pointer.x - 12, pointer.y);
        ctx.moveTo(pointer.x + 12, pointer.y); ctx.lineTo(W, pointer.y);
        ctx.moveTo(pointer.x, 0); ctx.lineTo(pointer.x, pointer.y - 12);
        ctx.moveTo(pointer.x, pointer.y + 12); ctx.lineTo(pointer.x, H);
        ctx.stroke();
      }
    }

    // the corners of the stage, and the layer in view named in one of them
    corners(cx, cy, W - 16, H - 16, 12, "line", 1, 1.2);
    var near = Math.round(pos);
    var here = layers[near];
    ctx.globalAlpha = 0.9 * (rest >= 0 ? 1 : smooth(0.45, 0.15, Math.abs(pos - near)));
    ctx.font = "500 10px " + MONO;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = colors.soft;
    ctx.fillText(two(here.level) + " " + here.name.toUpperCase(), 24, H - 22);

    placeMarks(rest, fx, fy, dw, dh, open);
  }

  // ── The buttons laid over the drawing ─────────────────────────────────────

  function placeMarks(rest, fx, fy, fw, fh, open) {
    var want = hunt && rest >= 0 && !hunt.found[rest] ? rest : -1;
    if (want !== marked) buildMarks(want);
    if (want >= 0) {
      var parts = levels[want].parts();
      var relabel = refresh <= 0;
      if (relabel) refresh = 0.6;
      buttons.forEach(function (button, n) {
        var part = parts[n];
        if (!part) return;
        var box = frameOf(part);
        var wide = Math.max(40, box.w), tall = Math.max(40, box.h);
        var x = W / 2 + part.x * base, y = H / 2 + part.y * base;
        button.rsX = x;
        button.rsY = y;
        button.style.width = wide + "px";
        button.style.height = tall + "px";
        button.style.transform = "translate(" + (x - wide / 2).toFixed(1) + "px," + (y - tall / 2).toFixed(1) + "px)";
        if (relabel) {
          var label = part.name + ": " + part.reading + (hunt.checked[want][part.id] ? ". Checked: not the fault." : ".");
          if (button.getAttribute("aria-label") !== label) button.setAttribute("aria-label", label);
        }
      });
    }

    var showDoor = open && rest >= 0 && rest < last;
    if (door.hidden === showDoor) door.hidden = !showDoor;
    if (showDoor) {
      var wide = Math.max(44, fw), tall = Math.max(44, fh);
      var label = (hunt ? "Descend to " : "Zoom into ") + layers[rest + 1].name;
      door.style.width = wide + "px";
      door.style.height = tall + "px";
      door.style.transform = "translate(" + (fx - wide / 2).toFixed(1) + "px," + (fy - tall / 2).toFixed(1) + "px)";
      if (door.getAttribute("aria-label") !== label) door.setAttribute("aria-label", label);
    }
  }

  function buildMarks(index) {
    var hadFocus = marks.contains(document.activeElement) && document.activeElement !== door;
    buttons.forEach(function (button) { button.remove(); });
    buttons = [];
    focused = null;
    marked = index;
    refresh = 0;
    if (index < 0) return;
    levels[index].parts().forEach(function (part, n) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "rs-mark";
      button.rsPart = part.id;
      button.tabIndex = n ? -1 : 0;
      button.setAttribute("aria-label", part.name);
      marks.appendChild(button);
      buttons.push(button);
    });
    if ((hadFocus || toParts) && buttons[0]) buttons[0].focus({ preventScroll: true });
    toParts = false;
  }

  // the part button nearest to one, in the direction of an arrow key
  function neighbor(from, key) {
    var way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[key];
    var best = null, bestScore = Infinity;
    buttons.forEach(function (button) {
      if (button === from) return;
      var dx = button.rsX - from.rsX, dy = button.rsY - from.rsY;
      var ahead = dx * way[0] + dy * way[1];
      var aside = Math.abs(dx * way[1] + dy * way[0]);
      if (ahead < 2) return;
      if (ahead + aside * 2 < bestScore) {
        bestScore = ahead + aside * 2;
        best = button;
      }
    });
    return best;
  }

  // ── Moving through the stack ──────────────────────────────────────────────

  function fill() {
    range.style.setProperty("--rs-fill", ((pos / last) * 100).toFixed(2) + "%");
  }

  function describe(index) {
    var layer = layers[index];
    shown = index;
    if (nameText) nameText.textContent = layer.name;
    canvas.setAttribute("aria-label", layer.alt || layer.name);
    range.setAttribute("aria-valuetext", "Layer " + layer.level + " of " + layers.length + ": " + layer.name);
    ticks.forEach(function (tick, n) {
      if (n === index) tick.setAttribute("aria-current", "true");
      else tick.removeAttribute("aria-current");
    });
    ats.forEach(function (line) {
      line.hidden = line.getAttribute("data-rs-at") !== layer.id;
    });
    report();
  }

  // what to do at the start of each step of a fault trace; a screen without a pointer hears nothing of keys
  function hint() {
    var touch = !!window.matchMedia && window.matchMedia("(hover: none)").matches;
    return (words.hint || "") + (touch || !words.keys ? "" : " " + words.keys);
  }

  // The words a fault trace changes. Above the stage: what the layer in view
  // is made of, or the clue for this step of the trace. Under it: what the
  // last probe read, and the way down once the faulty part is found.
  function report() {
    var index = Math.max(0, shown);
    var layer = layers[index];
    var clue = layer.hunt || {};
    var found = !!hunt && !!hunt.found[index];
    if (kicker) {
      kicker.textContent = hunt
        ? "Fault trace · " + (index + 1) + " of " + layers.length + " · " + count(hunt.probes, "probe")
        : "Layer " + layer.level + " of " + layers.length;
    }
    if (whatText) whatText.textContent = hunt ? (found ? clue.found : clue.clue) || "" : layer.what;
    if (probeRow) probeRow.hidden = !hunt;
    if (brief) brief.hidden = !hunt || !hunt.summary;
    if (!hunt) return;
    if (resultText) resultText.textContent = found ? hunt.readings[index] || "" : hunt.missed[index] || hint();
    if (descendButton) {
      descendButton.hidden = !found || index >= last;
      if (!descendButton.hidden && descendText) descendText.textContent = " to " + layers[index + 1].name;
    }
    if (hunt.summary && briefKicker) {
      briefKicker.textContent = "Fault traced · " + count(layers.length, "layer") + " · " + count(hunt.probes, "probe");
    }
  }

  function locks() {
    var limit = reach();
    ticks.forEach(function (tick, n) {
      tick.classList.toggle("is-locked", n > limit);
      if (n > limit) tick.setAttribute("aria-disabled", "true");
      else tick.removeAttribute("aria-disabled");
    });
    steps.forEach(function (button) {
      var blocked = Number(button.getAttribute("data-rs-step")) > 0 ? dest >= limit : dest <= 0;
      if (blocked) button.setAttribute("aria-disabled", "true");
      else button.removeAttribute("aria-disabled");
    });
  }

  function tellModel(index) {
    if (!model || layers[index].id === modelLayer) return;
    model.dispatchEvent(new CustomEvent("rm:choose", { detail: { kind: "layer", id: layers[index].id } }));
  }

  // the end of a zoom
  function arrive(announce) {
    range.value = String(pos);
    fill();
    locks();
    if (shown !== pos) describe(pos);
    if (announce && said) {
      var layer = layers[pos];
      var clue = layer.hunt || {};
      said.textContent = "Layer " + layer.level + " of " + layers.length + ": " + layer.name + "." +
        (hunt ? " " + ((hunt.found[pos] ? clue.found : clue.clue) || "") : "");
    }
  }

  function go(index, user, announce) {
    index = clamp(index, 0, reach());
    if (user) started = true;
    dest = index;
    dragging = false;
    if (user) tellModel(index);
    locks();
    if (index === pos) {
      glide = null;
      arrive(announce);
    } else if (still() || !started || !onScreen()) {
      // no one sees a glide off screen: the scene waits on the new layer instead
      pos = index;
      glide = null;
      arrive(announce);
    } else {
      glide = { from: pos, to: index, start: 0, time: clamp(Math.abs(index - pos) * 1.15, 0.5, 2.6), announce: announce };
    }
    wake();
  }

  function moveGlide(now) {
    if (!glide.start) glide.start = now;
    var t = clamp((now - glide.start) / (glide.time * 1000), 0, 1);
    var ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    pos = glide.from + (glide.to - glide.from) * ease;
    range.value = String(pos);
    fill();
    if (t >= 1) {
      var announce = glide.announce;
      pos = glide.to;
      glide = null;
      arrive(announce);
    }
  }

  // ── The loop ──────────────────────────────────────────────────────────────

  // whether the stage shows on screen right now (the observer below reports a frame late)
  function onScreen() {
    var box = stage.getBoundingClientRect();
    return !document.hidden && box.bottom > 0 && box.top < (window.innerHeight || document.documentElement.clientHeight);
  }

  function running() {
    return visible && !document.hidden && (!paused || !!glide || dragging);
  }

  function wake() {
    if (!frame) frame = window.requestAnimationFrame(tick);
  }

  function tick(now) {
    frame = 0;
    var dt = before ? Math.min(0.05, (now - before) / 1000) : 0.016;
    before = now;
    if (glide) moveGlide(now);
    if (!paused) {
      var view = span();
      clock += dt;
      if (view.f < 1) levels[view.low].step(dt, env(view.low));
      if (view.f > 0) levels[view.low + 1].step(dt, env(view.low + 1));
    }
    refresh -= dt;
    var near = Math.round(pos);
    if (near !== shown) describe(near);
    render();
    if (running()) frame = window.requestAnimationFrame(tick);
    else before = 0;
  }

  function headerHeight() {
    var header = document.querySelector("header");
    var pinned = header && /sticky|fixed/.test(window.getComputedStyle(header).position);
    return pinned ? header.offsetHeight : 0;
  }

  // The stage shares one screen, under the site's header, with its slider; a
  // fault trace keeps its clue and the probe's reading on that screen instead.
  // The room left for the stage goes to the style sheet, which caps its height.
  function fit() {
    var beside = hunt && head && probeRow
      ? head.offsetHeight + probeRow.offsetHeight + 28
      : (zoomBar ? zoomBar.offsetHeight : 80) + 30;
    var value = Math.max(250, Math.round(window.innerHeight - headerHeight() - beside)) + "px";
    if (root.style.getPropertyValue("--rs-room") !== value) root.style.setProperty("--rs-room", value);
  }

  // bring the clue, the stage, and the reading of a fault trace onto the screen
  function frameUp() {
    if (!head || !probeRow) return;
    var top = head.getBoundingClientRect().top;
    var floor = headerHeight();
    if (top >= floor + 6 && probeRow.getBoundingClientRect().bottom <= window.innerHeight) return;
    window.scrollBy({ top: top - floor - 14, behavior: still() ? "auto" : "smooth" });
  }

  function resize() {
    fit();
    var box = stage.getBoundingClientRect();
    W = Math.max(1, Math.round(box.width));
    H = Math.max(1, Math.round(box.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    base = Math.min(W / 3, H / 2) * 0.96;
    wake();
  }

  // ── The fault trace ───────────────────────────────────────────────────────

  function buildChain() {
    chainList.textContent = "";
    for (var n = last; n >= 0; n--) {
      var item = document.createElement("li");
      var level = document.createElement("span");
      var name = document.createElement("span");
      var line = document.createElement("span");
      level.className = "rs-chain-n";
      level.textContent = two(layers[n].level);
      name.className = "rs-chain-name";
      name.textContent = layers[n].name;
      line.className = "rs-chain-line";
      line.textContent = (layers[n].hunt || {}).chain || "";
      item.appendChild(level);
      item.appendChild(name);
      item.appendChild(line);
      chainList.appendChild(item);
    }
  }

  function startHunt() {
    hunt = {
      open: 0, probes: 0, done: false, summary: false,
      found: [], readings: [], missed: [],
      checked: layers.map(function () { return {}; })
    };
    levels.forEach(function (level) {
      level.arm(function (n) { return Math.floor(Math.random() * n); });
    });
    warm(12); // long enough for every fault to show
    root.classList.add("rs-hunting");
    huntButton.setAttribute("aria-pressed", "true");
    if (huntText) huntText.textContent = words.leave || "Leave the trace";
    buildMarks(-1);
    go(0, true);
    report();
    resize();
    frameUp();
  }

  function endHunt() {
    if (!hunt) return;
    levels.forEach(function (level) { level.arm(); });
    hunt = null;
    root.classList.remove("rs-hunting");
    huntButton.setAttribute("aria-pressed", "false");
    if (huntText) huntText.textContent = words.start || "Trace a fault";
    report();
    locks();
    resize();
  }

  function probe(id) {
    var index = resting();
    if (!hunt || index < 0 || hunt.found[index] || hunt.checked[index][id]) return;
    var part = partOf(index, id);
    if (!part) return;
    var reading = part.name + ": " + part.reading + ".";
    hunt.probes += 1;
    if (levels[index].fault() === id) {
      hunt.found[index] = true;
      hunt.readings[index] = reading;
      hunt.open = Math.min(last, index + 1);
      if (index === last) {
        hunt.done = true;
        hunt.summary = true;
        buildChain();
      }
      locks();
      report();
      if (hunt.summary) {
        // the trace is over: the chain of causes is under the slider
        if (brief.scrollIntoView) brief.scrollIntoView({ block: "nearest", behavior: still() ? "auto" : "smooth" });
        againButton.focus({ preventScroll: true });
      } else {
        descendButton.focus({ preventScroll: true });
      }
    } else {
      hunt.checked[index][id] = true;
      hunt.missed[index] = reading + " " + (words.miss || "");
      report();
      refresh = 0;
    }
    wake();
  }

  // ── Listening ─────────────────────────────────────────────────────────────

  range.addEventListener("input", function () {
    var value = clamp(Number(range.value), 0, reach());
    if (!dragging) grabbed = pos;
    glide = null;
    dragging = true;
    started = true;
    pos = value;
    if (value !== Number(range.value)) range.value = String(value);
    fill();
    var near = Math.round(pos);
    if (near !== dest) {
      dest = near;
      tellModel(near);
      locks();
    }
    wake();
  });

  // letting go settles the view on the nearest layer
  range.addEventListener("change", function () {
    var to = Math.round(pos);
    // a short push from a screen reader's slider gesture still moves one layer
    if (dragging && to === Math.round(grabbed) && Math.abs(pos - grabbed) > 0.15) to += pos > grabbed ? 1 : -1;
    go(to, true);
  });

  range.addEventListener("keydown", function (event) {
    var by = { ArrowRight: 1, ArrowUp: 1, PageUp: 1, ArrowLeft: -1, ArrowDown: -1, PageDown: -1 }[event.key];
    var to = event.key === "Home" ? 0 : event.key === "End" ? last : by ? dest + by : null;
    if (to === null) return;
    event.preventDefault();
    go(to, true);
  });

  root.addEventListener("click", function (event) {
    var button = event.target.closest ? event.target.closest("button") : null;
    if (!button || !root.contains(button)) return;
    if (button.getAttribute("aria-disabled") === "true") return;
    if (button.hasAttribute("data-rs-step")) {
      go(dest + Number(button.getAttribute("data-rs-step")), true, true);
    } else if (button.hasAttribute("data-rs-level")) {
      go(ticks.indexOf(button), true, true);
    } else if (button === door) {
      doorOver = doorFocus = false;
      go(resting() + 1, true, true);
      // the door has just closed behind the visitor: keep the focus on the stage's controls
      range.focus({ preventScroll: true });
    } else if (button.classList.contains("rs-mark")) {
      // a click or a tap probes the part nearest to it; a key press, the part whose button has the focus
      var box = canvas.getBoundingClientRect();
      var under = event.detail ? partAt(event.clientX - box.left, event.clientY - box.top) : null;
      probe(under ? under.id : button.rsPart);
    } else if (button === pauseButton) {
      paused = !paused;
      pauseButton.setAttribute("aria-pressed", paused ? "true" : "false");
      if (pauseText) pauseText.textContent = paused ? "Play" : "Pause";
      var icon = pauseButton.querySelector(".icon");
      if (icon) {
        icon.classList.toggle("fa-pause", !paused);
        icon.classList.toggle("fa-play", paused);
      }
      wake();
    } else if (button === huntButton) {
      if (hunt) endHunt(); else startHunt();
    } else if (button === leaveButton) {
      endHunt();
      huntButton.focus({ preventScroll: true });
    } else if (button === againButton) {
      startHunt();
      huntButton.focus({ preventScroll: true });
    } else if (button === descendButton) {
      // the button is about to go: the focus waits on the slider, then moves to the parts of the next layer
      toParts = true;
      range.focus({ preventScroll: true });
      go(dest + 1, true, true);
    }
  });

  // arrow keys move among the parts on the stage
  marks.addEventListener("keydown", function (event) {
    var button = event.target.closest ? event.target.closest(".rs-mark") : null;
    if (!button || !/^Arrow/.test(event.key)) return;
    event.preventDefault();
    var next = neighbor(button, event.key);
    if (!next) return;
    button.tabIndex = -1;
    next.tabIndex = 0;
    next.focus({ preventScroll: true });
  });

  marks.addEventListener("focusin", function (event) {
    focused = event.target.classList.contains("rs-mark") ? event.target.rsPart : null;
    doorFocus = event.target === door;
    wake();
  });
  marks.addEventListener("focusout", function () {
    focused = null;
    doorFocus = false;
    wake();
  });
  marks.addEventListener("pointerover", function (event) {
    doorOver = event.target === door && event.pointerType !== "touch";
    wake();
  });
  marks.addEventListener("pointerout", function () {
    doorOver = false;
    wake();
  });

  function point(event) {
    var box = canvas.getBoundingClientRect();
    pointer.x = event.clientX - box.left;
    pointer.y = event.clientY - box.top;
    pointer.on = true;
    pointer.mouse = event.pointerType === "mouse";
    keys = false;
    wake();
  }
  stage.addEventListener("pointermove", point);
  stage.addEventListener("pointerdown", point);
  ["pointerleave", "pointercancel"].forEach(function (type) {
    stage.addEventListener(type, function () {
      pointer.on = false;
      wake();
    });
  });
  root.addEventListener("keydown", function () {
    keys = true;
  });

  // a layer chosen on the research model brings the scene to it
  document.addEventListener("rm:view", function (event) {
    var detail = event.detail || {};
    var index = -1;
    modelLayer = detail.kind === "layer" ? detail.id : "";
    layers.forEach(function (layer, n) {
      if (layer.id === modelLayer) index = n;
    });
    // a thrust chosen there marks the layers it works at along the slider
    var works = {};
    if (detail.kind === "thrust" && model) {
      Array.prototype.forEach.call(model.querySelectorAll(".rm-col"), function (column) {
        if (column.getAttribute("data-rm-thrust") !== detail.id) return;
        Array.prototype.forEach.call(column.querySelectorAll(".rm-slot[data-on]"), function (slot) {
          works[slot.getAttribute("data-rm-slot")] = true;
        });
      });
    }
    ticks.forEach(function (tick) {
      tick.classList.toggle("is-thrust", !!works[tick.getAttribute("data-rs-level")]);
    });
    if (index < 0 || index === dest || index > reach()) return;
    go(index, false);
  });

  // ── Start ─────────────────────────────────────────────────────────────────

  door = document.createElement("button");
  door.type = "button";
  door.className = "rs-door";
  door.hidden = true;
  marks.appendChild(door);

  readColors();
  warm(6);
  if (still()) {
    // a visitor who asked for less motion starts with the drawing at rest, and may set it going
    paused = true;
    pauseButton.setAttribute("aria-pressed", "true");
    if (pauseText) pauseText.textContent = "Play";
    var icon = pauseButton.querySelector(".icon");
    if (icon) {
      icon.classList.remove("fa-pause");
      icon.classList.add("fa-play");
    }
  }
  root.hidden = false;
  describe(0);
  fill();
  locks();
  resize();

  if ("ResizeObserver" in window) new ResizeObserver(resize).observe(stage);
  window.addEventListener("resize", resize);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      visible = entries.some(function (entry) { return entry.isIntersecting; });
      if (visible) wake();
    }).observe(stage);
  }
  document.addEventListener("visibilitychange", wake);
  if ("MutationObserver" in window) {
    new MutationObserver(function () {
      readColors();
      wake();
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(wake);
  window.addEventListener("load", function () {
    started = true;
    wake();
  });
})();
