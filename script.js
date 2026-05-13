const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

const heartParticles = [];
const envParticles = [];
const figurePoints = [];
const particleCount = 8000;
const sphereLimit = 3500;

let state = "FORM_SPHERE";
let isDispersed = false;
let stateTimer = 0;

const heartColors = ["#ff5e8a", "#ff7fa5", "#ff96b5", "#ffb4cc", "#ffc7db", "#ffd9e6"];
const rimColors = ["#ffe4ec", "#ffccd8", "#ffc0d1", "#ffd8e4"];
const pinGlowColor = "rgba(255, 180, 200, 0.45)"; 
const blueColors = ["#00e5ff", "#b2ebf2", "#ffffff", "#81d4fa", "#e1f5fe"];
const figureColors = ["#f8e7d7", "#ead3c0", "#d4c0b0", "#e8d6c8"];

const fieldOfView = 500;
let imageReady = false;

const userImg = new Image();
userImg.onload = () => { imageReady = true; };
userImg.onerror = () => { };
if (typeof IMAGE_B64 !== 'undefined') {
  userImg.src = IMAGE_B64;
} else {
  userImg.src = "4366197183255492507.jpg";
}

class Particle {
  constructor() {
    this.reset();
    this.heartX = 0; this.heartY = 0; this.heartZ = 0;
    this.sphereX = 0; this.sphereY = 0; this.sphereZ = 0;
    this.figureX = 0; this.figureY = 0; this.figureZ = 0;
    this.targetX = 0; this.targetY = 0; this.targetZ = 0;
    this.lerpSpeed = Math.random() * 0.025 + 0.015;
    this.size = Math.random() * 2.5 + 0.8;
    this.color = heartColors[Math.floor(Math.random() * heartColors.length)];
    this.alpha = Math.random() * 0.5 + 0.5;
    this.shimmer = Math.random() * Math.PI * 2;
    this.shimmerSpeed = Math.random() * 0.1 + 0.05;
    this.isSpark = Math.random() < 0.05;
    this.sparkle = Math.random() * 0.02;
    this.sparkleDir = 1;
    this.vx = 0; this.vy = 0; this.vz = 0;
    this.disperseX = (Math.random() - 0.5) * canvas.width * 1.5;
    this.disperseY = (Math.random() - 0.5) * canvas.height * 1.5;
    this.disperseZ = (Math.random() - 0.5) * 800;
  }

  reset() {
    const edge = Math.floor(Math.random() * 4);
    const hw = canvas.width / 2, hh = canvas.height / 2;
    if (edge === 0) { this.x = -hw - 100; this.y = (Math.random() - 0.5) * canvas.height; }
    else if (edge === 1) { this.x = hw + 100; this.y = (Math.random() - 0.5) * canvas.height; }
    else if (edge === 2) { this.x = (Math.random() - 0.5) * canvas.width; this.y = -hh - 100; }
    else { this.x = (Math.random() - 0.5) * canvas.width; this.y = hh + 100; }
    this.z = (Math.random() - 0.5) * 400;
    this.raySpeedX = -this.x * (Math.random() * 0.04 + 0.02);
    this.raySpeedY = -this.y * (Math.random() * 0.04 + 0.02);
    this.raySpeedZ = -this.z * (Math.random() * 0.04 + 0.02);
  }

  setShape(shape) {
    this.currentShape = shape;
    if (shape === 'HEART') {
      this.targetX = this.heartX; this.targetY = this.heartY; this.targetZ = this.heartZ;
      if (!rimColors.includes(this.color) && !heartColors.includes(this.color)) {
        this.color = heartColors[Math.floor(Math.random() * heartColors.length)];
      }
    } else if (shape === 'FIGURE') {
      this.targetX = this.figureX; this.targetY = this.figureY; this.targetZ = this.figureZ;
      if (!rimColors.includes(this.color) && !figureColors.includes(this.color)) {
        this.color = figureColors[Math.floor(Math.random() * figureColors.length)];
      }
    } else {
      this.targetX = this.sphereX; this.targetY = this.sphereY; this.targetZ = this.sphereZ;
      this.color = blueColors[Math.floor(Math.random() * blueColors.length)];
    }
  }

  startSwirl() {
    // Tạo hiệu ứng xoáy mềm mại thay vì nổ tung
    const angle = Math.atan2(this.y, this.x);
    const force = Math.random() * 8 + 4; 
    this.vx = Math.cos(angle + Math.PI / 2) * force;
    this.vy = Math.sin(angle + Math.PI / 2) * force;
    this.vz = (Math.random() - 0.5) * 6;
  }

  update(scale = 1, rotAngle = 0) {
    // Quán tính xoáy tự nhiên
    this.vx *= 0.96; this.vy *= 0.96; this.vz *= 0.96;
    this.x += this.vx; this.y += this.vy; this.z += this.vz;

    if (state === "RAYS") {
      this.x += this.raySpeedX;
      this.y += this.raySpeedY;
      this.z += this.raySpeedZ;
      this.raySpeedX *= 0.94;
      this.raySpeedY *= 0.94;
      this.raySpeedZ *= 0.94;
    } else {
      let tx = 0, ty = 0, tz = 0;
      const flowTime = Date.now() * 0.001;
      
      if (this.currentShape === 'HEART') {
        const swirl = Math.sin(flowTime + this.heartX * 0.05) * 8;
        tx = this.heartX * scale + Math.cos(this.shimmer) * 3;
        ty = this.heartY * scale + swirl;
        tz = this.heartZ;
      } else if (this.currentShape === 'FIGURE') {
        tx = this.figureX + Math.sin(flowTime + this.figureY * 0.02) * 4;
        ty = this.figureY + Math.cos(flowTime + this.figureX * 0.02) * 4;
        tz = this.figureZ;
      } else {
        tx = this.sphereX; ty = this.sphereY; tz = this.sphereZ;
      }

      if (state === "SPHERE_HOLD" || state.includes("MORPH")) {
        const cosA = Math.cos(rotAngle);
        const sinA = Math.sin(rotAngle);
        const rx = tx * cosA + tz * sinA;
        const rz = -tx * sinA + tz * cosA;
        tx = rx; tz = rz;
      }

      if (isDispersed && state === "HEART_PULSE") {
        tx = this.disperseX; ty = this.disperseY; tz = this.disperseZ;
        this.shimmer += this.shimmerSpeed;
      }

      this.x += (tx - this.x) * this.lerpSpeed;
      this.y += (ty - this.y) * this.lerpSpeed;
      this.z += (tz - this.z) * this.lerpSpeed;

      if (state === "HEART_PULSE" || state === "FIGURES_HOLD") {
        this.x += (Math.random() - 0.5) * 0.6;
        this.y += (Math.random() - 0.5) * 0.6;
      }
    }
    
    this.alpha += this.sparkle * this.sparkleDir;
    if (this.alpha > 1 || this.alpha < 0.3) this.sparkleDir *= -1;
  }
}

class EnvParticle {
  constructor(type) { this.type = type; this.init(); }
  init() {
    if (this.type === 'bokeh') {
      this.x = (Math.random() - 0.5) * canvas.width * 1.5;
      this.y = (Math.random() - 0.5) * canvas.height * 1.5;
      this.z = 200 + Math.random() * 400;
      this.size = Math.random() * 60 + 30; // Thu nhỏ bokeh
      this.alpha = 0; this.maxAlpha = Math.random() * 0.05;
      this.vx = (Math.random() - 0.5) * 0.2; this.vy = (Math.random() - 0.5) * 0.2;
    } else if (this.type === 'floater') {
      this.x = (Math.random() - 0.5) * canvas.width;
      this.y = (Math.random() - 0.5) * canvas.height;
      this.z = (Math.random() - 0.5) * 500;
      this.size = Math.random() * 1.2 + 0.2;
      this.alpha = 0; this.maxAlpha = Math.random() * 0.2;
      this.vx = (Math.random() - 0.5) * 0.1; this.vy = (Math.random() - 0.5) * 0.1;
    } else if (this.type === 'rising') {
      this.x = (Math.random() - 0.5) * canvas.width;
      this.y = canvas.height * 0.5 + Math.random() * 100;
      this.z = (Math.random() - 0.5) * 500;
      this.size = Math.random() * 1.0 + 0.3; // Hạt bay lên li ti
      this.vx = (Math.random() - 0.5) * 0.4;
      this.vy = -(Math.random() * 1.2 + 0.6);
      this.alpha = 0; this.maxAlpha = Math.random() * 0.6 + 0.4;
    } else if (this.type === 'dust') {
      this.x = (Math.random() - 0.5) * canvas.width;
      this.y = (Math.random() - 0.5) * canvas.height;
      this.z = (Math.random() - 0.5) * 800;
      this.size = Math.random() * 1.5 + 0.5; // Tăng kích thước
      this.alpha = 0; this.maxAlpha = Math.random() * 0.8 + 0.2; // Rực rỡ hơn
      this.vx = (Math.random() - 0.5) * 0.1; this.vy = (Math.random() - 0.5) * 0.1;
    } else { // smoke
      this.x = (Math.random() - 0.5) * 400;
      this.y = 200 + Math.random() * 150;
      this.z = (Math.random() - 0.5) * 300;
      this.vx = (Math.random() - 0.5) * 0.4; this.vy = -Math.random() * 0.8 - 0.1;
      this.alpha = 0;
      this.maxAlpha = Math.random() * 0.08;
      this.size = Math.random() * 30 + 15;
    }
    this.life = 1; this.decay = Math.random() * 0.003 + 0.001;
  }
  update() {
    this.x += this.vx; this.y += this.vy; this.life -= this.decay;
    if (this.alpha < this.maxAlpha && this.life > 0.4) this.alpha += 0.005;
    if (this.life <= 0.4) this.alpha -= 0.005;
    if (this.life <= 0) this.init();
  }
  draw() {
    const perspective = fieldOfView / (fieldOfView + this.z);
    const px = canvas.width / 2 + this.x * perspective;
    const py = canvas.height / 2 + this.y * perspective;
    ctx.save();

    let finalAlpha = this.alpha * perspective;
    if (this.type === 'rising') {
      const fadeY = (canvas.height / 2 + this.y * perspective) / canvas.height;
      finalAlpha *= (1 - fadeY);
    }

    ctx.globalAlpha = Math.max(0, finalAlpha);
    ctx.beginPath();
    const isSphere = state.includes("SPHERE") || state.includes("MORPH_TO_HEART");
    if (this.type === 'smoke') {
      const g = ctx.createRadialGradient(px, py, 0, px, py, this.size * perspective);
      g.addColorStop(0, isSphere ? "rgba(180,220,255,0.4)" : "rgba(255,180,200,0.2)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g; ctx.arc(px, py, this.size * perspective, 0, Math.PI * 2);
    } else {
      let gl = "white"; 
      if (this.type === 'rising') gl = "#ffffff";
      if (isSphere) gl = "#7df9ff"; 
      ctx.fillStyle = this.type === 'floater' ? "rgba(255,255,255,0.5)" : gl;
      ctx.arc(px, py, this.size * perspective, 0, Math.PI * 2);
    }
    ctx.fill(); ctx.restore();
  }
}

function drawNebula() {
  ctx.save();
  const t = Date.now() * 0.0002;
  const isSphere = state.includes("SPHERE") || state.includes("MORPH_TO_HEART");
  const cx = canvas.width / 2 + Math.sin(t) * 200;
  const cy = canvas.height / 2 + Math.cos(t * 0.6) * 150;
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 800);
  const col = isSphere ? "rgba(20,40,100,0.1)" : "rgba(40,15,25,0.08)";
  g.addColorStop(0, col);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.globalCompositeOperation = "screen";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.restore();
}

function drawHeartShadow() {
  if (!(state.includes("HEART") || state.includes("FIGURE"))) return;
  const cx = canvas.width / 2, cy = canvas.height / 2;
  ctx.save();
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 650);
  g.addColorStop(0, "rgba(255, 120, 160, 0.35)"); 
  g.addColorStop(0.5, "rgba(255, 60, 100, 0.05)");
  g.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = g;
  ctx.globalCompositeOperation = "screen";
  ctx.globalAlpha = 0.9;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.restore();
}

function drawHeartOutline(pulseIntensity) {
  if (!(state.includes("HEART") || state.includes("MORPH") || state.includes("FIGURE"))) return;
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  const glowRadius = 200 + pulseIntensity * 10;
  const glowAlpha = Math.min(0.28, 0.16 + pulseIntensity * 0.05);

  ctx.save();
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, glowRadius);
  glow.addColorStop(0, `rgba(255, 140, 180, ${glowAlpha})`);
  glow.addColorStop(0.35, `rgba(255, 120, 160, ${glowAlpha * 0.75})`);
  glow.addColorStop(1, "rgba(255, 120, 160, 0)");
  ctx.fillStyle = glow;
  ctx.globalCompositeOperation = "screen";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.restore();

}

function getHeartPoint(t) {
  const x = 16 * Math.pow(Math.sin(t), 3) * 1.62;
  const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 1.25;
  return { x, y };
}

function drawImageInSphere(opacity = 1) {
  if (!imageReady || !userImg.complete || opacity <= 0) return;
  const cx = canvas.width / 2, cy = canvas.height / 2, r = 200;
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(userImg, cx - r, cy - r, r * 2, r * 2);
  const vg = ctx.createRadialGradient(cx, cy, r * 0.5, cx, cy, r);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, "rgba(0,0,0,0.88)");
  ctx.fillStyle = vg;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.restore();
}

function initFigurePoints() {
  const offCanvas = document.createElement("canvas");
  offCanvas.width = 600;
  offCanvas.height = 600;
  const oCtx = offCanvas.getContext("2d", { willReadFrequently: true });
  
  // Xóa đi phần thừa để vẽ mượt hơn
  oCtx.clearRect(0, 0, 600, 600);
  oCtx.fillStyle = "white";
  oCtx.strokeStyle = "white";
  oCtx.lineCap = "round";
  oCtx.lineJoin = "round";

  // --- NAM (Bên phải) ---
  // Đầu Nam
  oCtx.beginPath();
  oCtx.arc(370, 120, 22, 0, Math.PI * 2);
  oCtx.fill();
  
  // Thân hình Nam (Rộng và thẳng)
  oCtx.lineWidth = 18;
  oCtx.beginPath();
  oCtx.moveTo(370, 142);
  oCtx.lineTo(370, 260);
  oCtx.stroke();
  
  // Chân Nam
  oCtx.lineWidth = 14;
  oCtx.beginPath();
  oCtx.moveTo(370, 255);
  oCtx.lineTo(350, 420);
  oCtx.stroke();
  oCtx.beginPath();
  oCtx.moveTo(370, 255);
  oCtx.lineTo(395, 420);
  oCtx.stroke();
  
  // Cánh tay phải để tự nhiên
  oCtx.lineWidth = 12;
  oCtx.beginPath();
  oCtx.moveTo(370, 160);
  oCtx.bezierCurveTo(390, 190, 400, 230, 395, 260);
  oCtx.stroke();

  // --- NỮ (Bên trái) ---
  // Đầu Nữ
  oCtx.beginPath();
  oCtx.arc(230, 120, 20, 0, Math.PI * 2);
  oCtx.fill();
  
  // Tóc dài bồng bềnh sau lưng
  oCtx.beginPath();
  oCtx.moveTo(230, 100);
  oCtx.bezierCurveTo(200, 100, 185, 140, 200, 190);
  oCtx.bezierCurveTo(205, 210, 215, 240, 215, 240);
  oCtx.bezierCurveTo(225, 240, 235, 180, 235, 140);
  oCtx.fill();
  
  // Thân trên Nữ (Thon gọn hơn)
  oCtx.lineWidth = 13;
  oCtx.beginPath();
  oCtx.moveTo(230, 140);
  oCtx.lineTo(230, 210);
  oCtx.stroke();
  
  // Váy (Xòe ra hình chuông)
  oCtx.beginPath();
  oCtx.moveTo(230, 200);   // Eo
  oCtx.lineTo(185, 350);   // Xòe trái
  oCtx.bezierCurveTo(230, 365, 250, 365, 275, 350); // Mép váy
  oCtx.closePath();
  oCtx.fill();
  
  // Chân dưới váy
  oCtx.lineWidth = 10;
  oCtx.beginPath();
  oCtx.moveTo(215, 350);
  oCtx.lineTo(210, 420);
  oCtx.stroke();
  oCtx.beginPath();
  oCtx.moveTo(245, 350);
  oCtx.lineTo(250, 420);
  oCtx.stroke();
  
  // Cánh tay trái Nữ để tự nhiên
  oCtx.lineWidth = 10;
  oCtx.beginPath();
  oCtx.moveTo(230, 160);
  oCtx.bezierCurveTo(210, 190, 195, 230, 200, 260);
  oCtx.stroke();

  // --- NẮM TAY Ở GIỮA ---
  oCtx.lineWidth = 12;
  // Tay phải Nữ đưa ra
  oCtx.beginPath();
  oCtx.moveTo(230, 160);
  oCtx.bezierCurveTo(260, 190, 280, 240, 300, 240);
  oCtx.stroke();
  
  // Tay trái Nam đưa ra đón lấy
  oCtx.beginPath();
  oCtx.moveTo(370, 160);
  oCtx.bezierCurveTo(340, 190, 320, 240, 300, 240);
  oCtx.stroke();

  // Khớp bàn tay đan vào nhau
  oCtx.beginPath();
  oCtx.arc(300, 240, 9, 0, Math.PI * 2);
  oCtx.fill();

  // Vài hạt sao bay lấp lánh (vẽ tách biệt để không bị dính nét)
  oCtx.beginPath(); oCtx.arc(270, 90, 5, 0, Math.PI*2); oCtx.fill();
  oCtx.beginPath(); oCtx.arc(330, 95, 6, 0, Math.PI*2); oCtx.fill();
  oCtx.beginPath(); oCtx.arc(300, 215, 4.5, 0, Math.PI*2); oCtx.fill();

  const imgData = oCtx.getImageData(0, 0, 600, 600).data;
  for (let y = 0; y < 600; y += 3) {
    for (let x = 0; x < 600; x += 3) {
      if (imgData[(y * 600 + x) * 4 + 3] > 128) {
        figurePoints.push({
          x: (x - 300) * 1.5,
          y: (y - 300) * 1.5 - 20,
          z: (Math.random() - 0.5) * 60
        });
      }
    }
  }
}

function initParticles() {
  initFigurePoints();
  heartParticles.length = 0;
  for (let i = 0; i < particleCount; i++) {
    const p = new Particle();
    const scale = 13.0;

    const numRim = 2500;
    if (i < numRim) {
      p.isRim = true;
      const ht = (i / numRim) * Math.PI * 2;
      const hp = getHeartPoint(ht);
      p.heartX = hp.x * scale;
      p.heartY = hp.y * scale;
      p.color = rimColors[Math.floor(Math.random() * rimColors.length)];
      p.size = Math.random() * 1.5 + 2.0; 
    } else {
      p.isRim = false;
      const ht = Math.random() * Math.PI * 2;
      // Dịch tâm nội suy xuống (y = -6) để xoá đi vệt đường trắng tụ lại ở giữa khe tim
      const hr = Math.sqrt(Math.random());
      const hp = getHeartPoint(ht);
      p.heartX = hp.x * hr * scale;
      p.heartY = (hp.y + 6) * hr * scale - 6 * scale;

      if (Math.abs(hp.x) < 0.6 && Math.random() > 0.7) {
        p.color = rimColors[Math.floor(Math.random() * rimColors.length)];
        p.size = Math.random() * 1.5 + 0.8;
      } else {
        p.color = heartColors[Math.floor(Math.random() * heartColors.length)];
        p.size = Math.random() * 3.5 + 1.5;
      }
    }
    p.heartZ = (Math.random() - 0.5) * 200;
    
    // Sphere target
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const radius = 230;
    p.sphereX = radius * Math.sin(phi) * Math.cos(theta);
    p.sphereY = radius * Math.sin(phi) * Math.sin(theta);
    p.sphereZ = radius * Math.cos(phi);

    // Figure target
    if (figurePoints.length > 0) {
      const fp = figurePoints[Math.floor(Math.random() * figurePoints.length)];
      p.figureX = fp.x + (Math.random() - 0.5) * 2.5; 
      p.figureY = fp.y + (Math.random() - 0.5) * 2.5;
      p.figureZ = fp.z;
    }

    heartParticles.push(p);
  }
  heartParticles.forEach(p => p.setShape('SPHERE'));
}

function initEnv() {
  for (let i = 0; i < 20; i++) envParticles.push(new EnvParticle('smoke'));
  for (let i = 0; i < 450; i++) envParticles.push(new EnvParticle('dust')); 
  for (let i = 0; i < 80; i++) envParticles.push(new EnvParticle('rising'));
  for (let i = 0; i < 30; i++) envParticles.push(new EnvParticle('floater'));
  for (let i = 0; i < 15; i++) envParticles.push(new EnvParticle('bokeh'));
}

function getHeartScale(t) {
  // Thay đổi tốc độ: t tăng ~2.1 mỗi giây. (t * 0.4) => ~0.84 chu kì/giây (~50-60 nhịp/phút)
  // Tạo nhịp đập "Lub - Dub" chân thực: Đập nhanh 2 nhịp rồi nghỉ dài
  const cycle = (t * 0.4) % 1; 
  if (cycle < 0.05) return 1.0 - cycle * 1.6; // Co nhẹ lấy đà xuống 0.92
  if (cycle < 0.18) return 0.92 + (cycle - 0.05) * 3.2; // Bùng nổ (Lub) căng lên 1.33
  if (cycle < 0.35) return 1.33 - (cycle - 0.18) * 1.8; // Trùng xuống 1.02
  if (cycle < 0.45) return 1.02 + Math.sin((cycle - 0.35) * Math.PI * 10) * 0.08; // Nhịp phụ (Dub) hơi phập phồng
  if (cycle < 0.50) return 1.02 - (cycle - 0.45) * 0.4; // Trở lại 1.0
  return 1.0; // Khoảng nghỉ ngưng đọng tạo sự chân thực
}

function drawCenterHeart() {
  if (!(state.includes("FIGURE") || state === "HEART_PULSE" || state.includes("MORPH"))) return;

  let glowAlpha = 0;
  if (state === "MORPH_TO_FIGURES") {
    glowAlpha = Math.min(1, stateTimer / 100);
  } else if (state === "FIGURES_HOLD") {
    glowAlpha = 1;
  } else if (state === "MORPH_TO_HEART") {
    glowAlpha = Math.max(0, 1 - stateTimer / 80);
  }
  
  // Dứt khoát xóa tim nhỏ khi tim to đã hình thành xong
  if (state === "HEART_PULSE") glowAlpha = 0;

  if (glowAlpha <= 0) return;

  ctx.save();
  const t = Date.now() * 0.005;
  const pulse = 1 + Math.sin(t * 2) * 0.12;
  const centerScale = (state === "HEART_PULSE") ? (1.1 + Math.sin(t * 4) * 0.06) : pulse;

  const hx = canvas.width / 2;
  const hy = canvas.height / 2 - 190;
  const hs = 1.35 * centerScale;

  ctx.translate(hx, hy);
  ctx.scale(hs, hs);
  
  ctx.shadowBlur = 20 + Math.abs(Math.sin(t * 4)) * 18;
  ctx.shadowColor = "rgba(255, 90, 140, " + glowAlpha * 0.85 + ")";
  
  const g = ctx.createLinearGradient(0, -30, 0, 30);
  g.addColorStop(0, "rgba(255, 220, 230, " + glowAlpha + ")");
  g.addColorStop(1, "rgba(255, 80, 120, " + (glowAlpha * 0.95) + ")");
  
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, 30);
  ctx.bezierCurveTo(-36, 0, -36, -26, 0, -10);
  ctx.bezierCurveTo(36, -26, 36, 0, 0, 30);
  ctx.fill();

  ctx.restore();
}

let rotAngle = 0, time = 0;
function animate() {
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "rgba(0,0,0,0.85)"; 
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  time += 0.035; 
  const isPulsing = state === "HEART_PULSE";
  const scale = isPulsing ? getHeartScale(time) : 1;
  const pulseIntensity = isPulsing ? (scale - 1) * 6 : 0;
  
  if (state === "SPHERE_HOLD" || state.includes("MORPH")) rotAngle += 0.007;

  drawNebula();
  drawHeartShadow();
  drawHeartOutline(pulseIntensity);
  stateTimer++;

  // STATE MACHINE - Theo yêu cầu: Cầu -> Hình Người -> Trái Tim đập mãi mãi
  if (state === "RAYS" && stateTimer > 120) {
    state = "FORM_SPHERE"; stateTimer = 0;
    heartParticles.forEach(p => p.setShape('SPHERE'));
  }
  else if (state === "FORM_SPHERE" && stateTimer > 150) {
    state = "SPHERE_HOLD"; stateTimer = 0;
  }
  else if (state === "SPHERE_HOLD" && stateTimer > 350) { 
    state = "MORPH_TO_FIGURES"; stateTimer = 0;
    heartParticles.forEach(p => { p.startSwirl(); p.setShape('FIGURE'); });
  }
  else if (state === "MORPH_TO_FIGURES" && stateTimer > 150) {
    state = "FIGURES_HOLD"; stateTimer = 0;
  }
  else if (state === "FIGURES_HOLD" && stateTimer > 400) {
    state = "MORPH_TO_HEART"; stateTimer = 0;
    heartParticles.forEach(p => { p.startSwirl(); p.setShape('HEART'); });
  }
  else if (state === "MORPH_TO_HEART" && stateTimer > 150) {
    state = "HEART_PULSE"; stateTimer = 0;
  }
  // Dừng lại và lặp ở HEART_PULSE mãi mãi

  envParticles.forEach(p => { p.update(); p.draw(); });

  if (state === "SPHERE_HOLD" || state === "FORM_SPHERE") {
    const prog = Math.min(1, stateTimer / 90);
    drawImageInSphere(prog * 0.9);
  } else if (state === "MORPH_TO_FIGURES") {
    // Fade ảnh dần đi
    drawImageInSphere(Math.max(0, 1 - stateTimer / 60) * 0.9);
  }

  ctx.globalCompositeOperation = (state === "HEART_PULSE" || state === "FORM_HEART" || state === "RAYS" || state.includes("FIGURE") || state.includes("MORPH")) ? "lighter" : "source-over";

  let currentLimit = state.includes("SPHERE") ? sphereLimit :
    (state === "MORPH_TO_FIGURES" ? Math.floor(sphereLimit + (particleCount - sphereLimit) * Math.min(1, stateTimer / 100)) :
    particleCount);

  const batches = {};

  for (let i = 0; i < currentLimit; i++) {
    const p = heartParticles[i];
    p.update(scale, rotAngle);

    const perspective = fieldOfView / (fieldOfView + p.z);
    const px = canvas.width / 2 + p.x * perspective;
    const py = canvas.height / 2 + p.y * perspective;
    if (px < -20 || px > canvas.width + 20 || py < -20 || py > canvas.height + 20) continue;

    let finalAlpha = Math.min(1, (p.alpha + pulseIntensity * 0.35) * perspective);
    if (state.includes("HEART") || state.includes("FIGURE")) {
      finalAlpha *= (p.isRim ? 0.8 : 0.5);
      finalAlpha *= (0.7 + Math.sin(p.shimmer) * 0.3);
    }

    const alphaKey = Math.floor(finalAlpha * 10) / 10;

    if (state.includes("HEART") && p.isRim) {
      const brightKey = `RIM_BRIGHT_${alphaKey}`;
      if (!batches[brightKey]) batches[brightKey] = { color: p.color, alpha: Math.min(1, alphaKey * 1.25), particles: [] };
      batches[brightKey].particles.push({ px, py, s: p.size * perspective * 1.1 });
    } else {
      let pColor = p.color;
      let pSize = p.size * perspective;

      if ((state.includes("HEART") || state.includes("FIGURE") || state.includes("MORPH")) && p.isSpark) {
        pColor = "#ffffff";
        pSize *= 1.4;
      }

      const batchKey = `${pColor}_${alphaKey}`;
      if (!batches[batchKey]) batches[batchKey] = { color: pColor, alpha: alphaKey, particles: [] };

      const sizeFactor = (p.isRim && state.includes("HEART")) ? 1.35 : 1;
      batches[batchKey].particles.push({ px, py, s: pSize * sizeFactor });
    }
  }

  for (const key in batches) {
    const batch = batches[key];
    ctx.globalAlpha = batch.alpha;
    ctx.fillStyle = batch.color;
    ctx.beginPath();

    for (let j = 0; j < batch.particles.length; j++) {
      const b = batch.particles[j];
      if (b.s < 2.2) {
        ctx.rect(b.px - b.s, b.py - b.s, b.s * 2, b.s * 2);
      } else {
        ctx.moveTo(b.px + b.s, b.py);
        ctx.arc(b.px, b.py, b.s, 0, Math.PI * 2);
      }
    }
    ctx.fill();
  }

  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";

  requestAnimationFrame(animate);
}

window.addEventListener("keydown", (e) => {
  if (e.code === "KeyD" || e.code === "Space") {
    if (state === "HEART_PULSE") {
      isDispersed = !isDispersed;
    }
  }
});

initParticles();
initEnv();
animate();

window.addEventListener("resize", () => {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  initParticles(); initEnv();
  state = "RAYS"; stateTimer = 0;
});
