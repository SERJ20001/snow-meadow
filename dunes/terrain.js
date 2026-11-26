(() => {
  const profiles = [
    {
      points: [[0, .41], [.07, .405], [.18, .372], [.25, .383], [.38, .407], [.51, .393], [.61, .352], [.68, .365], [.79, .401], [.9, .392], [1, .381]],
      windward: .065, leeward: .022, light: .50, phase: 4.2,
    },
    {
      points: [[0, .526], [.086, .507], [.185, .445], [.225, .427], [.277, .447], [.37, .497], [.50, .568], [.60, .561], [.738, .491], [.814, .459], [.862, .471], [1, .534]],
      windward: .122, leeward: .048, light: .67, phase: 1.4,
    },
    {
      points: [[0, .699], [.11, .661], [.24, .665], [.325, .648], [.43, .598], [.54, .480], [.593, .446], [.636, .459], [.726, .535], [.822, .582], [.90, .589], [1, .552]],
      windward: .216, leeward: .09, light: .94, phase: 2.1,
    },
    {
      points: [[0, .812], [.097, .768], [.19, .671], [.267, .623], [.302, .618], [.348, .649], [.446, .742], [.574, .808], [.683, .842], [.749, .833], [.847, .756], [.94, .674], [1, .666]],
      windward: .247, leeward: .103, light: 1, phase: 5.4,
    },
  ];

  function smooth(from, to, v) {
    const p = Math.max(0, Math.min(1, (v - from) / (to - from)));
    return p * p * (3 - 2 * p);
  }

  function profileAt(points, x) {
    let i = 1;
    while (i < points.length - 1 && points[i][0] < x) i++;
    const a = points[i - 1];
    const b = points[i];
    const left = points[Math.max(0, i - 2)];
    const right = points[Math.min(points.length - 1, i + 1)];
    const dx = b[0] - a[0];
    const m = (b[1] - a[1]) / dx;
    const before = left === a ? m : (a[1] - left[1]) / (a[0] - left[0]);
    const after = b === right ? m : (right[1] - b[1]) / (right[0] - b[0]);
    const start = before * m > 0 ? 2 * before * m / (before + m) : 0;
    const end = after * m > 0 ? 2 * after * m / (after + m) : 0;
    const t = Math.max(0, Math.min(1, (x - a[0]) / dx));
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * a[1] + (t3 - 2 * t2 + t) * dx * start
      + (3 * t2 - 2 * t3) * b[1] + (t3 - t2) * dx * end;
  }

  function grainNoise(col, row) {
    let n = Math.imul(col + 109, 2654435761) ^ Math.imul(row + 17, 1597334677);
    n = Math.imul(n ^ n >>> 16, 2246822507);
    return ((n ^ n >>> 13) >>> 0) / 4294967296;
  }

  const pigments = Array.from({ length: 96 }, (_, i) => {
    const t = (i / 95) ** .88;
    return `rgb(${Math.round(34 + 195 * t)},${Math.round(36 + 185 * t)},${Math.round(37 + 165 * t)})`;
  });

  window.createDuneTerrain = function createDuneTerrain(width, height) {
    const compact = width < 620;
    const fontSize = compact ? 5.65 : 7.05;
    const advance = fontSize * .59;
    const leading = fontSize * .79;
    const relief = .59 + .41 * smooth(1.15, 2.8, width / height);
    const baselines = [.39, .50, .60, .74];
    const heightAt = (layer, x) => (baselines[layer] + (profileAt(profiles[layer].points, x / width) - baselines[layer]) * relief) * height;
    const columnCount = Math.ceil(width / advance) + 1;
    const columnSets = [0, .46].map(stagger => Array.from({length: columnCount}, (_, col) => {
      const x = (col + stagger) * advance;
      const u = x / width;
      const sections = profiles.map((p, layer) => {
        const ridge = heightAt(layer, x);
        const slope = (profileAt(p.points, u + .0015) - profileAt(p.points, u - .0015)) / .003;
        const shoulder = .5 + .5 * Math.sin(u * 10.7 + p.phase);
        const back = p.leeward * (.17 + .83 * smooth(-.6, .85, slope + .16 * shoulder)) * height;
        const front = p.windward * (.71 + .34 * shoulder) * height;
        return {ridge, back, front, facing: 1 - smooth(-.72, .62, slope), phase: p.phase, light: p.light};
      });
      return {x, u, sections};
    }));

    function draw(ctx) {
      ctx.save();
      ctx.fillStyle = "#090908";
      ctx.fillRect(0, 0, width, height);
      ctx.font = `600 ${fontSize}px ui-monospace, Menlo, Consolas, "Courier New", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const glyphs = [".", ".", "'", ":", "-", ";", "/", "~", "+", "x", "o", "%", "#"];
      for (let row = 0, y = height * .30; y < height * .996; row++, y += leading) {
        const columns = columnSets[row % 2];
        const v = y / height;
        for (let col = 0; col < columns.length; col++) {
          const {x, u, sections} = columns[col];
          const grain = grainNoise(col, row);
          const warp = (Math.sin(8 * u + v * 3.8) + .44 * Math.cos(15 * u - 4 * v)) * fontSize * .58;
          const sy = y + warp + (grain - .5) * leading * .14;
          let light = 0;
          let ripple = 0;
          for (const s of sections) {
            const z = sy - s.ridge;
            if (z < -s.back || z >= s.front) continue;
            const front = z >= 0;
            const fraction = front ? z / s.front : 1 + z / s.back;
            const cover = front ? 1 - smooth(.68, 1, fraction) : smooth(0, .12, fraction);
            const face = front ? s.facing : 1 - s.facing;
            const incident = front ? .41 + face * .36 : .20 + face * .40;
            const round = front ? .97 - .28 * smooth(.12, .96, fraction) : .69 + .24 * fraction;
            const crest = Math.exp(-Math.abs(z) / (1.6 + 1.3 * s.light));
            const undulation = Math.cos(u * 8.5 - fraction * 2.7 + s.phase);
            const spacing = 9 + v * 10;
            const comb = Math.sin(z / spacing * 5.5 + u * 42 + 4.2 * Math.sin(u * 7.2 + fraction * 2.3 + s.phase));
            const wind = (.43 + .57 * undulation * undulation) * face * smooth(.03, .29, fraction) * cover;
            const brightness = s.light * (incident * round + crest * (.15 + .23 * face) + .12 * comb * wind);
            light += (brightness - light) * cover;
            ripple += (comb * wind - ripple) * cover;
          }
          light *= 1 - smooth(.824, .986, v);
          const variation = (grain - .5) * .064;
          if (light < .018 || grain > .26 + 1.5 * light) continue;
          const level = Math.max(0, Math.min(1, light + variation));
          const mark = Math.min(glyphs.length - 1, Math.max(0, Math.floor(level * 13.5 + (grain - .33) * 2.4 + .5)));
          let glyph = glyphs[mark];
          if (mark === 6) glyph = grain < .2 ? "/" : grain > .8 ? "\\" : ";";
          if (mark === 5 && ripple > .26) glyph = "~";
          const tone = Math.min(95, Math.round(level * 116 + grain * 9));
          ctx.fillStyle = pigments[tone];
          ctx.fillText(glyph, x + (grain - .5) * advance * .18, sy);
        }
      }
      for (let layer = 1; layer < profiles.length; layer++) {
        const dune = profiles[layer];
        const size = fontSize * (.56 + .04 * layer);
        const grooves = Math.max(4, Math.round(dune.windward * height / (compact ? 6 : 8)));
        ctx.font = `500 ${size}px ui-monospace, Menlo, Consolas, monospace`;
        for (let band = 1; band < grooves; band++) {
          const t = (band / grooves) ** 1.23;
          const columns = columnSets[band % 2];
          for (let col = 0; col < columns.length; col++) {
            const {x, u, sections} = columns[col];
            const face = sections[layer];
            const bow = .30 * Math.sin(5.2 * u + dune.phase + t * .9) + .18 * Math.sin(12 * u - t * 2.5);
            const y = face.ridge + face.front * (t + bow * t * (1 - t));
            const strength = face.facing * (.62 + .38 * Math.sin(9.4 * u + t * 2 + dune.phase))
              * (1 - smooth(.65, 1, t)) * (1 - smooth(.83, .97, y / height));
            const grit = grainNoise(col, band * 211 + layer * 11);
            if (strength < .13 || grit > strength * .97) continue;
            if (sections.slice(layer + 1).some(near => y > near.ridge - near.back && y < near.ridge + near.front * .87)) continue;
            ctx.fillStyle = pigments[Math.round(18 + dune.light * strength * 42 + grit * 12)];
            ctx.fillText(grit < .29 ? "." : "-", x, y);
          }
        }
      }
      for (const [layer, p] of profiles.entries()) {
        const size = fontSize * (.66 + layer * .07);
        ctx.font = `600 ${size}px ui-monospace, Menlo, Consolas, monospace`;
        const step = size * .75;
        for (let col = 0, x = 0; x < width; col++, x += step) {
          const y = heightAt(layer, x);
          if (profiles.slice(layer + 1).some((_, j) => heightAt(layer + j + 1, x) < y)) continue;
          const g = grainNoise(col, 187 + layer);
          const exposure = .49 + .33 * Math.sin(x / width * 9.1 + p.phase) + .18 * Math.sin(x / width * 23.7 - p.phase);
          if (g > .16 + exposure * .73) continue;
          ctx.fillStyle = pigments[Math.min(95, Math.round(22 + 52 * p.light * exposure + g * 12))];
          ctx.fillText(g < .18 ? "'" : g < .41 ? "." : "-", x, y + (g - .5) * 1.5);
        }
      }
      ctx.restore();
    }

    return {draw, heightAt, layerCount: profiles.length};
  };
})();
