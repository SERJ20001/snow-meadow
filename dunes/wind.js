(() => {
  const footer = document.getElementById("noir-dunes");
  const canvas = footer?.querySelector("canvas[data-dunes]");
  if (!canvas) return;
  const ctx = canvas.getContext("2d", { alpha: false });
  const background = document.createElement("canvas");
  const field = background.getContext("2d", { alpha: false });
  if (!ctx || !field) return;

  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  const tau = Math.PI * 2;
  const tones = ["#939088", "#c0b8a9", "#dcd4c3", "#f0e6ce"];
  const flecks = ["·", ".", "′", "–"];
  const brush = document.createElement("canvas");
  brush.width = 80;
  brush.height = 40;
  const mist = brush.getContext("2d");
  mist.scale(2, 1);
  const diffusion = mist.createRadialGradient(20, 20, 0, 20, 20, 20);
  diffusion.addColorStop(0, "rgba(199,189,168,0.14)");
  diffusion.addColorStop(0.45, "rgba(187,180,162,0.075)");
  diffusion.addColorStop(1, "rgba(168,162,149,0)");
  mist.fillStyle = diffusion;
  mist.fillRect(0, 0, 40, 40);

  let width = 0;
  let height = 0;
  let seed = 0;
  let profiles = [];
  let streams = [];
  let gusts = [];
  let time = 0;
  let frame = 0;
  let previousFrame = null;
  let visible = false;
  let pointer = null;

  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function crest(layer, x) {
    const samples = profiles[layer];
    const at = clamp(x / 3, 0, samples.length - 1);
    const left = Math.floor(at);
    return samples[left] + (samples[Math.min(left + 1, samples.length - 1)] - samples[left]) * (at - left);
  }

  function grains(count) {
    return Array.from({ length: count }, () => ({
      phase: random(), reach: 0.62 + 0.64 * random(), speed: 0.74 + 0.53 * random(),
      lift: random(), spread: random() - 0.5, saltates: random() < 0.28,
      ink: Math.floor(random() * tones.length), glint: random(),
    }));
  }

  function makeStream(layer, x, offset = 0, force = 0) {
    const depth = (layer + 1) / profiles.length;
    const scale = clamp(width / 980, 0.52, 1.18);
    const length = (86 + 131 * depth) * scale * (0.80 + random() * 0.38) * (1 + force * 0.48);
    const lift = (9 + 28 * depth) * (0.78 + 0.22 * scale) * (1 + force * 0.85);
    return {
      layer, x, offset, depth, length, lift, force, phase: random() * tau, age: 0,
      duration: 1.17 + depth * 0.44, travel: random() * 3, energy: 0.75,
      grains: grains(Math.round((22 + 49 * depth + force * 24) * (0.8 + 0.20 * scale))),
    };
  }

  function steadyStreams() {
    const result = [];
    profiles.forEach((_, layer) => {
      const sections = width < 600 ? (layer < 2 ? 1 : 2) : Math.min(4, Math.ceil(width / 600) + (layer % 2));
      for (let i = 0; i < sections; i++) {
        const left = width * (i + 0.025) / sections;
        const right = width * (i + 0.88) / sections;
        let best = left;
        let highest = Infinity;
        for (let x = left; x < right; x += 5) {
          const y = crest(layer, x);
          const score = y - (crest(layer, x + 20) - y) * 0.65;
          if (score < highest) {
            highest = score;
            best = x;
          }
        }
        result.push(makeStream(layer, best));
      }
    });
    return result;
  }

  function occluded(layer, x, y) {
    for (let front = layer + 1; front < profiles.length; front++) {
      if (y > crest(front, x)) return true;
    }
    return false;
  }

  function windFront(layer) {
    const depth = (layer + 1) / profiles.length;
    const span = clamp(width * (0.18 + depth * 0.12), 90, 370);
    const phase = (time / (9.5 - depth * 2.2) + 0.11 + layer * 0.29) % 1;
    return { x: phase * (width + 2 * span) - span, span };
  }

  function paintVeil(stream, origin, length, yAt) {
    const { layer, depth, energy, phase, lift, travel, force } = stream;
    if (depth < 0.49) return;
    for (let band = 0; band < 3; band++) {
      const flight = force ? stream.age / stream.duration - band * 0.05
        : (travel * 0.52 + phase / tau + band / 3) % 1;
      const head = flight * 1.45;
      const tail = Math.max(0, head - (0.43 + band * 0.038));
      const end = Math.min(1, head);
      if (end - tail < 0.02) continue;
      const reach = length * (1.08 + band * 0.12);
      const fade = ctx.createLinearGradient(origin + tail * reach, 0, origin + end * reach, 0);
      fade.addColorStop(0, "rgba(211,201,179,0)");
      fade.addColorStop(0.40, "rgba(211,201,179,0.65)");
      fade.addColorStop(0.72, "rgba(203,197,180,0.42)");
      fade.addColorStop(1, "rgba(199,191,173,0)");
      ctx.strokeStyle = fade;
      ctx.beginPath();
      let connected = false;
      for (let i = 0; i <= 16; i++) {
        const p = tail + (end - tail) * i / 16;
        const x = origin + p * reach;
        const arc = Math.sin(Math.PI * p);
        const curl = Math.sin(p * 8.4 + phase - time * 0.7 + band * 0.38) * p * arc;
        const y = yAt(x, p) - lift * energy * (arc * (0.99 + band * 0.18) + curl * 0.56);
        if (occluded(layer, x, y)) {
          connected = false;
        } else {
          if (connected) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
          connected = true;
        }
      }
      const opacity = Math.sin((tail + end) * Math.PI / 2) * Math.min(1, energy) * depth;
      ctx.lineWidth = 3.2 + depth * 3;
      ctx.globalAlpha = opacity * 0.115;
      ctx.stroke();
      ctx.lineWidth = 0.6 + depth * 0.6;
      ctx.globalAlpha = opacity * 0.35;
      ctx.stroke();
    }
  }

  function paintStream(stream) {
    const { layer, offset, depth, lift, energy, force } = stream;
    const origin = stream.x + (force ? 0 : Math.sin(time * 0.41 + stream.phase) * 7);
    const heel = crest(layer, origin) + offset;
    const length = stream.length * (0.80 + 0.26 * energy);
    const yAt = (x, p) => {
      const easing = p * (2 - p);
      return heel + (crest(layer, x) + offset - heel) * easing;
    };
    paintVeil(stream, origin, length, yAt);
    for (let i = 0; i < 4; i++) {
      const p = force ? (stream.age / stream.duration - i * 0.07) : (stream.travel * 0.49 + i * 0.25) % 1;
      if (p <= 0 || p >= 1) continue;
      const arc = Math.sin(Math.PI * p);
      const x = origin + length * p;
      const y = yAt(x, p) - lift * energy * arc * (0.33 + i * 0.10);
      if (occluded(layer, x, y)) continue;
      const breadth = 12 + length * (0.11 + p * 0.24);
      const thickness = 2 + lift * (0.12 + p * 0.47);
      ctx.globalAlpha = Math.min(1, arc * energy * (0.40 + 0.45 * depth));
      ctx.drawImage(brush, x - breadth * 0.5, y - thickness * 0.5, breadth, thickness);
    }
    ctx.font = (depth > 0.6 ? 7 : 5) + 'px ui-monospace, Menlo, Consolas, monospace';
    for (const grain of stream.grains) {
      const p = force ? stream.age * grain.speed / stream.duration - grain.phase * 0.32
        : (stream.travel * grain.speed + grain.phase) % 1;
      if (p <= 0 || p >= 1) continue;
      const arc = Math.sin(Math.PI * p);
      const x = origin + length * p * grain.reach + grain.spread * (8 + 10 * p);
      if (x < -5 || x > width + 5) continue;
      const filament = grain.lift < 0.55 ? 0.56 : 0.97;
      const hop = grain.saltates ? Math.abs(Math.sin(p * Math.PI * (2 + grain.lift))) * 0.22 : filament + grain.spread * 0.32;
      const curl = Math.sin(p * 8.2 + stream.phase + grain.lift * 1.7 - time * 0.74) * p * arc;
      const y = yAt(x, p) - lift * energy * (arc * hop + curl * 0.45) + grain.spread * (3 + 9 * p);
      if (occluded(layer, x, y)) continue;
      ctx.globalAlpha = Math.min(0.92, arc * (0.36 + grain.glint * 0.64) * (0.63 + depth * 0.50) * energy);
      ctx.fillStyle = tones[grain.ink];
      if (grain.glint > 0.90) {
        ctx.fillText(flecks[grain.ink], x, y);
      } else {
        const streak = (0.52 + grain.glint * (grain.saltates ? 1.6 : 3.2)) * (0.70 + depth * 0.64);
        ctx.fillRect(x, y, streak, 0.42 + depth * 0.50);
      }
    }
  }

  function draw() {
    if (!width || !height) return;
    ctx.drawImage(background, 0, 0, width, height);
    for (const stream of streams) paintStream(stream);
    for (const gust of gusts) paintStream(gust);
    ctx.globalAlpha = 1;
  }

  function tick(stamp) {
    if (previousFrame === null) previousFrame = stamp;
    if (stamp - previousFrame >= 1000 / 36) {
      const dt = Math.min(0.08, (stamp - previousFrame) / 1000);
      previousFrame = stamp;
      time += dt;
      for (const stream of streams) {
        const front = windFront(stream.layer);
        const distance = (stream.x - front.x) / front.span;
        const surge = Math.exp(-2.4 * distance * distance);
        stream.energy = 0.80 + surge * 1.12 + Math.sin(time * 1.49 + stream.phase) * 0.16;
        stream.travel += dt * (0.31 + 0.33 * stream.energy);
      }
      for (const gust of gusts) gust.age += dt;
      gusts = gusts.filter(gust => gust.age < gust.duration * 1.8);
      draw();
    }
    frame = requestAnimationFrame(tick);
  }

  function playback() {
    cancelAnimationFrame(frame);
    previousFrame = null;
    canvas.tabIndex = motion.matches ? -1 : 0;
    canvas.setAttribute("role", motion.matches ? "img" : "button");
    canvas.setAttribute("aria-label", motion.matches ? "Серебристый песок над гребнями тёмных барханов."
      : "Ветер сдувает песок с гребней барханов. Проведите по песку или нажмите пробел, чтобы усилить порыв.");
    if (motion.matches) {
      gusts = [];
      draw();
    } else if (visible && !document.hidden) frame = requestAnimationFrame(tick);
  }

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const pixels = Math.round(bounds.width * ratio);
    if (!bounds.width || !bounds.height || (width === bounds.width && height === bounds.height && canvas.width === pixels)) return;
    width = bounds.width;
    height = bounds.height;
    canvas.width = background.width = pixels;
    canvas.height = background.height = Math.round(height * ratio);
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    field.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    const terrain = window.createDuneTerrain(width, height);
    terrain.draw(field);
    profiles = Array.from({ length: terrain.layerCount }, (_, layer) =>
      Float32Array.from({ length: Math.ceil(width / 3) + 1 }, (_, i) => terrain.heightAt(layer, i * 3)));
    seed = 51891;
    streams = steadyStreams();
    gusts = [];
    pointer = null;
    draw();
  }

  function blow(x, y, force) {
    if (motion.matches || !profiles.length) return;
    let nearest = 0;
    for (let layer = 1; layer < profiles.length; layer++) {
      if (Math.abs(y - crest(layer, x)) < Math.abs(y - crest(nearest, x))) nearest = layer;
    }
    const offset = clamp(y - crest(nearest, x), 0, height * 0.16);
    const gust = makeStream(nearest, x, offset, force);
    gust.energy = 1 + force * 0.38;
    gust.age = 0.14;
    gusts.push(gust);
    if (gusts.length > 8) gusts.shift();
  }

  function sweep(event) {
    if (motion.matches || (event.pointerType !== "mouse" && event.type === "pointermove" && !event.buttons)) return;
    const bounds = canvas.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    const tap = event.type === "pointerdown";
    if (!tap && pointer) {
      const distance = Math.hypot(x - pointer.x, y - pointer.y);
      if (distance < 7 || (event.timeStamp - pointer.stamp < 75 && distance < 26)) return;
    }
    if (tap || pointer) blow(x, y, tap ? 1 : 0.82);
    pointer = { x, y, stamp: event.timeStamp };
  }

  canvas.addEventListener("pointermove", sweep);
  canvas.addEventListener("pointerdown", sweep);
  for (const name of ["pointerleave", "pointerup", "pointercancel"]) {
    canvas.addEventListener(name, () => { pointer = null; });
  }
  canvas.addEventListener("keydown", event => {
    if (event.key !== " " && event.key !== "Enter") return;
    event.preventDefault();
    if (!event.repeat) blow(width * 0.42, height * 0.62, 1.1);
  });
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    playback();
  }).observe(canvas);
  motion.addEventListener("change", playback);
  document.addEventListener("visibilitychange", playback);
  resize();
  playback();
})();
