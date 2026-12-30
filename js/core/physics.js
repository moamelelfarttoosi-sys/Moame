// Collision primitives. Each returns null, or a contact { nx, ny, depth, d2 }
// whose normal points from the obstacle towards the ball.
export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export function circleBox(x, y, r, bx, by, hw, hh) {
  const dx = x - bx;
  const dy = y - by;
  if (dx > hw + r || dx < -hw - r || dy > hh + r || dy < -hh - r) return null;
  const ex = dx - clamp(dx, -hw, hw);
  const ey = dy - clamp(dy, -hh, hh);
  const d2 = ex * ex + ey * ey;
  if (d2 >= r * r) return null;
  if (d2 > 1e-9) {
    const d = Math.sqrt(d2);
    return { nx: ex / d, ny: ey / d, depth: r - d, d2 };
  }
  // Centre is inside the box: leave along the shallowest axis.
  const px = hw - Math.abs(dx);
  const py = hh - Math.abs(dy);
  return px < py
    ? { nx: dx < 0 ? -1 : 1, ny: 0, depth: px + r, d2: 0 }
    : { nx: 0, ny: dy < 0 ? -1 : 1, depth: py + r, d2: 0 };
}

export function circleCircle(x, y, r, cx, cy, cr) {
  const dx = x - cx;
  const dy = y - cy;
  const d2 = dx * dx + dy * dy;
  const sum = r + cr;
  if (d2 >= sum * sum) return null;
  const d = Math.sqrt(d2);
  return d < 1e-6
    ? { nx: 0, ny: 1, depth: sum, d2 }
    : { nx: dx / d, ny: dy / d, depth: sum - d, d2 };
}

export function circleRotatedBox(x, y, r, bx, by, hw, hh, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const dx = x - bx;
  const dy = y - by;
  const hit = circleBox(dx * c + dy * s, dy * c - dx * s, r, 0, 0, hw, hh);
  if (!hit) return null;
  const { nx, ny } = hit;
  hit.nx = nx * c - ny * s;
  hit.ny = nx * s + ny * c;
  return hit;
}

// Push the ball out of a contact and reflect it. (ox, oy) is the obstacle's
// velocity. Returns true when the ball was actually approaching the surface.
export function bounce(ball, hit, ox = 0, oy = 0) {
  ball.x += hit.nx * hit.depth;
  ball.y += hit.ny * hit.depth;
  const vn = (ball.vx - ox) * hit.nx + (ball.vy - oy) * hit.ny;
  if (vn >= 0) return false;
  ball.vx -= 2 * vn * hit.nx;
  ball.vy -= 2 * vn * hit.ny;
  return true;
}
