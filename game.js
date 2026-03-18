const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const speedEl = document.getElementById('speed');
const lapEl = document.getElementById('lap');
const lapTargetEl = document.getElementById('lapTarget');
const sectorEl = document.getElementById('sector');
const timeEl = document.getElementById('time');
const bestEl = document.getElementById('best');
const trackSelect = document.getElementById('trackSelect');

const gameSize = { w: canvas.width, h: canvas.height };

const tracks = {
  classic: {
    name: 'Classic Circuit',
    laps: 3,
    outer: [
      {x: 120, y: 120}, {x: 1080, y: 120}, {x: 1080, y: 480}, {x: 930, y: 620}, {x: 720, y: 620}, {x: 560, y: 520}, {x: 300, y: 520}, {x: 160, y: 260}
    ],
    inner: [
      {x: 230, y: 200}, {x: 920, y: 200}, {x: 920, y: 430}, {x: 770, y: 560}, {x: 640, y: 560}, {x: 520, y: 470}, {x: 340, y: 470}, {x: 230, y: 320}
    ],
    start: {x1: 460, y1: 120, x2: 460, y2: 170},
    startPoint: {x: 480, y: 150, angle: Math.PI / 2},
    sectors: [180, 420, 820, 1080]
  },
  stadium: {
    name: 'Stadium Lap',
    laps: 4,
    outer: [
      {x: 120, y: 275}, {x: 235, y: 100}, {x: 610, y: 100}, {x: 900, y: 100}, {x: 1080, y: 275}, {x: 1080, y: 575}, {x: 740, y: 650}, {x: 270, y: 650}, {x: 120, y: 500}
    ],
    inner: [
      {x: 210, y: 285}, {x: 315, y: 165}, {x: 568, y: 165}, {x: 828, y: 165}, {x: 960, y: 285}, {x: 960, y: 520}, {x: 715, y: 600}, {x: 300, y: 600}, {x: 210, y: 470}
    ],
    start: {x1: 530, y1: 100, x2: 530, y2: 150},
    startPoint: {x: 545, y: 140, angle: Math.PI / 2},
    sectors: [160, 330, 565, 820, 1080]
  },
  super: {
    name: 'Super Flow',
    laps: 3,
    outer: [
      {x: 100, y: 220}, {x: 180, y: 110}, {x: 420, y: 90}, {x: 740, y: 110}, {x: 980, y: 90}, {x: 1080, y: 190}, {x: 1080, y: 490}, {x: 940, y: 630}, {x: 650, y: 680}, {x: 350, y: 620}, {x: 170, y: 520}
    ],
    inner: [
      {x: 200, y: 250}, {x: 260, y: 150}, {x: 460, y: 130}, {x: 720, y: 145}, {x: 940, y: 130}, {x: 1010, y: 210}, {x: 1010, y: 450}, {x: 840, y: 580}, {x: 620, y: 620}, {x: 380, y: 580}, {x: 220, y: 500}
    ],
    start: {x1: 540, y1: 90, x2: 540, y2: 140},
    startPoint: {x: 555, y: 130, angle: Math.PI / 2},
    sectors: [130, 310, 520, 760, 1070]
  }
};

const controls = { up: false, down: false, left: false, right: false, boost: false };

let state = {
  trackId: 'classic',
  car: null,
  bestLapTime: null,
  lapTimes: [],
  sector: 1,
  lap: 1,
  elapsed: 0,
  raceStart: performance.now(),
  lastTime: performance.now(),
  raceComplete: false,
  isOffTrack: false,
  finishTime: null,
  raceStatus: 'red',
  countdown: 3.7,
  raceAllowed: false
};

function pointInPolygon(pt, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x, yi = polygon[i].y;
    const xj = polygon[j].x, yj = polygon[j].y;
    const intersect = ((yi > pt.y) !== (yj > pt.y)) && (pt.x < (xj - xi) * (pt.y - yi) / (yj - yi + 0.000001) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

function trackPointOnTrack(x, y) {
  const track = tracks[state.trackId];
  const insideOuter = pointInPolygon({x, y}, track.outer);
  const insideInner = pointInPolygon({x, y}, track.inner);
  return insideOuter && !insideInner;
}

function startAngle(track) {
  const dx = track.start.x2 - track.start.x1;
  const dy = track.start.y2 - track.start.y1;
  let angle = Math.atan2(dy, dx) + Math.PI / 2;
  const testX = track.startPoint.x + Math.cos(angle) * 20;
  const testY = track.startPoint.y + Math.sin(angle) * 20;
  if (!pointInPolygon({x: testX, y: testY}, track.outer) || pointInPolygon({x: testX, y: testY}, track.inner)) {
    angle += Math.PI;
  }
  return clampAngleRad(angle);
}

function clampAngleRad(a) {
  let r = a;
  while (r <= -Math.PI) r += Math.PI * 2;
  while (r > Math.PI) r -= Math.PI * 2;
  return r;
}

function resetCar() {
  const track = tracks[state.trackId];
  const start = track.startPoint;
  const angle = startAngle(track);
  state.car = {
    x: start.x,
    y: start.y,
    angle,
    speed: 0,
    rotation: 0,
    lap: 1,
    sector: 1,
    passedStart: false,
    lastPassedSector: 0,
    history: []
  };
  state.elapsed = 0;
  state.raceStart = performance.now();
  state.lastTime = performance.now();
  state.lap = 1;
  state.sector = 1;
  state.raceComplete = false;
  state.finishTime = null;
  state.lapTimes = [];
  state.raceStatus = 'red';
  state.countdown = 3.7;
  state.raceAllowed = false;
}

function formatTime(ms) {
  if (ms == null) return '--:--.--';
  const total = Math.max(ms, 0);
  const min = Math.floor(total / 60000);
  const sec = Math.floor((total % 60000) / 1000);
  const hundred = Math.floor((total % 1000) / 10);
  return `${min}:${sec.toString().padStart(2, '0')}.${hundred.toString().padStart(2, '0')}`;
}

function updateHUD() {
  const v = Math.abs(state.car.speed) * 3.6;
  speedEl.textContent = v.toFixed(0);
  lapEl.textContent = state.lap;
  lapTargetEl.textContent = tracks[state.trackId].laps;
  sectorEl.textContent = state.sector;
  const dt = state.raceComplete ? state.finishTime - state.raceStart : performance.now() - state.raceStart;
  timeEl.textContent = formatTime(dt);
  bestEl.textContent = state.bestLapTime ? formatTime(state.bestLapTime) : '--:--.--';
}

function drawStartLights() {
  const x = gameSize.w - 120;
  const y = 20;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(x, y, 90, 70);
  ctx.strokeStyle = '#fff';
  ctx.strokeRect(x, y, 90, 70);

  const redFill = state.raceStatus === 'red' ? '#f43f5e' : '#4b5563';
  const greenFill = state.raceStatus === 'green' ? '#22c55e' : '#4b5563';
  ctx.fillStyle = redFill;
  ctx.beginPath(); ctx.arc(x + 45, y + 22, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = greenFill;
  ctx.beginPath(); ctx.arc(x + 45, y + 50, 12, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '12px Inter, system-ui';
  const text = state.countdown > 0 ? `GO IN ${Math.ceil(state.countdown)}` : 'GO!';
  ctx.fillText(text, x + 7, y + 88);
}

function drawTrack(track) {
  // draw grass around track
  ctx.fillStyle = '#113324';
  ctx.fillRect(0, 0, gameSize.w, gameSize.h);

  // road shape is outer boundary minus inner boundary
  ctx.fillStyle = '#555b66';
  ctx.beginPath();
  track.outer.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
  ctx.closePath();
  ctx.moveTo(track.inner[0].x, track.inner[0].y);
  track.inner.forEach((p, i) => i === 0 ? ctx.lineTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
  ctx.closePath();
  ctx.fill('evenodd');

  // road border lines
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  track.outer.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  track.inner.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);

  // barrier line effect for outer and inner edges
  ctx.strokeStyle = '#db2777';
  ctx.lineWidth = 4;
  ctx.beginPath();
  track.outer.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  track.inner.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
  ctx.closePath();
  ctx.stroke();

  // start/finish
  ctx.strokeStyle = '#22c55e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(track.start.x1, track.start.y1);
  ctx.lineTo(track.start.x2, track.start.y2);
  ctx.stroke();

  // start zone
  ctx.fillStyle = 'rgba(34,197,94,0.15)';
  ctx.fillRect(track.start.x1 - 16, track.start.y1 - 10, 24, 70);

  // sector guide lines
  for (let i = 1; i < track.sectors.length; i++) {
    const x = track.sectors[i];
    ctx.strokeStyle = i === state.sector ? '#fbbf24' : '#94a3b8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, gameSize.h);
    ctx.stroke();
  }
}

function drawCar(car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);

  ctx.beginPath();
  ctx.fillStyle = '#f43f5e';
  ctx.moveTo(18, 0);
  ctx.lineTo(-18, -10);
  ctx.lineTo(-12, -7);
  ctx.lineTo(-8, -10);
  ctx.lineTo(-4, -14);
  ctx.lineTo(4, -14);
  ctx.lineTo(8, -10);
  ctx.lineTo(12, -7);
  ctx.lineTo(-18, 10);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#111827';
  ctx.fillRect(-10, -5, 20, 10);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(-7, -3, 14, 6);

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-12, -6, 3, 2);
  ctx.fillRect(9, -6, 3, 2);
  ctx.fillRect(-12, 4, 3, 2);
  ctx.fillRect(9, 4, 3, 2);

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 1;
  ctx.strokeRect(-18, -10, 36, 20);

  ctx.restore();
}

function stepCar(dt) {
  if (!state.raceAllowed) return;
  const c = state.car;
  const accel = 360;
  const brakePower = 420;
  const maxSpeed = 220;
  const reverseMax = -55;

  let forward = 0;
  if (controls.up) forward += 1;
  if (controls.down) forward -= 1;

  if (forward > 0) {
    c.speed += forward * accel * dt;
  } else if (forward < 0) {
    c.speed += forward * brakePower * dt;
  } else {
    c.speed *= 1 - Math.min(dt * 3.4, 0.7);
  }

  if (controls.boost && c.speed > 20 && c.speed < maxSpeed * 0.9) {
    c.speed += 220 * dt;
  }

  if (c.speed > maxSpeed) c.speed = maxSpeed;
  if (c.speed < reverseMax) c.speed = reverseMax;

  const turnStrength = 3.1;
  const turnInput = (controls.left ? -1 : 0) + (controls.right ? 1 : 0);
  const turnFactor = 1 - Math.min(Math.abs(c.speed) / maxSpeed, 0.9);
  const steering = turnInput * turnStrength * dt * (0.35 + turnFactor * 0.65);
  c.angle += steering;

  // simulate corner speed loss and understeer
  if (Math.abs(steering) > 0.002) {
    const slip = 0.01 + Math.abs(steering) * 2;
    c.speed *= 1 - Math.min(slip, 0.2);
  }

  const wasOnTrack = trackPointOnTrack(c.x, c.y);
  const friction = wasOnTrack ? 0.995 : 0.985;
  c.speed *= friction;

  const oldX = c.x;
  const oldY = c.y;
  c.x += Math.cos(c.angle) * c.speed * dt;
  c.y += Math.sin(c.angle) * c.speed * dt;

  const onTrack = trackPointOnTrack(c.x, c.y);
  state.isOffTrack = !onTrack;
  if (!onTrack) {
    c.x = oldX;
    c.y = oldY;
    c.speed *= -0.2;
    c.angle += (Math.random() - 0.5) * 0.8;
    c.speed *= 0.65;
  }

  if (state.isOffTrack) {
    c.speed *= 0.92;
  }

  // Lap & sector handling
  const tr = tracks[state.trackId];
  const inStartLine = c.x > tr.start.x1 && c.x < tr.start.x2 && c.y > tr.start.y1 && c.y < tr.start.y2;
  if (inStartLine && c.heading === undefined) c.heading = 0;

  // sector progress by x coordinate
  const sec = tr.sectors.reduce((best, x, idx) => {
    if (c.x >= x) return idx + 1;
    return best;
  }, 1);
  state.sector = Math.max(1, Math.min(sec, tr.sectors.length));

  if (inStartLine && c.speed > 20 && c.heading !== undefined && c.heading < 2) {
    if (state.car.lastPassedSector === tr.sectors.length) {
      // complete lap
      if (!state.car.passedStart) {
        state.car.passedStart = true;
      } else {
        state.lap += 1;
        const lapTime = performance.now() - state.raceStart - state.lapTimes.reduce((a,b)=>a+b,0);
        state.lapTimes.push(lapTime);
        if (!state.bestLapTime || lapTime < state.bestLapTime) state.bestLapTime = lapTime;
        if (state.lap > tr.laps) {
          state.raceComplete = true;
          state.finishTime = performance.now();
        }
      }
    }
    c.heading += 1;
  } else {
    c.heading = Math.max(0, (c.heading || 0) - dt * 1.8);
  }

  if (state.lap <= tr.laps) {
    const nextSector = Math.min(state.sector + 1, tr.sectors.length);
    if (c.x > tr.sectors[nextSector - 1]) {
      state.car.lastPassedSector = nextSector;
    }
    if (state.car.lastPassedSector === 0) state.car.lastPassedSector = 1;
  }
}

function drawHUDOverlay() {
  ctx.fillStyle = 'rgba(15,23,42,0.45)';
  ctx.fillRect(8, 8, 260, 96);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '13px Inter, system-ui';
  ctx.fillText('TIP: Hold SHIFT for straight boost. Offtrack slows you down.', 14, 26);
  if (state.raceComplete) {
    ctx.fillStyle = '#22c55e';
    ctx.font = 'bold 20px Inter, system-ui';
    ctx.fillText('🏁 Race Complete!', 16, 58);
  }
}

function render() {
  const now = performance.now();
  const dt = Math.min((now - state.lastTime) / 1000, 0.033);
  state.lastTime = now;

  if (!state.raceAllowed) {
    state.countdown -= dt;
    if (state.countdown <= 0) {
      state.raceStatus = 'green';
      state.raceAllowed = true;
    }
  }

  if (!state.raceComplete) {
    stepCar(dt);
  }

  ctx.clearRect(0, 0, gameSize.w, gameSize.h);
  ctx.fillStyle = '#0b1227';
  ctx.fillRect(0, 0, gameSize.w, gameSize.h);

  const currentTrack = tracks[state.trackId];
  drawTrack(currentTrack);
  drawCar(state.car);
  drawStartLights();

  updateHUD();

  requestAnimationFrame(render);
}

window.addEventListener('keydown', e => {
  if (!state.raceAllowed) return;
  if (e.key === 'ArrowUp' || e.key === 'w') controls.up = true;
  if (e.key === 'ArrowDown' || e.key === 's') controls.down = true;
  if (e.key === 'ArrowLeft' || e.key === 'a') controls.left = true;
  if (e.key === 'ArrowRight' || e.key === 'd') controls.right = true;
  if (e.key === 'Shift') controls.boost = true;
});
window.addEventListener('keyup', e => {
  if (e.key === 'ArrowUp' || e.key === 'w') controls.up = false;
  if (e.key === 'ArrowDown' || e.key === 's') controls.down = false;
  if (e.key === 'ArrowLeft' || e.key === 'a') controls.left = false;
  if (e.key === 'ArrowRight' || e.key === 'd') controls.right = false;
  if (e.key === 'Shift') controls.boost = false;
});
trackSelect.addEventListener('change', () => {
  state.trackId = trackSelect.value;
  resetCar();
});

resetCar();
render();
