(() => {
  const root = document.getElementById("snow-meadow");
  const canvas = root?.querySelector("canvas[data-snow]");
  if (!canvas) return;
  const ctx = canvas.getContext("2d", { alpha: false });
  const field = document.createElement("canvas");
  const fieldContext = field.getContext("2d", { alpha: false });
  if (!ctx || !fieldContext) return;

  const night = Boolean(root.closest('[data-snow-theme="dark"]'));
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const font = 'ui-monospace, Menlo, Consolas, "Courier New", monospace';
  const glyphs = [".", "'", "+", "*"];
  const flakeColors = night
    ? ["#a6b4c7", "#c3cedd", "#dbe6f3", "#f1f5fc"]
    : ["#9da9b5", "#a4b0bf", "#b1bcc9", "#b5c0cd"];
  const powderColors = night ? ["#c5d1e3", "#eff5ff"] : ["#96a4b4", "#b1bcc6"];
  const tau = Math.PI * 2;
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const smooth = value => {
    const t = clamp(value, 0, 1);
    return t * t * (3 - 2 * t);
  };
  let seed = 135941;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  let width = 0;
  let height = 0;
  let ratio = 1;
  let birds = [];
  let flakes = [];
  let powder = [];
  let time = 0;
  let pointer = null;
  let visible = false;
  let frame = 0;
  let lastFrame = null;

  function makeBirds() {
    const arrangement = width < 360
      ? [[0.26, 0.59, 0.90, 1], [0.70, 0.73, 1.08, -1]]
      : width < 540
      ? [[0.19, 0.61, 0.78, 1], [0.51, 0.71, 1.02, -1], [0.82, 0.57, 0.73, -1]]
      : width < 920
        ? [[0.16, 0.70, 0.99, 1], [0.39, 0.57, 0.77, 1], [0.59, 0.75, 1.07, -1], [0.83, 0.60, 0.83, -1]]
        : [[0.16, 0.70, 0.96, 1], [0.36, 0.55, 0.78, 1], [0.46, 0.65, 0.98, -1],
          [0.68, 0.77, 1.10, 1], [0.84, 0.58, 0.81, -1]];
    const scale = clamp(width * 0.076, width < 540 ? 50 : 44, 67);
    return arrangement.map(([nx, ny, weight, face], index) => {
      const home = { x: width * nx, y: height * ny, size: scale * weight, face };
      return {
        ...home, home, index, phase: 0.16 + index * 1.08, state: "feeding", peck: 0,
        flight: 0, tilt: 0, wing: 0, launchAt: Infinity, safeAfter: 0, trip: 0,
      };
    });
  }

  function peckAt(beat, start, duration) {
    const progress = (beat - start) / duration;
    if (progress < 0 || progress >= 1) return 0;
    return smooth(progress / 0.42) * (1 - smooth((progress - 0.58) / 0.42));
  }

  function updateBird(bird) {
    const home = bird.home;
    if (bird.state === "feeding") {
      const beat = (time + bird.phase) % (2.75 + 0.27 * bird.index);
      bird.peck = Math.max(peckAt(beat, 0.12, 0.48), peckAt(beat, 0.92, 0.38));
      bird.x = home.x;
      bird.y = home.y;
      bird.tilt = 0;
      bird.face = home.face;
    }
    if (time >= bird.launchAt) {
      bird.launchAt = Infinity;
      bird.state = "leaving";
      bird.started = time;
      bird.duration = 1.22 + 0.14 * bird.index;
      bird.startX = bird.x;
      bird.startY = bird.y;
      bird.endX = bird.x + bird.escape * clamp(width * 0.33, 100, 350);
      bird.endY = -bird.size * 1.15;
      bird.face = bird.escape;
      bird.peck = 0;
      bird.trip++;
    }
    if (bird.state === "away") {
      if (time < bird.safeAfter) return;
      bird.state = "returning";
      bird.started = time;
      bird.duration = 2.05 + 0.12 * bird.index;
      bird.startX = home.x - home.face * clamp(width * (0.32 + 0.04 * Math.sin(bird.trip)), 115, 340);
      bird.startY = -bird.size;
      bird.endX = home.x;
      bird.endY = home.y;
      bird.face = home.face;
    }
    if (bird.state !== "returning" && bird.state !== "leaving") return;
    const returning = bird.state === "returning";
    const p = clamp((time - bird.started) / bird.duration, 0, 1);
    const travel = returning ? 1 - (1 - p) ** 1.65 : p * (1.33 - 0.33 * p);
    const arc = Math.sin(p * Math.PI);
    bird.flight = returning ? 1 - smooth((p - 0.76) / 0.24) : 0.17 + 0.83 * smooth(p / 0.15);
    bird.x = bird.startX + (bird.endX - bird.startX) * travel;
    bird.y = bird.startY + (bird.endY - bird.startY) * travel
      - arc * (returning ? 0.045 : 0.12) * height
      + Math.sin(p * tau * 1.6 + bird.phase) * arc * bird.size * 0.12;
    bird.wing = Math.sin(time * tau * (returning && p > 0.6 ? 3.6 : 5.3) + bird.phase);
    bird.tilt = bird.face * bird.flight * (returning ? 0.09 + 0.06 * arc : -0.19 - 0.10 * arc);
    if (p < 1) return;
    if (returning) {
      bird.state = "feeding";
      bird.flight = 0;
      bird.phase = bird.index * 0.23 - time;
      bird.x = home.x;
      bird.y = home.y;
      bird.tilt = 0;
    } else {
      bird.state = "away";
    }
  }

  function snowflake(initial = false) {
    const depth = 0.09 + random() * 0.91;
    const ground = height * (0.38 + depth * 0.53 + random() * 0.055);
    const size = Math.floor(3.5 + depth * 6.8 + random() * 1.8);
    const shape = random();
    return {
      x: random() * (width + 48) - 24, y: initial ? random() * ground : -2 - random() * 16,
      ground, depth, size, vx: 0, vy: 0, landed: null, phase: random() * tau,
      glyph: shape < 0.48 ? 0 : shape < 0.64 ? 1 : shape < 0.88 ? 2 : 3,
    };
  }

  function updateSnow(dt) {
    for (let i = 0; i < flakes.length; i++) {
      const flake = flakes[i];
      if (flake.landed !== null) {
        if (time - flake.landed > 0.35) flakes[i] = snowflake();
        continue;
      }
      flake.x += (3 + 5 * flake.depth + 6 * Math.sin(time * 0.72 + flake.phase)
        + 2 * Math.sin(time * 1.58 + flake.y * 0.03) + flake.vx) * dt;
      flake.y += (12 + 24 * flake.depth + flake.vy) * dt;
      const drag = Math.exp(-2.9 * dt);
      flake.vx *= drag;
      flake.vy *= drag;
      if (flake.x > width + 15) flake.x = -10;
      if (flake.x < -16) flake.x = width + 11;
      if (flake.y >= flake.ground) {
        flake.y = flake.ground;
        flake.landed = time;
      }
    }
    for (const grain of powder) {
      grain.x += grain.vx * dt;
      grain.y += grain.vy * dt;
      grain.vx *= Math.exp(-1.65 * dt);
      grain.vy += 133 * dt;
    }
    powder = powder.filter(grain => time - grain.born < grain.life && grain.y < grain.floor);
  }

  function drawFlakes(front) {
    for (const flake of flakes) {
      if ((flake.depth > 0.64) !== front) continue;
      const fade = flake.landed === null ? 1 : 1 - smooth((time - flake.landed) / 0.35);
      ctx.globalAlpha = (0.37 + 0.55 * flake.depth) * fade;
      ctx.fillStyle = flakeColors[flake.glyph];
      ctx.font = '500 ' + flake.size + 'px ' + font;
      ctx.fillText(glyphs[flake.glyph], flake.x, flake.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawContactShadow(bird) {
    const proximity = 1 - smooth(Math.abs(bird.y - bird.home.y) / bird.size);
    if (!proximity || bird.state === "away") return;
    ctx.save();
    ctx.translate(bird.x - bird.home.face * bird.size * 0.06, bird.home.y + 1.2);
    ctx.globalAlpha = proximity;
    if (night) {
      ctx.font = '600 ' + Math.max(4, bird.size * 0.103) + 'px ' + font;
      ctx.fillStyle = "#0c121b";
      ctx.fillText(".:-=-:.", 0, 0);
      ctx.restore();
      return;
    }
    ctx.scale(bird.size * 0.38, bird.size * 0.062);
    const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    shadow.addColorStop(0, "rgba(89, 105, 127, 0.19)");
    shadow.addColorStop(1, "rgba(89, 105, 127, 0)");
    ctx.fillStyle = shadow;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }

  function draw() {
    if (!width || !height) return;
    ctx.drawImage(field, 0, 0, width, height);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    drawFlakes(false);
    for (const bird of birds) {
      drawContactShadow(bird);
      const { x, y, size, face } = bird.home;
      const berryX = x + face * size * 0.42;
      const berryY = y - size * 0.015;
      const contact = bird.state === "feeding" ? bird.peck : 0;
      ctx.font = '700 ' + Math.max(4, size * 0.105) + 'px ' + font;
      ctx.fillStyle = night ? "#ef746f" : "#9e3940";
      ctx.fillText("@", berryX + contact * face * 0.9, berryY + contact * 0.8);
    }
    for (const bird of birds) {
      if (bird.state !== "away") window.drawBullfinch(ctx, bird, night);
    }
    drawFlakes(true);
    for (const grain of powder) {
      ctx.globalAlpha = (1 - smooth((time - grain.born) / grain.life)) * 0.94;
      ctx.fillStyle = grain.color;
      ctx.font = '600 ' + grain.size + 'px ' + font;
      ctx.fillText(grain.glyph, grain.x, grain.y);
    }
    ctx.globalAlpha = 1;
  }

  function tick(stamp) {
    if (lastFrame === null) lastFrame = stamp;
    const elapsed = stamp - lastFrame;
    if (elapsed >= 1000 / 36) {
      const dt = Math.min(elapsed / 1000, 0.07);
      lastFrame = stamp;
      time += dt;
      for (const bird of birds) updateBird(bird);
      updateSnow(dt);
      draw();
    }
    frame = requestAnimationFrame(tick);
  }

  function playback() {
    cancelAnimationFrame(frame);
    lastFrame = null;
    canvas.tabIndex = motion.matches ? -1 : 0;
    canvas.setAttribute("role", motion.matches ? "img" : "button");
    if (visible && !document.hidden && !motion.matches) frame = requestAnimationFrame(tick);
    if (motion.matches) {
      for (const bird of birds) {
        Object.assign(bird, bird.home, { state: "feeding", launchAt: Infinity, peck: 0, flight: 0, tilt: 0 });
        updateBird(bird);
      }
      powder = [];
      draw();
    }
  }

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    const nextRatio = Math.min(2, window.devicePixelRatio || 1);
    if (width === bounds.width && height === bounds.height && ratio === nextRatio) return;
    width = bounds.width;
    height = bounds.height;
    ratio = nextRatio;
    if (!width || !height) return;
    canvas.width = field.width = Math.round(width * ratio);
    canvas.height = field.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    fieldContext.setTransform(ratio, 0, 0, ratio, 0, 0);
    birds = makeBirds();
    window.drawSnowfield(fieldContext, width, height, birds.map(bird => bird.home), night);
    seed = 135941;
    flakes = Array.from({ length: Math.round(width * height / 2750) + 19 }, () => snowflake(true));
    powder = [];
    pointer = null;
    for (const bird of birds) updateBird(bird);
    draw();
  }

  function disturb(x, y, fromX, fromY, tap) {
    if (motion.matches) return;
    const dx = x - fromX;
    const dy = y - fromY;
    const lengthSquared = dx * dx + dy * dy;
    const travel = Math.sqrt(lengthSquared);
    if (!tap && travel < 3) return;
    const radius = clamp(width * 0.13, 62, 115);
    for (const flake of flakes) {
      const t = lengthSquared ? clamp(((flake.x - fromX) * dx + (flake.y - fromY) * dy) / lengthSquared, 0, 1) : 1;
      const rx = flake.x - (fromX + t * dx);
      const ry = flake.y - (fromY + t * dy);
      const distance = Math.hypot(rx, ry);
      if (distance >= radius) continue;
      const force = (1 - distance / radius) * (tap ? 135 : 85 + Math.min(travel, 48));
      const divisor = Math.max(1, distance);
      flake.vx = clamp(flake.vx + rx / divisor * force + clamp(dx, -34, 34) * 1.6, -240, 240);
      flake.vy = clamp(flake.vy + ry / divisor * force - 21, -190, 150);
      flake.landed = null;
    }
    if (y > height * 0.36 && y < height * 0.96) {
      const count = Math.min(18, tap ? 14 : 4 + Math.floor(travel * 0.19));
      for (let i = 0; i < count; i++) {
        const fraction = random();
        const px = x - dx * fraction + (random() - 0.5) * 22;
        const py = y - dy * fraction + (random() - 0.5) * 8;
        powder.push({
          x: px, y: py, born: time, floor: py + 1.5, life: 0.7 + random() * 0.8,
          vx: (random() - 0.5) * 148 + clamp(dx, -45, 45) * 1.6,
          vy: -32 - random() * 78, size: Math.round(4 + random() * 6),
          color: powderColors[random() > 0.4 ? 0 : 1], glyph: random() > 0.55 ? "+" : ".",
        });
      }
      if (powder.length > 180) powder.splice(0, powder.length - 180);
    }
    if (y < 0.30 * height && !tap) return;
    for (const bird of birds) {
      const distance = Math.hypot(x - bird.x, y - bird.y);
      const delay = 0.035 + Math.min(0.75, distance / Math.max(width, 440) * 0.9) + bird.index * 0.022;
      bird.safeAfter = Math.max(bird.safeAfter, time + 3.55 + bird.index * 0.32 + delay);
      if (bird.state === "leaving" || bird.state === "away") continue;
      const launch = time + delay;
      if (launch < bird.launchAt) {
        bird.launchAt = launch;
        bird.escape = Math.abs(bird.x - x) > 7 ? Math.sign(bird.x - x) : bird.home.face;
      }
    }
  }

  function brush(event) {
    const bounds = canvas.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    const tap = event.type === "pointerdown";
    if (!tap && event.pointerType !== "mouse" && !event.buttons) return;
    if (!tap && pointer && event.timeStamp - pointer.stamp < 30) return;
    const previous = tap || !pointer || pointer.id !== event.pointerId ? { x, y } : pointer;
    if (!tap && pointer && Math.hypot(x - previous.x, y - previous.y) < 3) return;
    disturb(x, y, previous.x, previous.y, tap);
    pointer = { x, y, stamp: event.timeStamp, id: event.pointerId };
  }

  canvas.addEventListener("pointermove", brush);
  canvas.addEventListener("pointerdown", brush);
  for (const name of ["pointerleave", "pointerup", "pointercancel"]) {
    canvas.addEventListener(name, () => { pointer = null; });
  }
  canvas.addEventListener("keydown", event => {
    if (event.key !== " " && event.key !== "Enter") return;
    event.preventDefault();
    if (!event.repeat) disturb(width * 0.5, height * 0.66, width * 0.5, height * 0.66, true);
  });
  motion.addEventListener("change", playback);
  document.addEventListener("visibilitychange", playback);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    playback();
  }).observe(canvas);
  new ResizeObserver(resize).observe(canvas);
  resize();
  playback();
})();
