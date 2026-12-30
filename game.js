import { field, fx, points, count, resize, draw } from "./render.js";

const { sin, cos, random, sqrt, exp, PI, min, max } = Math;
const tau = 2 * PI;
const holes = new Set();
const touches = new Map();
const pending = new Map();
const holdMs = 210;
const graceMs = 3000;
const growthMs = 12000;
const lifetimeMs = 60000;
const requiredMass = count * 0.2;
const giantRadius = 0.3;
const bursts = [];
const hint = document.querySelector("#hint");
let width,
  height,
  scale,
  time = 0;
function fit() {
  for (const h of holes) {
    h.x *= innerWidth / width;
    h.y *= innerHeight / height;
  }
  width = innerWidth;
  height = innerHeight;
  scale = min(width, height);
  resize(width, height);
}
fit();
window.addEventListener("resize", fit);

// Sample five moving sheets. Folds and narrow waists concentrate the dust.
const steps = 512;
const guides = Array.from({ length: 5 * steps }, () => ({}));
function currents() {
  for (let i = 0; i < guides.length; i++) {
    const k = Math.floor(i / steps),
      u = (i % steps) / steps,
      t = time * 0.29 + k * 3.4;
    const a = 6.28 * u + t,
      b = 10 * u - t * 0.71;
    const cross = k >= 3;
    const bend =
      0.133 * sin(a) + 0.082 * sin(b) + 0.03 * sin(a * 2.7 + t * 0.61);
    const along =
      u * 1.36 - 0.18 + 0.078 * cos(b * 1.62 + t) + 0.052 * sin(a * 2);
    const across = (cross ? 0.27 + (k - 3) * 0.47 : 0.19 + k * 0.31) + bend;
    const g = guides[i];
    g.x = width * (cross ? across : along);
    g.y = height * (cross ? along : across);
    const spread =
      scale * (0.009 + 0.086 * (0.5 + 0.5 * cos(b * 1.8 + a * 0.33)));
    const phi = 1.5 * sin(a + b * 0.56) + t * 0.42;
    g.dx = spread * cos(phi);
    g.dy = spread * sin(phi);
    g.light = 0.64 + 0.36 * sin(b * 1.9 + t * 0.87);
  }
}
const dust = Array.from({ length: count }, (_, i) => ({
  layer: i % 5,
  u: random(),
  rate: 0.009 + random() * 0.017,
  phase: random() * tau,
  fold: random() * 2 - 1,
  haze: random() ** 3,
  size: 0.62 + random() ** 4 * 1.92,
  owner: null,
  target: null,
  flight: 0,
  escape: 0,
  fade: 1,
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
}));

function capture(p, h, dx, dy, d) {
  p.owner = h;
  h.captured++;
  p.flight = 0;
  p.escape = 0;
  p.angle = Math.atan2(dy, dx);
  p.radius = d;
  p.stored = false;
}
function removeHole(h) {
  holes.delete(h);
  touches.delete(h.pointerId);
}

function absorb(big, small) {
  removeHole(small);
  big.captured += small.captured;
  big.mass += small.mass;
  for (const p of dust) {
    if (p.owner !== small) continue;
    p.owner = big;
    const dx = p.x - big.x,
      dy = p.y - big.y;
    p.angle = Math.atan2(dy, dx);
    p.radius = Math.hypot(dx, dy);
  }
}

function release(h, finale) {
  removeHole(h);
  const power = min(1, h.r / (scale * 0.47));
  bursts.push({ x: h.x, y: h.y, age: 0, power, radius: h.r, finale });
  const velocity = scale * (0.24 + 2.45 * power);
  let extra = finale ? Math.floor(count * 0.24) : 0;
  for (const p of dust) {
    if (p.owner !== h) {
      if (!extra || p.owner || p.target || p.flight) continue;
      extra--;
    }
    p.owner = null;
    const a = finale ? random() * tau : p.angle;
    const ux = cos(a),
      uy = sin(a);
    const speed =
      velocity *
      (0.88 +
        0.12 * sin(3 * a + time) +
        0.075 * cos(7 * a) +
        0.14 * (random() - 0.5)) *
      (random() < 0.58 ? 1 : 0.14 + random() * 1.23);
    const start = finale ? scale * random() * 0.045 : min(p.radius, h.r);
    p.x = h.x + ux * start;
    p.y = h.y + uy * start;
    if (finale && random() < 0.56) {
      // Drag slows the cloud toward destinations across the whole screen,
      // including the far corners when the hole is near an edge.
      const spread = 1.65 + random() * 2.4;
      p.vx = (width * random() - p.x) * spread;
      p.vy = (height * random() - p.y) * spread;
    } else {
      p.vx = speed * ux;
      p.vy = speed * uy;
    }
    p.flight = (finale ? 2.4 : 0.75 + power) + random() * 0.65;
    p.escape = finale ? 0.55 : 0.12 + power * 0.24;
  }
}

// Throw a fan of stored particles off the rim. They get a short head start
// before any hole can pull them back in.
function spill(h) {
  const amount = min(
    Math.floor(count * 0.004),
    h.mass - Math.ceil(requiredMass * 0.81),
  );
  if (amount <= 0) return;
  // Prefer sectors where the spray has room to travel on screen.
  let direction = random() * tau;
  for (let i = 0; i < 10; i++) {
    const distance = h.r + scale * 0.2;
    const x = h.x + cos(direction) * distance;
    const y = h.y + sin(direction) * distance;
    if (x > 0 && x < width && y > 0 && y < height) break;
    direction += 2.4;
  }
  let sent = 0;
  for (const p of dust) {
    if (p.owner !== h || !p.stored || cos(p.angle - direction) < 0.96) continue;
    p.owner = null;
    p.stored = false;
    h.mass--;
    h.captured--;
    p.x = h.x + h.r * cos(p.angle);
    p.y = h.y + h.r * sin(p.angle);
    const a = p.angle + 0.12 + random() * 0.16;
    const speed = scale * (0.65 + random() * 0.85);
    p.vx = cos(a) * speed;
    p.vy = sin(a) * speed;
    p.flight = 0.8 + random() * 0.4;
    p.escape = 0.47;
    if (++sent >= amount) break;
  }
}

function expiresAt(h) {
  return min(h.deadline || Infinity, h.releaseAt || Infinity);
}

function updateHoles(now, dt) {
  for (const h of holes) {
    h.age += dt;
    // Let older holes keep a size advantage without draining the whole field.
    const heldUntil = h.releaseAt ? h.releaseAt - graceMs : now;
    const growth = max(0, heldUntil - h.created) / growthMs;
    h.capacity =
      count *
      min(0.26, 0.025 + 0.19 * min(1, growth) + 0.012 * max(0, growth - 1));
    const charge = h.mass / requiredMass;
    const progress = min(1, growth, charge);
    let size =
      0.047 +
      (giantRadius - 0.047) * progress +
      min(0.085, 0.065 * max(0, charge - 1));
    if (!h.deadline && progress === 1) {
      h.deadline = now + lifetimeMs;
      h.startSize = size;
    }
    if (h.deadline) {
      // Keep growing even while the rim is shedding particles.
      const elapsed = 1 - max(0, h.deadline - now) / lifetimeMs;
      h.bonus = max(h.bonus, min(0.035, (size - h.startSize) * 0.5));
      size = h.startSize + (0.435 - h.startSize) * elapsed + h.bonus;
      h.swell = min(1, max(0, 1 - (h.deadline - now) / 3000));
      size += 0.26 * h.swell ** 2;
    }
    h.r = max(23, scale * size) * min(1, 0.5 + h.age * 3);
    h.reach = scale * 0.23 + h.r * 1.12;
    if (now >= expiresAt(h)) {
      release(h, h.deadline && h.deadline === expiresAt(h));
      continue;
    }
    if (progress >= 0.84 && now >= h.nextSpill) {
      spill(h);
      h.nextSpill = now + 240 + random() * 230;
    }
  }
  for (const big of holes) {
    if (!big.deadline) continue;
    for (const small of holes) {
      if (small.r >= big.r) continue;
      const distance = Math.hypot(small.x - big.x, small.y - big.y);
      if (distance < big.r + small.r) absorb(big, small);
    }
  }
}

function step(dt, now, first = false) {
  time += dt;
  currents();
  fx.clearRect(0, 0, width, height);
  const returnRate = 1 - exp(-dt * 3);
  for (const [id, press] of pending) {
    if (now - press.created >= holdMs) beginHole(id, press);
  }
  updateHoles(now, dt);
  fx.beginPath();
  let i = 0;
  for (const p of dust) {
    p.u = (p.u + dt * p.rate) % 1;
    const g = guides[p.layer * steps + Math.floor(p.u * steps)];
    const phase = time + p.phase;
    let light =
      (0.22 + g.light * 0.85) * (0.62 + 0.38 * sin(phase * 1.4 + p.u * 12));
    if (p.target && !holes.has(p.target)) p.target = null;
    if (p.target) {
      const h = p.target;
      const dx = p.x - h.x,
        dy = p.y - h.y;
      const distance = Math.hypot(dx, dy);
      const travel = scale * (1.55 + 0.35 * sin(p.phase) + 0.25 * p.haze) * dt;
      if (distance <= h.r + travel) {
        p.target = null;
        capture(p, h, dx, dy, h.r);
      } else {
        if (i % 20 === 0) fx.moveTo(p.x, p.y);
        const curl = 0.1 + p.fold * 0.13;
        p.x -= ((dx + dy * curl) * travel) / distance;
        p.y -= ((dy - dx * curl) * travel) / distance;
        if (i % 20 === 0) fx.lineTo(p.x, p.y);
        light += 1.3;
      }
    }
    if (!p.owner && !p.flight && !p.target) {
      const offset = sin(p.fold * 1.56 + sin(time * 0.48 + p.u * 9) * 0.81);
      const noise = scale * (0.002 + 0.134 * p.haze);
      const x = g.x + g.dx * offset + noise * cos(phase * 0.74 + p.phase);
      const y = g.y + g.dy * offset + noise * sin(phase * 0.83);
      if (
        first ||
        p.fade === 0 ||
        Math.abs(x - p.x) > width * 0.72 ||
        Math.abs(y - p.y) > height * 0.72
      ) {
        p.x = x;
        p.y = y;
      } else {
        p.x += (x - p.x) * returnRate;
        p.y += (y - p.y) * returnRate;
      }
      p.fade = min(1, p.fade + dt * 2);
      light *= p.fade;
    }
    p.escape = max(0, p.escape - dt);
    if (!p.owner && !p.target && !p.escape && holes.size) {
      for (const h of holes) {
        const dx = p.x - h.x,
          dy = p.y - h.y,
          d2 = dx * dx + dy * dy;
        if (d2 >= h.reach * h.reach) continue;
        const pull = 1 - d2 / (h.reach * h.reach);
        if (
          h.captured < h.capacity &&
          (d2 < (h.r * 1.2) ** 2 || random() < dt * 4 * pull)
        ) {
          capture(p, h, dx, dy, sqrt(d2));
          break;
        }
        // The gravitational flow continues even between available storage slots.
        if (!p.flight) {
          if (d2 < h.r * h.r) {
            // Replenish the distant streams instead of piling dust under the core.
            p.u = random();
            p.fade = 0;
            light = 0;
            break;
          }
          const force = dt * pull * (1.5 + (21 * h.r) / scale);
          p.x -= (dx + 0.52 * dy) * force;
          p.y -= (dy - 0.52 * dx) * force;
          light *= 1 + pull;
        }
      }
    }
    if (p.owner) {
      const h = p.owner;
      const orbit = h.r * (1.09 + p.fold * 0.12 + p.haze * 0.54);
      p.radius +=
        (orbit - p.radius) *
        (1 - exp(-dt * (2.5 + p.haze * 2 + (6 * h.r) / scale)));
      if (!p.stored && p.radius < orbit + h.r * 0.24) {
        p.stored = true;
        h.mass++;
      }
      p.angle += dt * (1.2 + (5 * h.r) / max(h.r, p.radius) + p.fold * 0.63);
      p.x = h.x + p.radius * cos(p.angle);
      p.y = h.y + p.radius * sin(p.angle);
      light = p.stored ? 0.22 : light + 0.12;
    } else if (p.flight > 0 && !p.target) {
      if (p.escape > 0 && i % (p.flight > 2 ? 80 : 16) === 0) {
        fx.moveTo(p.x, p.y);
        fx.lineTo(p.x - p.vx * p.escape * 0.085, p.y - p.vy * p.escape * 0.085);
      }
      p.flight = max(0, p.flight - dt);
      const drag = exp(-dt * 2.2);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= drag;
      p.vy *= drag;
      p.fade = min(1, p.flight * 2);
      light = (light + 0.38 * p.flight + 2 * p.escape) * p.fade;
    }
    points[i++] = p.x;
    points[i++] = p.y;
    points[i++] = p.size * min(1.35, max(0.84, scale / 760));
    points[i++] = light;
  }
  draw();
  fx.strokeStyle = "#8cdfffaa";
  fx.lineWidth = 1.3;
  fx.stroke();
  for (let j = bursts.length - 1; j >= 0; j--) {
    const b = bursts[j];
    b.age += dt;
    if (b.age >= 1) bursts.splice(j, 1);
    else wave(b);
  }
  for (const h of holes) vortex(h);
  for (const h of holes) {
    if (h.releaseAt || h.deadline) marker(h, expiresAt(h) - now);
  }
}

function markerPosition(h) {
  return {
    x: max(24, min(width - 24, h.x)),
    y: h.y >= height / 2 ? max(24, h.y - h.r) : min(height - 24, h.y + h.r),
  };
}

function marker(h, milliseconds) {
  const green = Boolean(h.releaseAt);
  const remaining = min(1, milliseconds / (green ? graceMs : lifetimeMs));
  fx.save();
  const { x, y } = markerPosition(h);
  fx.translate(x, y);
  fx.beginPath();
  fx.arc(0, 0, 17, 0, tau);
  fx.shadowColor = green ? "#22ff94" : "#ff163c";
  fx.shadowBlur = 12 + sin(h.age * (remaining < 0.16 ? 9 : 3)) * 5;
  fx.fillStyle = green ? "#00884c" : "#ce1233";
  fx.fill();
  fx.shadowBlur = 0;
  fx.beginPath();
  fx.arc(0, 0, 16, -PI / 2, tau * remaining - PI / 2);
  fx.lineWidth = 2;
  fx.strokeStyle = green ? "#caffdc" : "#ffebde";
  fx.stroke();
  fx.fillStyle = "white";
  fx.font = "bold 16px system-ui";
  fx.textAlign = "center";
  fx.textBaseline = "middle";
  fx.fillText(Math.ceil(milliseconds / 1000), 0, 0);
  fx.restore();
}

function glow(radius, stops) {
  const gradient = fx.createRadialGradient(0, 0, 0, 0, 0, radius);
  for (const [at, color] of stops) gradient.addColorStop(at, color);
  fx.fillStyle = gradient;
  fx.fillRect(-radius, -radius, 2 * radius, 2 * radius);
}

function vortex(h) {
  fx.save();
  fx.translate(h.x, h.y);
  fx.rotate(h.age * 3);
  const r = h.r;
  glow(r * 2, [
    [0, "#000009"],
    [0.32, "#050818"],
    [0.447, "#465572"],
    [0.47, "#d7faff"],
    [0.5, "#8de1ffbb"],
    [0.6, "#176cff55"],
    [1, "#002aff00"],
  ]);
  fx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 64; i++) {
    const start = i * 2.4 + h.age * (1 + sin(i));
    fx.beginPath();
    for (let j = 0; j <= 32; j++) {
      const a = start + j * 0.085;
      const d =
        r *
        (0.93 +
          0.007 * j +
          0.00034 * j * j * (i % 4) +
          0.065 * sin(i * 7) +
          0.035 * sin(a * 3));
      fx.lineTo(cos(a) * d, sin(a) * d);
    }
    fx.lineWidth = (i % 6 === 0 ? 2 : 1) * min(2, r / 52);
    fx.strokeStyle = "rgba(159,216,255," + (0.055 + 0.1 * (i % 3)) + ")";
    fx.stroke();
  }
  if (h.swell > 0) {
    // The rim lights up first. The core catches up just before the burst.
    fx.globalAlpha = h.swell;
    glow(r * 1.55, [
      [0, "#002cff00"],
      [0.35, "#065eff55"],
      [0.54, "#1ebaffcc"],
      [0.61, "#c8ffff"],
      [0.69, "#29bdff99"],
      [1, "#0060ff00"],
    ]);
    fx.globalAlpha = h.swell ** 2;
    glow(r * 1.12, [
      [0, "#ffffff"],
      [0.28, "#c0f6ff"],
      [0.62, "#50caff"],
      [0.84, "#aafaff"],
      [1, "#006aff00"],
    ]);
  }
  fx.restore();
}

function wave(b) {
  fx.save();
  fx.translate(b.x, b.y);
  fx.globalCompositeOperation = "lighter";
  const t = b.age;
  if (b.miss) {
    fx.globalAlpha = (1 - t) ** 3;
    glow(22 + 55 * t, [
      [0, "#2c81ff22"],
      [0.85, "#57beff99"],
      [1, "#0644ff00"],
    ]);
    fx.restore();
    return;
  }
  if (b.launch) {
    fx.globalAlpha = max(0, 1 - t * 4) ** 2;
    glow(20 + t * 100, [
      [0, "#ffffff"],
      [0.26, "#62eeff"],
      [1, "#006fff00"],
    ]);
    fx.restore();
    return;
  }
  fx.globalAlpha = (1 - t) ** 2 * (0.35 + 0.65 * b.power);
  const r = b.finale
    ? scale * (0.06 + 1.65 * (1 - exp(-3.3 * t)))
    : b.radius + scale * (0.12 + 0.94 * b.power) * (1 - exp(-3 * t));
  glow(r, [
    [0, "#3f8dff33"],
    [0.76, "#257fff16"],
    [0.93, "#52beff66"],
    [1, "#134fff00"],
  ]);
  const duration = b.finale ? 0.5 : 0.32;
  if (t < duration) {
    fx.globalAlpha = (1 - t / duration) ** 2 * (0.38 + 0.62 * b.power);
    glow(scale * (b.finale ? 1.28 : 0.09 + 0.78 * b.power), [
      [0, "#ffffff"],
      [0.13, "#b9efff"],
      [0.4, "#308aff9e"],
      [1, "#0030ff00"],
    ]);
  }
  fx.restore();
}

function throwEnergy(press, dx, dy) {
  const length = Math.hypot(dx, dy);
  const ux = dx / length,
    uy = dy / length;
  let target = null,
    best = Infinity;
  for (const h of holes) {
    const x = h.x - press.x,
      y = h.y - press.y;
    const along = x * ux + y * uy;
    const miss = Math.abs(x * uy - y * ux);
    if (along <= 0 || miss > h.r + along * 0.55) continue;
    const score = along + 3 * max(0, miss - h.r);
    if (score < best) {
      target = h;
      best = score;
    }
  }
  let sent = 0;
  for (const p of press.particles) {
    if (p.owner || p.target) continue;
    p.x = press.x;
    p.y = press.y;
    p.target = target;
    const speed = scale * (1.1 + random());
    p.vx = ux * speed;
    p.vy = uy * speed;
    p.flight = 0.85;
    p.escape = 0.18;
    if (++sent >= count * 0.015) break;
  }
  if (sent) bursts.push({ x: press.x, y: press.y, age: 0, launch: true });
}

function beginHole(id, press) {
  pending.delete(id);
  for (const other of holes) {
    if (Math.hypot(press.x - other.x, press.y - other.y) <= other.r) return;
  }
  if (press.density < count * 0.003) {
    bursts.push({ x: press.x, y: press.y, age: 0, miss: true });
    return;
  }
  const h = {
    x: press.x,
    y: press.y,
    r: 24,
    age: 0,
    mass: 0,
    captured: 0,
    pointerId: id,
    created: press.created,
    releaseAt: 0,
    offsetX: 0,
    offsetY: 0,
    deadline: 0,
    swell: 0,
    bonus: 0,
    nextSpill: 0,
  };
  holes.add(h);
  touches.set(id, h);
  hint.style.opacity = 0;
}

field.oncontextmenu = (e) => e.preventDefault();
field.onpointerdown = (e) => {
  if (e.button !== 0 || touches.has(e.pointerId)) return;
  const x = e.clientX,
    y = e.clientY;
  const now = performance.now();
  let nearest = null,
    best = Infinity;
  let insideCore = false;
  for (const h of holes) {
    const distance = Math.hypot(x - h.x, y - h.y);
    if (distance <= h.r) insideCore = true;
    if (!h.releaseAt || now >= expiresAt(h)) continue;
    const badge = markerPosition(h);
    if (Math.hypot(x - badge.x, y - badge.y) <= 20) {
      nearest = h;
      break;
    }
    if (distance <= h.r + 20 && distance < best) {
      nearest = h;
      best = distance;
    }
  }
  if (nearest) {
    field.setPointerCapture(e.pointerId);
    nearest.created += now - (nearest.releaseAt - graceMs);
    nearest.releaseAt = 0;
    nearest.pointerId = e.pointerId;
    nearest.offsetX = nearest.x - x;
    nearest.offsetY = nearest.y - y;
    touches.set(e.pointerId, nearest);
    return;
  }
  if (insideCore) return;
  const radius = max(32, scale * 0.075);
  const particles = [];
  let density = 0;
  for (let i = 0; i < points.length; i += 4) {
    if (
      !dust[i / 4].owner &&
      !dust[i / 4].target &&
      (points[i] - x) ** 2 + (points[i + 1] - y) ** 2 < radius * radius
    ) {
      density += points[i + 3];
      particles.push(dust[i / 4]);
    }
  }
  if (!density) {
    bursts.push({ x, y, age: 0, miss: true });
    return;
  }
  field.setPointerCapture(e.pointerId);
  pending.set(e.pointerId, { x, y, created: now, particles, density });
};
function checkGesture(e) {
  const press = pending.get(e.pointerId);
  if (!press) return;
  const dx = e.clientX - press.x,
    dy = e.clientY - press.y;
  if (performance.now() - press.created >= holdMs) {
    beginHole(e.pointerId, press);
  } else if (Math.hypot(dx, dy) >= max(18, scale * 0.032)) {
    pending.delete(e.pointerId);
    throwEnergy(press, dx, dy);
  }
}
field.onpointermove = (e) => {
  checkGesture(e);
  const h = touches.get(e.pointerId);
  if (h) {
    h.x = max(0, min(width, e.clientX + h.offsetX));
    h.y = max(0, min(height, e.clientY + h.offsetY));
  }
};
function end(e) {
  if (e.type === "pointerup") checkGesture(e);
  pending.delete(e.pointerId);
  const h = touches.get(e.pointerId);
  if (!h) return;
  touches.delete(e.pointerId);
  h.pointerId = null;
  h.releaseAt = performance.now() + graceMs;
}
field.onpointerup = field.onpointercancel = field.onlostpointercapture = end;
function resetTouches() {
  pending.clear();
  for (const pointerId of touches.keys()) end({ pointerId });
}
window.addEventListener("blur", resetTouches);
document.addEventListener("visibilitychange", resetTouches);

let previous = performance.now();
function frame(now) {
  step(min(0.05, max(0, (now - previous) / 1000)), now);
  previous = now;
  requestAnimationFrame(frame);
}
step(0, previous, true);
requestAnimationFrame(frame);
if (location.protocol === "https:" && "serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js");
}
