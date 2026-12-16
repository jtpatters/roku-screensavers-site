// Living pictures on the web page: the screensavers' scenes, animated in the browser the same
// way the screensaver animates them on the Roku (and as prototypes/living/index.html previews
// them): a still with flame loops, flickering glow, twinkles, sparks, firework bursts and
// falling snow or confetti on top, slowly zooming.
//
// Markup: <div class="living" data-scene="evening"><img src="img/evening.jpg" alt="..."></div>
// The <img> is the scene's still, shown until the animation is loaded and kept as is for
// visitors who ask for reduced motion. Scenes load when they scroll near the screen and only
// animate while visible. Scene data: living/scenes.js (tools/make_site.py).
(function () {
  "use strict";
  if (!window.LIVING || !window.requestAnimationFrame) return;
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var W = 1920, H = 1080, ASSETS = "living/", SHARED = LIVING.shared;
  var SNOW = {    // [image, fall px/s, sway px, opacity] per layer (LivingScene.brs addSnow)
    heavy: [["snow_far.png", 55, 18, 1.0], ["snow_mid.png", 110, 30, 0.95], ["snow_near.png", 210, 55, 0.9]],
    light: [["snow_far.png", 35, 14, 0.7], ["snow_mid.png", 70, 24, 0.6], ["snow_near.png", 130, 40, 0.5]],
    dust: [["snow_far.png", 14, 45, 0.75], ["snow_mid.png", 24, 70, 0.45]],
    blizzard: [["snow_far.png", 90, 30, 1.0], ["snow_mid.png", 170, 50, 0.95], ["snow_near.png", 300, 80, 0.8]],
    crystals: [["snow_far.png", 30, 12, 0.5], ["snow_crystals_far.png", 45, 22, 0.9], ["snow_crystals_near.png", 85, 45, 0.85]],
    // a 5th element `true`: a mirrored copy of the layer at another speed, for more confetti
    confetti: [["confetti_far.png", 30, 24, 0.9], ["confetti_far.png", 41, 32, 0.85, true], ["confetti_mid.png", 52, 46, 0.95],
               ["confetti_mid.png", 63, 54, 0.9, true], ["confetti_mid2.png", 76, 62, 0.95], ["confetti_near.png", 108, 90, 1.0]]
  };
  var rnd = function (a, b) { return a + Math.random() * (b - a); };
  function el(tag, cls, parent) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (parent) parent.appendChild(e);
    return e;
  }
  function place(e, x, y, w, h) {
    e.style.left = x + "px"; e.style.top = y + "px";
    if (w !== undefined) { e.style.width = w + "px"; e.style.height = h + "px"; }
  }

  function build(box, sc) {
    var stage = el("div", "living-stage", box);
    var drift = el("div", "living-drift", stage);
    var still = el("img", "", drift);
    still.alt = ""; still.width = W; still.height = H;
    var p = { box: box, stage: stage, drift: drift, sc: sc, flip: [], glows: [], tw: [], sparks: [], waves: [], snow: [], t0: null };

    sc.flipbooks.forEach(function (fb) {
      // Each frame is drawn into a canvas the size of one frame, scaled up to the box. (Sliding
      // a whole sprite sheet behind a clip put each frame at a different sub-pixel offset, so
      // the box's edge flickered as a thin line.) The frames' borders are the still, feathered
      // in, so the canvas's edge also fades out over a few pixels to hide it entirely.
      var c = el("canvas", "living-flip", drift);
      c.width = fb.fw; c.height = fb.fh;
      place(c, fb.x, fb.y, fb.w, fb.h);
      var sheet = new Image();
      sheet.src = ASSETS + fb.sheet;
      p.flip.push({ fb: fb, c: c, ctx: c.getContext("2d"), sheet: sheet, i: -1 });
    });
    sc.glows.forEach(function (g) {
      var d = el("div", "living-glow", drift), c = g.color.join(",");
      place(d, g.x - g.r, g.y - g.r, 2 * g.r, 2 * g.r);
      d.style.background = "radial-gradient(circle, rgba(" + c + "," + g.strength + ") 0%, rgba(" + c + "," +
        (g.strength * 0.4).toFixed(3) + ") 35%, rgba(" + c + ",0) 70%)";
      p.glows.push({ d: d, keys: g.keys, rate: g.rate || 15 });
    });
    sc.twinkles.forEach(function (t) {
      var s = t.s || rnd(18, 40), e = el("img", "", drift);
      e.alt = ""; e.src = ASSETS + SHARED.glint; e.style.opacity = 0;
      place(e, t.x - s / 2, t.y - s / 2, s, s);
      p.tw.push({ e: e, period: rnd(1.6, 4.5), phase: rnd(0, 10), peak: rnd(0.35, 0.95) });
    });
    (sc.bursts || []).forEach(function (b) {   // firework waves: one picture each (LivingScene.brs addBursts)
      for (var j = 0; j < b.waves; j++) {
        var im = b.images[j % b.images.length], e = el("img", "", drift);
        e.alt = ""; e.src = ASSETS + im.image; e.style.opacity = 0;
        place(e, 0, 0, im.box[2], im.box[3]);
        e.style.transformOrigin = (b.at[0] - im.box[0]) + "px " + (b.at[1] - im.box[1]) + "px";
        p.waves.push({ e: e, b: b, x0: im.box[0], y0: im.box[1], phase: j / b.waves });
      }
    });
    if (sc.sparks) {
      for (var i = 0; i < sc.sparks.n; i++) {
        var e = el("img", "", drift);
        e.alt = ""; e.src = ASSETS + SHARED.ember; e.style.opacity = 0;
        p.sparks.push({ e: e, cfg: sc.sparks });
      }
    }
    if (sc.snow) {
      SNOW[sc.snow].forEach(function (L) {
        var layer = el("div", "living-snow", stage);
        layer.style.opacity = L[3];
        for (var k = 0; k < 2; k++) {
          var s = el("img", "", layer);
          s.alt = ""; s.src = ASSETS + L[0]; s.style.top = k * H + "px";
        }
        p.snow.push({ layer: layer, speed: L[1], sway: L[2], mirror: !!L[4] });
      });
    }
    // Fade the animation in over the static picture once the still has loaded.
    still.onload = function () { stage.classList.add("on"); };
    still.src = ASSETS + sc.still;
    fit(p);
    return p;
  }

  function fit(p) {
    p.stage.style.transform = "scale(" + p.box.clientWidth / W + ")";
  }

  function respawn(s, t, first) {
    var c = s.cfg, a = c.area;
    var r = function (k, lo, hi) { return c[k] ? rnd(c[k][0], c[k][1]) : rnd(lo, hi); };
    s.dur = r("dur", 2.2, 4.5);
    s.t0 = first ? t - rnd(0, s.dur) : t;     // start part-way, not all together
    s.x = a[0] + rnd(0, a[2]); s.y = a[1] + rnd(0, a[3]);
    s.rise = r("rise", 220, 520); s.sway = r("sway", 10, 40); s.freq = rnd(0.6, 1.6); s.size = r("size", 5, 13);
    s.e.style.width = s.e.style.height = s.size + "px";
  }

  function animate(p, t) {
    if (p.t0 === null) p.t0 = t;
    // Slow zoom in and out with a gentle pan, on the screensaver's 2-minute cycle.
    var w = 0.5 - 0.5 * Math.cos(2 * Math.PI * (t - p.t0) / 120), z = 1 + p.sc.zoom * w, pan = p.sc.pan || [-20, -10];
    p.drift.style.transform = "translate(" + (pan[0] * w) + "px," + (pan[1] * w) + "px) scale(" + z + ")";
    p.flip.forEach(function (f) {
      var fb = f.fb, pad = fb.pad || 0, i = Math.floor(t * fb.fps) % fb.frames;
      if (i === f.i || !f.sheet.complete || !f.sheet.naturalWidth) return;
      f.i = i;
      var x = (i % fb.cols) * (fb.fw + 2 * pad) + pad, y = Math.floor(i / fb.cols) * (fb.fh + 2 * pad) + pad;
      f.ctx.drawImage(f.sheet, x, y, fb.fw, fb.fh, 0, 0, fb.fw, fb.fh);
    });
    p.glows.forEach(function (g) {
      var n = g.keys.length - 1, u = (t * g.rate) % n, i = Math.floor(u), f = u - i;
      g.d.style.opacity = (g.keys[i] * (1 - f) + g.keys[i + 1] * f).toFixed(3);
    });
    p.tw.forEach(function (w) {
      var s = Math.max(0, Math.sin((t + w.phase) * 2 * Math.PI / w.period));
      w.e.style.opacity = (0.06 + w.peak * s * s * s).toFixed(3);
    });
    p.waves.forEach(function (w) {   // out fast from the core, slowing, sinking a little, fading
      var b = w.b, s = (t / b.dur + w.phase) % 1, life = Math.min(1, s / b.on);
      var f = Math.max(0.02, 1 - Math.pow(1 - life, 2.5));
      w.e.style.transform = "translate(" + w.x0 + "px," + (w.y0 + b.drop * life * life) + "px) scale(" + f + ")";
      w.e.style.opacity = (s >= b.on ? 0 : life < 0.35 ? Math.pow(life / 0.35, 1.5) : life > 0.7 ? (1 - life) / 0.3 : 1).toFixed(3);
    });
    p.sparks.forEach(function (s) {
      if (s.dur === undefined || t - s.t0 > s.dur) respawn(s, t, s.dur === undefined);
      var u = (t - s.t0) / s.dur;
      var x = s.x + s.sway * Math.sin((t - s.t0) * s.freq * 2 * Math.PI), y = s.y - s.rise * u;
      s.e.style.transform = "translate(" + (x - s.size / 2) + "px," + (y - s.size / 2) + "px)";
      s.e.style.opacity = (Math.min(1, u * 6) * Math.pow(1 - u, 0.7)).toFixed(3);
    });
    p.snow.forEach(function (L, i) {
      var y = (t * L.speed) % H - H, x = L.sway * Math.sin(t * (0.35 + 0.17 * i));
      L.layer.style.transform = "translate(" + x + "px," + y + "px)" +
        (L.mirror ? " translateX(960px) scaleX(-1) translateX(-960px)" : "");
    });
  }

  var players = [], visible = new Set();
  var boxes = [].slice.call(document.querySelectorAll(".living[data-scene]"));
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      var box = en.target;
      if (en.isIntersecting) {
        if (!box._living) {
          var sc = LIVING.scenes[box.getAttribute("data-scene")];
          if (!sc) return;
          box._living = build(box, sc);
          players.push(box._living);
        }
        visible.add(box._living);
      } else if (box._living) {
        visible.delete(box._living);
      }
    });
  }, { rootMargin: "200px 0px" });
  boxes.forEach(function (b) { io.observe(b); });
  addEventListener("resize", function () { players.forEach(fit); });

  function frame(ms) {
    var t = ms / 1000;
    visible.forEach(function (p) { animate(p, t); });
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
