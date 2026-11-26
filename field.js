(() => {
  const mono = 'ui-monospace, Menlo, Consolas, "Courier New", monospace';

  const daylight = {
    background: "#fff",
    bankRgb: [128, 147, 171],
    hatching: "85, 103, 126",
    edge: "255, 255, 255",
    branch: ["#a4a8ac", "#7e7977", "#b4bac0", "#888683"],
    twig: ["#777477", "#8a7b78", "#827c77", "#99928a"],
    grass: ["#c0c3c4", "#a3a09a"],
    bud: "#817971",
    snowTip: "#f8fafb",
    foot: "#c5cbd0",
    stalk: "#78635e",
    berries: ["#944348", "#a84746", "#c5524b", "#ad3d3c", "#bf4f48"],
    looseBerry: "#b1534f",
  };
  const moonlight = {
    background: "#000",
    branch: ["#9ba6b0", "#b8bdc2", "#abb8c2", "#c9cdd0"],
    twig: ["#b6bcc0", "#aba6a7", "#c4bdbb", "#ccc7c3"],
    grass: ["#8995a4", "#abaeae"],
    bud: "#b4a7a1",
    snowTip: "#e1eaf5",
    foot: "#a5b6c9",
    stalk: "#ab8c86",
    berries: ["#cb5e60", "#dd6863", "#ee8075", "#d95b59", "#eb756e"],
    looseBerry: "#e46a65",
  };

  function crestProfile(floor, rise, seed, random) {
    const angle = (random() - 0.5) * rise * 0.9;
    const bend = 0.13 + random() * 0.21;
    return u => {
      const mound = 1 - u * u;
      return floor + u * angle - rise * mound * (1 + bend * Math.sin(3.2 * u + seed));
    };
  }

  function smoothStep(from, to, value) {
    const unit = Math.min(1, Math.max(0, (value - from) / (to - from)));
    return unit * unit * (3 - 2 * unit);
  }

  function moonlitGround(ctx, width, height, hills, drawGrain) {
    const drifts = hills.map(([center, floor, span, rise, seed, strength]) => ({
      center, span, rise, strength, crest: crestProfile(floor, rise, seed, noise(seed)),
    }));
    const tones = Array.from({ length: 48 }, (_, i) => {
      const t = i / 47;
      return `rgb(${Math.round(38 + 178 * t)} ${Math.round(45 + 181 * t)} ${Math.round(56 + 181 * t)})`;
    });
    const glyphs = [".", ".", "'", ":", ";", "+", "x", "o", "%", "#", "@"];
    const random = noise(8776);
    const compact = width < 640;
    let line = 0;
    for (let y = height * 0.36; y < height * 0.991;) {
      const depth = y / height;
      const distance = Math.max(0, (depth - 0.36) / 0.64);
      const size = (compact ? 5.45 : 6.35) + distance * (compact ? 2.5 : 3.0);
      const step = size * 0.59;
      lettering(ctx, size, 600);
      for (let x = (line % 2) * step * 0.42; x < width; x += step) {
        const lateral = x / width;
        let horizon = 0.411;
        let relief = 0;
        let surfaceCurve = 0;
        for (const drift of drifts) {
          const u = (lateral - drift.center) / drift.span;
          if (Math.abs(u) >= 1) continue;
          const ridge = drift.crest(u);
          horizon = Math.min(horizon, ridge);
          const extent = 1 - u * u;
          const face = (depth - ridge) / (drift.rise * (0.28 + 0.82 * extent));
          if (face < -0.05 || face > 2.6) continue;
          const edge = smoothStep(0, 0.58, extent);
          const cap = smoothStep(-0.045, 0.095, face) * Math.exp(-1.32 * Math.max(0, face));
          const hollow = Math.exp(-(((face - 1.45) / 0.49) ** 2));
          const light = edge * drift.strength * (1.85 * cap - 0.48 * hollow);
          relief += light;
          surfaceCurve += edge * Math.exp(-Math.max(0, face)) * u;
        }
        const rim = smoothStep(horizon - 0.007, horizon + 0.036, depth);
        const melt = 1 - smoothStep(0.79, 0.99, depth);
        const fold = 0.5 + 0.5 * Math.sin(8.3 * lateral + 4.1 * distance) * Math.cos(4.6 * lateral - 6.2 * distance);
        const silver = Math.min(1, Math.max(0, rim * melt * (0.25 + 0.11 * fold + 0.07 * distance + relief)));
        const grain = random();
        const spacing = smoothStep(0, 0.74, silver);
        if (silver < 0.015 || grain > 0.24 + 0.75 * spacing) continue;
        const fleck = Math.sin(lateral * 48 + distance * 17 + 1.4 * Math.sin(lateral * 15.7)) * 0.23;
        const mark = Math.min(glyphs.length - 1, Math.max(0, Math.floor(silver * 10 + fleck + grain * 1.25)));
        const tone = Math.min(tones.length - 1, Math.floor((silver * 0.85 + silver * grain * 0.15) * (tones.length - 1)));
        ctx.fillStyle = tones[tone];
        const character = mark === 3 && Math.abs(surfaceCurve) > 0.35 && grain > 0.65
          ? (surfaceCurve > 0 ? "/" : "\\")
          : glyphs[mark];
        const jitter = (grain - 0.5) * size * 0.13;
        drawGrain(character, x + jitter, y + size * 0.33 * surfaceCurve - jitter * 0.6);
      }
      y += size * 0.86;
      line++;
    }
  }

  function noise(seed) {
    let state = seed >>> 0;
    return () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }

  function lettering(ctx, size, weight = 400) {
    ctx.font = `${weight} ${size}px ${mono}`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
  }

  function bank(ctx, center, floor, span, rise, seed, strength, light, drawGrain) {
    const random = noise(seed);
    const ridge = crestProfile(floor, rise, seed, random);
    const thickness = u => rise * 1.9 * (1 - u * u) ** 1.35;
    const left = Math.floor(center - span);
    const top = Math.floor(floor - rise * 1.7);
    const shadow = document.createElement("canvas");
    const step = 2;
    shadow.width = Math.max(1, Math.ceil((span * 2 + 2) / step));
    shadow.height = Math.max(1, Math.ceil((rise * 4.5 + 2) / step));
    const shadowContext = shadow.getContext("2d");
    const image = shadowContext.createImageData(shadow.width, shadow.height);
    for (let col = 0; col < shadow.width; col++) {
      const u = (left + (col + 0.5) * step - center) / span;
      if (Math.abs(u) >= 1) continue;
      const edge = Math.min(1, (1 - Math.abs(u)) * 3.4);
      const crest = ridge(u);
      const face = thickness(u);
      const first = Math.max(0, Math.floor((crest - top) / step));
      const last = Math.min(shadow.height, Math.ceil((crest + face - top) / step));
      for (let row = first; row < last; row++) {
        const v = Math.max(0, Math.min(1, (top + (row + 0.5) * step - crest) / face));
        const shade = strength * edge * edge * (1 - v) ** 1.85 * Math.min(1, v * 16);
        const offset = (row * shadow.width + col) * 4;
        image.data[offset] = light.bankRgb[0];
        image.data[offset + 1] = light.bankRgb[1];
        image.data[offset + 2] = light.bankRgb[2];
        image.data[offset + 3] = Math.round(shade * 255);
      }
    }
    shadowContext.putImageData(image, 0, 0);
    ctx.drawImage(shadow, left, top, shadow.width * step, shadow.height * step);

    const glyphs = [".", ".", ",", "'", "/", ":", "-"];
    const count = Math.round(span * rise / 10);
    for (let i = 0; i < count; i++) {
      const u = random() * 2 - 1;
      const v = random() ** 1.65;
      const density = (1 - u * u) * (1 - v) * (0.4 + 0.6 * Math.cos(4 * u + seed) ** 2);
      if (random() > density * 0.60) continue;
      const x = center + u * span;
      const y = ridge(u) + thickness(u) * v;
      const alpha = strength * (0.42 + 1.2 * density);
      ctx.fillStyle = `rgba(${light.hatching}, ${alpha})`;
      lettering(ctx, 4 + rise * 0.12 + random() * 2.4);
      drawGrain(glyphs[Math.floor(random() * glyphs.length)], x, y);
    }
  }

  function twig(ctx, from, to, curve, weight, tone) {
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    const length = Math.hypot(dx, dy);
    if (length < 1) return;
    const count = Math.max(1, Math.ceil(length / (weight * 3.2)));
    const advance = length / count;
    lettering(ctx, advance * 2.25, 600);
    ctx.fillStyle = tone;
    for (let i = 0; i < count; i++) {
      const u = (i + 0.5) / count;
      const bow = 4 * u * (1 - u) * curve;
      const tangent = 4 * (1 - 2 * u) * curve;
      ctx.save();
      ctx.translate(from[0] + dx * u - dy / length * bow, from[1] + dy * u + dx / length * bow);
      ctx.rotate(Math.atan2(dy + dx / length * tangent, dx - dy / length * tangent));
      ctx.fillText("-", 0, 0);
      ctx.restore();
    }
  }

  function berries(ctx, x, y, scale, random, count, snowy, light) {
    for (let i = 0; i < count; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const bx = x + ((col - 1) * 4.2 + (row % 2) * 1.6 + (random() - 0.5) * 2.4) * scale;
      const by = y + (row * 3.8 + (random() - 0.5) * 2.8) * scale;
      twig(ctx, [x, y - 4 * scale], [bx, by - scale], 0.6 * scale, 0.45 * scale, light.stalk);
      lettering(ctx, (6.4 + random() * 1.2) * scale, 700);
      ctx.fillStyle = light.berries[i % light.berries.length];
      ctx.fillText(i % 4 === 1 ? "o" : "@", bx, by);
      if (snowy && i < 3) {
        ctx.fillStyle = light.snowTip;
        lettering(ctx, 3.8 * scale, 700);
        ctx.fillText("-", bx - 0.8 * scale, by - 1.6 * scale);
      }
    }
  }

  function shrub(ctx, x, y, length, direction, seed, fruit, distance, light) {
    const random = noise(seed);
    const scale = length / 65;
    const base = [x, y];
    const transform = (a, b) => [x + a * scale * direction, y + b * scale];
    const tone = light.branch[distance ? 0 : 1];
    const tipTone = light.branch[distance ? 2 : 3];
    const first = transform(4, -14);
    const middle = transform(6, -35);
    const crown = transform(17, -54);
    const end = transform(17 + random() * 8, -68);
    twig(ctx, base, first, -0.9 * scale * direction, 1.1 * scale, tone);
    twig(ctx, first, middle, 1.3 * scale * direction, 1.0 * scale, tone);
    twig(ctx, middle, crown, -1.0 * scale * direction, 0.82 * scale, tone);
    twig(ctx, crown, end, -0.9 * scale * direction, 0.68 * scale, tipTone);
    const arms = [
      [first, -15 - random() * 6, -31, -19 - random() * 7, -48, -37, -45],
      [middle, 24 + random() * 8, -37, 36 + random() * 4, -44, 37, -50],
      [crown, 6 - random() * 5, -61, -1, -68, 4, -75],
    ];
    for (const [j, arm] of arms.entries()) {
      const [from, ax, ay, bx, by, cx, cy] = arm;
      const elbow = transform(ax, ay);
      const tip = transform(bx, by);
      const fork = transform(cx, cy);
      twig(ctx, from, elbow, -1.2 * scale * direction, 0.76 * scale, tone);
      twig(ctx, elbow, tip, 0.8 * scale * direction, 0.62 * scale, tipTone);
      twig(ctx, elbow, fork, -1.1 * scale * direction, 0.48 * scale, tipTone);
      if (fruit && j !== 2) {
        const hanging = transform(bx + direction * 3, by + 7);
        twig(ctx, tip, hanging, -1.2 * scale, 0.46 * scale, tipTone);
        berries(ctx, hanging[0], hanging[1] + 2 * scale, scale * 0.85, random, j === 0 ? 4 : 6, true, light);
      } else if (!distance) {
        lettering(ctx, Math.max(4, 5 * scale), 700);
        ctx.fillStyle = light.bud;
        ctx.fillText("'", tip[0], tip[1] - scale);
      }
    }
    lettering(ctx, 7 * scale);
    ctx.fillStyle = light.foot;
    ctx.fillText("_", x - scale * 1.5, y - scale * 0.6);
  }

  function fallenSprig(ctx, site, index, light) {
    const { x, y, size, face } = site;
    const random = noise(4700 + index);
    const s = size / 54;
    const point = (dx, dy) => [x + face * dx * s, y + dy * s];
    const tip = point(24, -1);
    const fork = point(36, -2);
    const root = point(65, 3);
    twig(ctx, root, fork, face * 2.1 * s, s * 0.77, light.twig[0]);
    twig(ctx, fork, tip, -face * 0.9 * s, s * 0.62, light.twig[0]);
    const fruitTip = point(34, 3.2);
    twig(ctx, fork, fruitTip, 0.8 * s, s * 0.55, light.twig[1]);
    const bud = point(51, -8.5);
    twig(ctx, point(47, 0), bud, -1 * s, s * 0.6, light.twig[2]);
    twig(ctx, bud, point(57, -9.5), 0.5 * s, s * 0.45, light.twig[3]);
    berries(ctx, fruitTip[0], fruitTip[1] + 1.6 * s, s * 0.8, random, 4, true, light);
    const separate = point(40 + random() * 5, 7 + random() * 3);
    lettering(ctx, 5.8 * s, 700);
    ctx.fillStyle = light.looseBerry;
    ctx.fillText("o", separate[0], separate[1]);
  }

  window.drawSnowfield = function drawSnowfield(ctx, width, height, sites, night = false, layers) {
    const light = night ? moonlight : daylight;
    ctx.save();
    ctx.fillStyle = light.background;
    ctx.fillRect(0, 0, width, height);
    if (width <= 0 || height <= 0) {
      ctx.restore();
      return;
    }
    const ratio = Math.min(1, width / 960);
    const perspective = Math.min(1, height / 400);
    const hills = [
      [0.10, 0.445, 0.24, 0.035, 9, 0.16],
      [0.58, 0.457, 0.37, 0.053, 14, 0.22],
      [0.97, 0.438, 0.23, 0.043, 38, 0.18],
      [0.18, 0.578, 0.36, 0.085, 45, 0.33],
      [0.73, 0.62, 0.36, 0.095, 23, 0.27],
      [-0.035, 0.82, 0.34, 0.127, 8, 0.42],
      [0.51, 0.747, 0.21, 0.046, 17, 0.21],
      [1.015, 0.89, 0.34, 0.148, 36, 0.39],
      [0.29, 0.927, 0.25, 0.057, 77, 0.20],
    ];
    const drawGrain = layers
      ? (glyph, x, y) => layers.onGrain(glyph, x, y, ctx.font, ctx.fillStyle)
      : (glyph, x, y) => ctx.fillText(glyph, x, y);
    if (night) {
      moonlitGround(ctx, width, height, hills, drawGrain);
    } else {
      for (const [x, y, span, rise, seed, strength] of hills) {
        bank(ctx, width * x, height * y, width * span, height * rise, seed, strength, light, drawGrain);
      }
    }
    const foreground = layers?.foreground ?? ctx;
    foreground.save();
    if (layers) foreground.clearRect(0, 0, width, height);
    const random = noise(613);
    const stems = Math.round(width / 36);
    for (let i = 0; i < stems; i++) {
      const x = (i + random()) * width / stems;
      const depth = random();
      const y = height * (0.405 + depth * 0.445);
      if (sites.some(site => Math.abs(site.x - x) < site.size * 0.65 && Math.abs(site.y - y) < site.size * 0.5)) continue;
      const size = (3 + 10 * depth ** 1.7) * perspective;
      const count = 2 + Math.floor(random() * 3);
      for (let k = 0; k < count; k++) {
        const dx = (random() - 0.5) * size * 1.35;
        const dy = size * (0.4 + random() * 0.7);
        twig(foreground, [x + k, y], [x + dx, y - dy], dx * 0.08, 0.55 + depth * 0.12, light.grass[depth < 0.5 ? 0 : 1]);
      }
    }

    const bushes = ratio < 0.62 ? [
      [0.02, 0.68, 0.18, 1, true], [0.53, 0.48, 0.082, -1, false], [0.95, 0.76, 0.22, -1, true],
    ] : [
      [0.075, 0.72, 0.21, 1, true], [0.27, 0.53, 0.102, -1, false], [0.49, 0.61, 0.158, 1, false],
      [0.67, 0.48, 0.071, -1, false], [0.88, 0.76, 0.226, -1, true], [1.01, 0.59, 0.13, -1, false],
    ];
    for (const [i, plant] of bushes.entries()) {
      const [x, y, h, dir, fruit] = plant;
      const by = y * height;
      let bx = x * width;
      const stemHeight = h * height * (0.73 + 0.27 * ratio);
      for (const site of sites) {
        if (Math.abs(site.y - by) < site.size + stemHeight * 0.4 && Math.abs(site.x - bx) < site.size * 0.6 + stemHeight * 0.35) {
          bx = site.x + Math.sign(bx - site.x || dir) * (site.size * 0.7 + stemHeight * 0.43);
        }
      }
      shrub(foreground, bx, by, stemHeight, dir, 1300 + i * 33, fruit, h < 0.12, light);
    }
    if (!night) {
      const lowerEdge = foreground.createLinearGradient(0, height * 0.83, 0, height);
      lowerEdge.addColorStop(0, `rgba(${light.edge}, 0)`);
      lowerEdge.addColorStop(0.52, `rgba(${light.edge}, 0.30)`);
      lowerEdge.addColorStop(1, light.background);
      foreground.fillStyle = lowerEdge;
      foreground.fillRect(0, height * 0.83, width, height * 0.17);
    }
    sites.forEach((site, i) => fallenSprig(foreground, site, i, light));
    foreground.restore();
    ctx.restore();
  };
})();
