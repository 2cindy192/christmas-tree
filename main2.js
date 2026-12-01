(function () {
'use strict';

var canvas = document.getElementById('c');
var ctx = canvas.getContext('2d');
var TAU = Math.PI * 2;
var W, H, dpr, focal;
var CAM_D = 34;
var CAM_Y = -1;

var treePoints = [], orbitPoints = [], snowflakes = [], petals = [], meteors = [];
var sprites = [];
var starSprites = [];
var starParticles = [], starRing = [];
var STAR_PALETTE = [
    [216, 191, 255], [232, 216, 255], [244, 236, 255], [200, 166, 255]
];
var PALETTE = [
    [206, 172, 255], [230, 214, 255], [244, 238, 255],
    [180, 130, 255], [212, 190, 246], [216, 160, 255]
];

// ---- 樱花花瓣配色 ----
var SAKURA_COLORS = ['#ffd9e8', '#ffc4da', '#ff9ecb', '#ffe8f1', '#ffb3d1'];

// ---- 融合元素：爱心 / 地面光圈 / 背景星光 ----
var heartParticles = [], ringParticles = [], bgStars = [];
var HEART_PALETTE = [[255, 130, 205], [238, 162, 232], [255, 100, 188]];
var heartSprites = [];

// ---- 信藏在星星里（点击树顶星星打开） ----
var starPos = { x: 0, y: 0, s: 1, visible: false, ready: false, hovered: false };
var mouse = { x: -9999, y: -9999 };

// ---- 开场：两条反向的星星轨迹 ----
// 轨迹一（克莱因蓝）：盘旋上升，逐一点亮轨道上的年份文字
var SPIRAL_START = 0.6;
var TEXT_DUR = 5.4;
var TRAIL_TURNS = 4;
// 轨迹二（紫色）：自顶端反向下行，点亮圣诞树主体（不超前于轨迹范围）
var STAR_T = SPIRAL_START + TEXT_DUR;   // 顶端汇合成星
var TREE_START = STAR_T + 0.35;
var TREE_DUR = 6.5;

// ---- 十颗跟随主轨迹的小星星：开场与轨迹同行，树亮起时从树顶主星发射 ----
var BURST_STARS = [];

// ---- 点击树身切换为跳动爱心模式 ----
var heartMode = false;
var heartMorph = 0;
var heartPointPos = [];
var heartReadyNow = false;

// ---- 树周围的五个闪光小星星（可点开查看图片） ----
var GIFT_SRCS = ['gifts/star1.jpg', 'gifts/star2.jpg', 'gifts/star3.jpg', 'gifts/star4.jpg', 'gifts/star5.jpg', 'gifts/star6.jpg'];
var giftImgs = [];
function loadGiftImgs() {
    for (var gi = 0; gi < GIFT_SRCS.length; gi++) {
        var gim = new Image();
        gim.src = GIFT_SRCS[gi];
        giftImgs.push(gim);
    }
}
// 延迟加载照片，避免阻塞首屏
setTimeout(loadGiftImgs, 2500);
var GIFT_STARS = [];
var giftReadyNow = false;

function rand(max, min) {
    if (min === undefined) min = 0;
    return min + Math.random() * (max - min);
}

function edgePos() {
    var e = Math.random();
    if (e < 0.25) return [rand(W * 1.2, -W * 0.1), rand(-H * 0.12, -H * 0.02)];
    if (e < 0.5) return [rand(W * 1.2, -W * 0.1), rand(H * 1.12, H * 1.02)];
    if (e < 0.75) return [rand(-W * 0.12, -W * 0.02), rand(H * 1.2, -H * 0.2)];
    return [rand(W * 1.02, W * 1.12), rand(H * 1.2, -H * 0.2)];
}

function makeSprite(rgb) {
    var s = 64, cv = document.createElement('canvas');
    cv.width = cv.height = s;
    var g = cv.getContext('2d');
    var grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.13, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0.95)');
    grad.addColorStop(0.38, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0.3)');
    grad.addColorStop(1, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
    return cv;
}

function buildStar() {
    starParticles = [];
    // 五角星轮廓（外径 1，内径 0.42）
    var verts = [];
    for (var k = 0; k < 10; k++) {
        var a0 = (k % 2 === 0 ? -90 + (k / 2) * 72 : -54 + ((k - 1) / 2) * 72) * Math.PI / 180;
        var r0 = k % 2 === 0 ? 1 : 0.42;
        verts.push([Math.cos(a0) * r0, Math.sin(a0) * r0]);
    }
    function inside(x, y) {
        var ok = false;
        for (var i = 0, j = 9; i < 10; j = i++) {
            var xi = verts[i][0], yi = verts[i][1], xj = verts[j][0], yj = verts[j][1];
            if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ok = !ok;
        }
        return ok;
    }
    var count = 560, tries = 0;
    while (starParticles.length < count && tries < count * 10) {
        tries++;
        var x = rand(1, -1), y = rand(1, -1);
        if (!inside(x, y)) continue;
        var d = Math.sqrt(x * x + y * y);
        starParticles.push({
            x: x, y: y,
            c: Math.floor(Math.random() * starSprites.length),
            phase: rand(TAU),
            ts: rand(2.5, 0.8),
            size: rand(0.16, 0.055) * (1 - d * 0.35)
        });
    }
    starRing = [];
    for (var r = 0; r < 26; r++) {
        starRing.push({
            a: rand(TAU),
            r: rand(1.32, 1.02),
            spd: rand(0.9, 0.35) * (Math.random() < 0.5 ? -1 : 1),
            phase: rand(TAU),
            c: Math.floor(Math.random() * starSprites.length),
            size: rand(0.14, 0.06)
        });
    }
}

function roundRectPath(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
}

function buildGiftStars() {
    var cfg = [
        { r: 2.4, amp: 1.1, spd: 0.6, hspd: 0.9 },
        { r: 2.8, amp: 1.3, spd: -0.55, hspd: 0.7 },
        { r: 2.2, amp: 0.9, spd: 0.65, hspd: 1.0 },
        { r: 3.0, amp: 1.2, spd: -0.5, hspd: 0.8 },
        { r: 2.6, amp: 1.0, spd: 0.58, hspd: 0.85 },
        { r: 2.5, amp: 1.1, spd: 0.62, hspd: 0.9 }
    ];
    GIFT_STARS = [];
    for (var i = 0; i < cfg.length; i++) {
        GIFT_STARS.push({
            r: cfg[i].r,
            amp: cfg[i].amp,
            spd: cfg[i].spd,
            hspd: cfg[i].hspd,
            a0: rand(TAU),
            ph: rand(TAU),
            sx: 0, sy: 0, rad: 28,
            vis: false, hover: false
        });
    }
}

function buildHeart() {
    heartParticles = [];
    var count = 170, tries = 0;
    while (heartParticles.length < count && tries < count * 25) {
        tries++;
        var x = rand(1.5, -1.5), y = rand(1.5, -1.5);
        var f = Math.pow(x * x + y * y - 1, 3) - x * x * Math.pow(y, 3);
        if (f > 0) continue;
        var d = Math.sqrt(x * x + y * y);
        heartParticles.push({
            x: x,
            y: y,
            z: rand(0.16, -0.16),
            phase: rand(TAU),
            c: Math.floor(Math.random() * HEART_PALETTE.length),
            size: rand(0.17, 0.07) * Math.max(0.35, 1.15 - 0.5 * d)
        });
    }
}

function buildRingParticles() {
    ringParticles = [];
    var rings = [8.2, 9.6, 11.0, 12.4];
    for (var i = 0; i < 180; i++) {
        var ring = rings[i % rings.length];
        var theta = rand(TAU);
        var r = ring + rand(0.35, -0.35);
        ringParticles.push({
            x: Math.cos(theta) * r,
            z: Math.sin(theta) * r,
            phase: rand(TAU),
            size: rand(0.09, 0.045)
        });
    }
}

function buildBgStars() {
    bgStars = [];
    for (var i = 0; i < 130; i++) {
        bgStars.push({
            x: rand(20, -20),
            y: rand(2, 16),
            z: rand(20, -20),
            phase: rand(TAU),
            speed: rand(1.5, 0.4),
            size: rand(0.11, 0.05)
        });
    }
}

function buildBurstStars() {
    BURST_STARS = [];
    for (var i = 0; i < 10; i++) {
        BURST_STARS.push({
            a0: rand(TAU),
            spd: (i < 5 ? rand(0.5, 0.25) : 0) * (i % 2 === 0 ? 1 : -1),
            r: i < 5 ? 8.2 + 0.6 * i : 11 + 0.5 * (i - 5),
            y: i < 5 ? -6.5 + 3.2 * i : -8 + 2.6 * (i - 5)
        });
    }
}

function heartF(x, y, z) {
    var a = x * x + 2.25 * y * y + z * z - 1;
    return a * a * a - x * x * z * z * z - 0.1125 * y * y * z * z * z;
}

function buildHeartTargets() {
    heartPointPos = [];
    var s = 5.2, yc = -0.6;
    var need = treePoints.length;
    for (var i = 0; i < need; i++) {
        // 随机方向 → 二分求 3D 爱心表面点（镂空立体）
        var th = rand(TAU);
        var ph2 = Math.acos(rand(1, -1));
        var dx = Math.sin(ph2) * Math.cos(th);
        var dy = Math.sin(ph2) * Math.sin(th);
        var dz = Math.cos(ph2);
        var lo = 0, hi = 1.6;
        for (var it = 0; it < 26; it++) {
            var mid = (lo + hi) / 2;
            if (heartF(dx * mid, dy * mid, dz * mid) < 0) lo = mid; else hi = mid;
        }
        var rr = (lo + hi) / 2;
        var wx = dx * rr * s;
        var wy = yc + dz * rr * s;
        var wz = dy * rr * s;
        // 形成顺序：螺旋角 + 高度 → 延迟（形成过程像树的点亮波一样扫过）
        var ang = Math.atan2(wz, wx);
        var dh = (wy - yc) / (s * 1.4);
        var d = 0.6 * ((ang + Math.PI) / TAU) + 0.4 * ((dh + 1) / 2);
        heartPointPos.push({ x: wx, y: wy, z: wz, d: Math.max(0, Math.min(1, d)) });
    }
}

// ---- 极夜星空背景 ----
var skyStars = [];

function buildSkyStars() {
    skyStars = [];
    for (var i = 0; i < 200; i++) {
        skyStars.push({
            x: rand(W, 0),
            y: rand(H * 0.78, 0),
            r: rand(2.2, 0.5),
            ph: rand(TAU),
            sp: rand(2.2, 0.6),
            a: rand(0.5, 0.15),
            cross: Math.random() < 0.08
        });
    }
}

function drawSkyStars(time) {
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < skyStars.length; i++) {
        var s = skyStars[i];
        var tw = 0.5 + 0.5 * Math.sin(time * s.sp + s.ph);
        var a = s.a * (0.4 + 0.6 * tw);
        ctx.globalAlpha = Math.min(1, a);
        ctx.fillStyle = '#eef2ff';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * (0.7 + 0.5 * tw), 0, TAU);
        ctx.fill();
        if (s.cross && tw > 0.7) {
            ctx.globalAlpha = Math.min(1, a * 1.2);
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 0.8;
            var L = s.r * 4;
            ctx.beginPath();
            ctx.moveTo(s.x - L, s.y);
            ctx.lineTo(s.x + L, s.y);
            ctx.moveTo(s.x, s.y - L);
            ctx.lineTo(s.x, s.y + L);
            ctx.stroke();
        }
    }
}

function buildScene() {
    treePoints = [];
    var total = 7200;
    var strings = 3, turns = 27;
    for (var i = 0; i < total; i++) {
        var st = i % strings;
        var t = Math.floor(i / strings) / (total / strings);
        var radius = 6.9 * Math.pow(1 - t, 0.85) + 0.45;
        var ang = t * turns * TAU + st * TAU / strings;
        var j = 0.14;
        var ep = edgePos();
        var ornament = Math.random() < 0.035;
        treePoints.push({
            x: Math.cos(ang) * radius + rand(j, -j),
            y: -9 + t * 15.2 + rand(j, -j),
            z: Math.sin(ang) * radius + rand(j, -j),
            t: t,
            c: Math.floor(Math.random() * PALETTE.length),
            base: ornament ? rand(0.9, 1.25) : rand(0.15, 0.3),
            phase: rand(TAU),
            fade: t > 0.9 ? 1 - (t - 0.9) / 0.1 * 0.6 : 1,
            sx: ep[0],
            sy: ep[1]
        });
    }

    orbitPoints = [];
    for (var o = 0; o < 520; o++) {
        orbitPoints.push({
            a0: rand(TAU),
            r: rand(7.6, 2.2),
            y: rand(5.5, -8.5),
            spd: rand(0.9, 0.25) * (Math.random() < 0.5 ? -1 : 1),
            ws: rand(1.2, 0.3),
            ph: rand(TAU),
            c: Math.floor(Math.random() * PALETTE.length),
            size: rand(0.34, 0.14)
        });
    }

    snowflakes = [];
    for (var s = 0; s < 130; s++) {
        snowflakes.push({
            x: rand(W), y: rand(H),
            size: rand(6, 1.6),
            speed: rand(0.8, 0.25),
            swayA: rand(0.9, 0.15),
            swayF: rand(1.6, 0.5),
            swayP: rand(TAU),
            rot: rand(TAU),
            rs: rand(0.6, -0.6),
            alpha: rand(0.85, 0.35)
        });
    }

    petals = [];
    for (var p = 0; p < 90; p++) {
        petals.push({
            x: rand(W), y: rand(H),
            r: rand(4.5, 1.8), sp: rand(1.5, 0.4),
            sw: rand(TAU), rot: rand(TAU), rs: rand(0.05, -0.05),
            ci: Math.floor(Math.random() * SAKURA_COLORS.length)
        });
    }

    meteors = [];
    for (var m = 0; m < 4; m++) {
        meteors.push({
            t0: rand(9), dur: 1.1,
            x0: rand(W * 0.85, W * 0.2), y0: rand(H * 0.25, -H * 0.1),
            dx: rand(-0.42, -0.24) * W, dy: rand(0.45, 0.28) * H
        });
    }

    buildStar();
    buildGiftStars();
    buildHeart();
    buildRingParticles();
    buildBgStars();
    buildBurstStars();
    buildHeartTargets();
    buildSkyStars();
}

function resize() {
    W = window.innerWidth;
    H = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(W * dpr);
    canvas.height = Math.floor(H * dpr);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    focal = Math.max(760, H * 1.3);
    buildScene();
}

function project(x, y, z, angle) {
    var ca = Math.cos(angle), sa = Math.sin(angle);
    var xr = x * ca - z * sa;
    var zr = x * sa + z * ca;
    var scale = focal / (CAM_D - zr);
    return {
        x: W / 2 + xr * scale,
        y: H / 2 - (y - CAM_Y) * scale,
        scale: scale,
        z: zr
    };
}

function drawBackground(time, dt) {
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#05060f');
    g.addColorStop(0.55, '#0a0f22');
    g.addColorStop(0.85, '#100a1e');
    g.addColorStop(1, '#160a22');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // 柔和极光
    var ag = ctx.createLinearGradient(0, 0, 0, H * 0.55);
    ag.addColorStop(0, 'rgba(90,70,180,0.14)');
    ag.addColorStop(0.5, 'rgba(70,120,160,0.07)');
    ag.addColorStop(1, 'rgba(90,70,180,0)');
    ctx.fillStyle = ag;
    ctx.fillRect(0, 0, W, H * 0.55);

    // 极夜星空
    drawSkyStars(time);

    // 雪花：白色、旋转飘落
    ctx.globalCompositeOperation = 'source-over';
    for (var i = 0; i < snowflakes.length; i++) {
        var f = snowflakes[i];
        f.y += f.speed * dt * 60;
        f.x += Math.sin(f.swayF * time + f.swayP) * f.swayA;
        f.rot += f.rs * dt * 60;
        if (f.y > H + 12) { f.y = -12; f.x = rand(W); }
        drawSnowflake(f);
    }
}

function drawSnowflake(f) {
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.rot);
    ctx.globalAlpha = f.alpha;
    ctx.strokeStyle = '#ffffff';
    ctx.fillStyle = '#ffffff';
    if (f.size > 4.2) {
        // 六臂大雪花
        ctx.lineWidth = 1;
        for (var k = 0; k < 3; k++) {
            ctx.rotate(Math.PI / 3);
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(0, -f.size);
            ctx.moveTo(0, -f.size * 0.55);
            ctx.lineTo(f.size * 0.18, -f.size * 0.78);
            ctx.moveTo(0, -f.size * 0.55);
            ctx.lineTo(-f.size * 0.18, -f.size * 0.78);
            ctx.stroke();
        }
    } else {
        // 小雪花光点
        ctx.beginPath();
        ctx.arc(0, 0, f.size * 0.42, 0, TAU);
        ctx.fill();
    }
    ctx.restore();
}

function drawMeteors(time) {
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < meteors.length; i++) {
        var m = meteors[i];
        var ph = (time + m.t0) % 9;
        if (ph > m.dur) continue;
        var k = ph / m.dur;
        var x = m.x0 + m.dx * k;
        var y = m.y0 + m.dy * k;
        var tailX = x - m.dx * 0.12;
        var tailY = y - m.dy * 0.12;
        var a = Math.sin(k * Math.PI);
        var lg = ctx.createLinearGradient(tailX, tailY, x, y);
        lg.addColorStop(0, 'rgba(190,150,255,0)');
        lg.addColorStop(1, 'rgba(232,220,255,' + (0.9 * a) + ')');
        ctx.globalAlpha = 1;
        ctx.strokeStyle = lg;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(x, y);
        ctx.stroke();
        var sz = 16 * a;
        ctx.globalAlpha = a;
        ctx.drawImage(sprites[0], x - sz / 2, y - sz / 2, sz, sz);
    }
}

function drawGroundGlow(time, intro) {
    if (intro <= 0.01) return;
    var p = project(0, -10.2, 0, 0);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(W / 2, p.y);
    ctx.scale(1, 0.17);
    var pulse = 1 + 0.14 * Math.sin(time * 1.6);
    var R = focal * 0.44 * pulse;
    var g = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
    g.addColorStop(0, 'rgba(200,150,255,0.36)');
    g.addColorStop(0.45, 'rgba(160,100,240,0.13)');
    g.addColorStop(1, 'rgba(150,90,230,0)');
    ctx.globalAlpha = intro;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, TAU);
    ctx.fill();
    ctx.restore();
}

function drawTree(time, angle, treeT, morph) {
    if (treeT <= 0.001) return;
    ctx.globalCompositeOperation = 'lighter';
    var pts = treePoints;
    var breathe = 1 + 0.07 * Math.sin(time * 0.9);
    var heartbeat = 0.9 + 0.1 * Math.pow(Math.max(0, Math.sin(time * 1.8)), 6);
    var headH = 1 - treeT; // 轨迹头部高度（自顶向下）
    for (var i = 0; i < pts.length; i++) {
        var pt = pts[i];
        // 下行点亮：轨迹降到该高度以下时才亮，紧贴轨迹范围
        var d = pt.t - headH;
        var lit;
        if (treeT >= 1) lit = 1;
        else if (d <= -0.05) lit = 0;
        else if (d >= 0.08) lit = 1;
        else lit = (d + 0.05) / 0.13;
        if (lit <= 0.002) continue;

        var hp = morph > 0.001 ? heartPointPos[i] : null;
        var pi = 0;
        if (hp) pi = Math.min(1, Math.max(0, (morph - hp.d * 0.35) / 0.65));
        var formGlow = 0;
        if (hp && pi > 0.001 && pi < 0.999) formGlow = morph * Math.max(0, 1 - Math.abs(pi - 0.55) / 0.45);
        var tx = pt.x, ty = pt.y, tz = pt.z;
        if (hp && pi > 0.001) {
            tx = pt.x + (hp.x - pt.x) * pi;
            ty = pt.y + (hp.y - pt.y) * pi;
            tz = pt.z + (hp.z - pt.z) * pi;
        }
        if (morph > 0.01) {
            var beat = 1 + 0.09 * morph * Math.pow(Math.max(0, Math.sin(time * 2.2)), 4);
            tx *= beat;
            tz *= beat;
            ty = -0.6 + (ty + 0.6) * beat;
        }
        var p = project(tx * breathe, ty, tz * breathe, angle);
        var depth = (p.z + 8) / 15;
        if (depth < 0) depth = 0;
        if (depth > 1) depth = 1;
        var twinkle = 0.5 + 0.5 * Math.sin(time * 4 + pt.phase);
        var wave = 0.5 + 0.5 * Math.sin(time * 3.5 - pt.t * 26);
        var spark = Math.pow(Math.max(0, Math.sin(time * 2.2 + pt.phase * 2)), 16);
        // 轨迹经过时额外增亮（点亮波）
        var boost = 0;
        if (treeT < 1 && d > -0.04 && d < 0.12) boost = 1.2 * Math.max(0, 1 - Math.abs(d - 0.01) / 0.09);
        var glow = (0.4 + 0.35 * twinkle + 0.45 * wave * wave + 0.6 * spark) * heartbeat * (1 + boost + formGlow);
        var size = pt.base * p.scale * (0.8 + 0.4 * twinkle + 0.3 * wave + 0.5 * spark) * (1 - 0.15 * morph);
        if (size < 1) size = 1;
        if (pi <= 0.001) {
            ctx.globalAlpha = Math.min(1, glow * (0.4 + 0.6 * depth) * pt.fade * lit);
            ctx.drawImage(sprites[pt.c], p.x - size / 2, p.y - size / 2, size, size);
        } else if (pi >= 0.999) {
            ctx.globalAlpha = Math.min(1, glow * (0.4 + 0.6 * depth) * pt.fade * lit);
            ctx.drawImage(heartSprites[pt.c % heartSprites.length], p.x - size / 2, p.y - size / 2, size, size);
        } else {
            ctx.globalAlpha = Math.min(1, glow * (0.4 + 0.6 * depth) * pt.fade * lit * (1 - pi));
            ctx.drawImage(sprites[pt.c], p.x - size / 2, p.y - size / 2, size, size);
            ctx.globalAlpha = Math.min(1, glow * (0.4 + 0.6 * depth) * pt.fade * lit * pi);
            ctx.drawImage(heartSprites[pt.c % heartSprites.length], p.x - size / 2, p.y - size / 2, size, size);
        }
    }
}

function drawOrbits(time, angle, intro) {
    if (intro <= 0.005) return;
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < orbitPoints.length; i++) {
        var o = orbitPoints[i];
        var a = o.a0 + time * o.spd;
        var yy = o.y + Math.sin(time * o.ws + o.ph) * 0.6;
        var p = project(Math.cos(a) * o.r, yy, Math.sin(a) * o.r, angle);
        var tw = 0.5 + 0.5 * Math.sin(time * 3 + o.ph);
        var size = o.size * p.scale * (0.8 + 0.5 * tw);
        ctx.globalAlpha = (0.35 + 0.5 * tw) * 0.85;
        ctx.drawImage(sprites[o.c], p.x - size / 2, p.y - size / 2, size, size);
    }
}

function sakuraPath(c, r) {
    c.beginPath();
    c.moveTo(0, r);
    c.bezierCurveTo(-r * 0.85, r * 0.5, -r * 0.7, -r * 0.45, -r * 0.14, -r * 0.5);
    c.bezierCurveTo(-r * 0.06, -r * 0.38, -r * 0.02, -r * 0.32, 0, -r * 0.28);
    c.bezierCurveTo(r * 0.02, -r * 0.32, r * 0.06, -r * 0.38, r * 0.14, -r * 0.5);
    c.bezierCurveTo(r * 0.7, -r * 0.45, r * 0.85, r * 0.5, 0, r);
    c.closePath();
}

function drawPetals(dt) {
    ctx.globalCompositeOperation = 'source-over';
    for (var i = 0; i < petals.length; i++) {
        var p = petals[i];
        p.y += p.sp * dt * 60;
        p.x += Math.sin(p.sw + p.y * 0.01) * 0.5;
        p.rot += p.rs * dt * 60;
        if (p.y > H + 14) { p.y = -14; p.x = rand(W); }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = 0.8;
        ctx.fillStyle = SAKURA_COLORS[p.ci];
        sakuraPath(ctx, p.r);
        ctx.fill();
        ctx.restore();
    }
}

// 轨迹一：三条浅紫碎星轨迹同时盘旋上升，汇聚到顶点
function drawTextTrail(time, angle, textT) {
    if (textT <= 0.001 || textT >= 1) return;
    for (var t = 0; t < 3; t++) {
        drawTrailPath(time, angle, textT, starSprites, false, t * TAU / 3);
    }
}

// 轨迹二：紫色碎星自顶端反向下降，点亮树身
function drawTreeTrail(time, angle, treeT) {
    if (treeT <= 0.001 || treeT >= 1) return;
    drawTrailPath(time, angle, 1 - treeT, starSprites, true, 0);
}

function drawTrailPath(time, angle, headT, sprArr, reverse, angOff) {
    var breathe = 1 + 0.07 * Math.sin(time * 0.9);
    var tailLen = 0.3;
    var N = 60;
    ctx.globalCompositeOperation = 'lighter';

    // 碎星轨迹：头部亮、尾部渐隐的离散光点
    for (var i = 0; i <= N; i++) {
        var tt = headT - tailLen * (i / N);
        if (tt < 0 || tt > 1) break;
        var r = 6.9 * Math.pow(1 - tt, 0.85) + 0.45;
        var a = (reverse ? -1 : 1) * tt * TRAIL_TURNS * TAU + angOff;
        var p = project(Math.cos(a) * r * breathe, -9 + tt * 15.2, Math.sin(a) * r * breathe, angle);
        var k = 1 - i / N;
        var alpha = k * k;
        if (alpha <= 0.02) continue;
        var size = p.scale * 0.34 * (0.35 + 0.65 * k) * (i === 0 ? 1.6 : 1) + 2;
        ctx.globalAlpha = Math.min(1, alpha);
        var spr = sprArr[i % 2 === 0 ? 0 : 1];
        ctx.drawImage(spr, p.x - size / 2, p.y - size / 2, size, size);
    }

    // 头部大光晕
    var r0 = 6.9 * Math.pow(1 - headT, 0.85) + 0.45;
    var a0 = (reverse ? -1 : 1) * headT * TRAIL_TURNS * TAU + angOff;
    var ph = project(Math.cos(a0) * r0 * breathe, -9 + headT * 15.2, Math.sin(a0) * r0 * breathe, angle);
    var gw = ph.scale * 1.15;
    ctx.globalAlpha = 0.85;
    ctx.drawImage(sprArr[0], ph.x - gw / 2, ph.y - gw / 2, gw, gw);
}

// 四角闪光星（年份文字的标记）
function drawSparkleStar(x, y, s, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = alpha;
    ctx.shadowColor = 'rgba(235,215,255,0.85)';
    ctx.shadowBlur = s * 0.6;
    ctx.strokeStyle = '#f6eeff';
    ctx.lineWidth = Math.max(1, s * 0.12);
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.quadraticCurveTo(s * 0.12, -s * 0.12, s, 0);
    ctx.quadraticCurveTo(s * 0.12, s * 0.12, 0, s);
    ctx.quadraticCurveTo(-s * 0.12, s * 0.12, -s, 0);
    ctx.quadraticCurveTo(-s * 0.12, -s * 0.12, 0, -s);
    ctx.closePath();
    ctx.fillStyle = 'rgba(248,240,255,0.95)';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
}

function drawBurstStars(time, angle, textT, treeT) {
    var TREE_READY = TREE_START + TREE_DUR;
    var u = Math.min(1, Math.max(0, (time - TREE_READY) / 1.2));
    var ease = 1 - Math.pow(1 - u, 3);
    var breathe = 1 + 0.07 * Math.sin(time * 0.9);
    var headT = Math.min(textT, 1);
    var absorbed = Math.min(1, Math.max(0, (headT - 0.95) / 0.05));
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < BURST_STARS.length; i++) {
        var st = BURST_STARS[i];
        if (u <= 0.001) {
            // 一开始隐藏：轨迹到达该位置后才出现
            var reveal = Math.min(1, Math.max(0, (headT - (0.04 + 0.05 * i)) / 0.1));
            if (reveal <= 0.01 || absorbed >= 1) continue;

            // 螺旋拖尾轨迹（沿轨迹路径的历史位置）
            for (var k = 5; k >= 1; k--) {
                var th2 = headT - 0.012 * k - 0.02 - 0.05 * i;
                if (th2 < 0) continue;
                var r2 = 6.9 * Math.pow(1 - th2, 0.85) + 0.45;
                var aa2 = th2 * TRAIL_TURNS * TAU + 0.1 * i;
                var rr2 = r2 * (1.08 + 0.05 * Math.sin(i));
                var tp = project(Math.cos(aa2) * rr2 * breathe, -9 + th2 * 15.2 + 0.12 * ((i % 3) - 1), Math.sin(aa2) * rr2 * breathe, angle);
                var tf = 1 - k / 6;
                var ts = tp.scale * 0.09 * (0.4 + 0.6 * tf);
                if (tp.x < -ts || tp.x > W + ts || tp.y < -ts || tp.y > H + ts) continue;
                ctx.globalAlpha = Math.min(1, reveal * tf * tf * 0.7);
                ctx.drawImage(starSprites[3], tp.x - ts / 2, tp.y - ts / 2, ts, ts);
            }

            // 跟随轨迹头部的星星
            var tt = headT - 0.02 - 0.05 * i;
            if (tt < 0) tt = 0;
            var r = 6.9 * Math.pow(1 - tt, 0.85) + 0.45;
            var aa = tt * TRAIL_TURNS * TAU + 0.1 * i;
            var rr = r * (1.08 + 0.05 * Math.sin(i));
            var p = project(Math.cos(aa) * rr * breathe, -9 + tt * 15.2 + 0.12 * ((i % 3) - 1), Math.sin(aa) * rr * breathe, angle);
            var twk = 0.5 + 0.5 * Math.sin(time * 3 + i);
            var s = p.scale * 0.22 * (0.8 + 0.4 * twk);
            if (p.x < -s || p.x > W + s || p.y < -s || p.y > H + s) continue;
            drawSparkleStar(p.x, p.y, s, Math.min(1, (0.55 + 0.3 * twk) * (1 - absorbed) * reveal));
        } else {
            // 阶段二：从树顶主星发射，外围绕树 / 外面闪光
            var A, R, Y;
            if (i < 5) {
                A = st.a0 + st.spd * (time - TREE_READY);
                R = st.r;
                Y = st.y;
            } else {
                A = st.a0 + 0.15 * Math.sin(time * 0.4 + i);
                R = st.r;
                Y = st.y;
            }
            var tx = Math.cos(A) * R * ease;
            var tz = Math.sin(A) * R * ease;
            var ty = 7.7 + (Y - 7.7) * ease;
            var p2 = project(tx, ty, tz, angle);
            var twk2 = 0.5 + 0.5 * Math.sin(time * (i < 5 ? 2 : 3.2) + i * 1.3);
            var s2 = p2.scale * (i < 5 ? 0.26 : 0.2) * (0.8 + 0.5 * twk2);
            var a2 = i < 5 ? (0.5 + 0.35 * twk2) : (0.3 + 0.65 * Math.pow(twk2, 3));
            if (p2.x < -s2 || p2.x > W + s2 || p2.y < -s2 || p2.y > H + s2) continue;
            drawSparkleStar(p2.x, p2.y, s2, Math.min(1, a2 * (0.55 + 0.45 * ease)));
        }
    }
}

// ---- 带相框的悬浮小照片（爱心模式） ----
function drawFramedPhoto(i, x, y, t, alpha) {
    var im = giftImgs[i];
    var ready = im && im.complete && im.naturalWidth > 0;
    ctx.globalCompositeOperation = 'source-over';
    var bob = 4 * Math.sin(t * 1.3);
    var tilt = 0.07 * Math.sin(t * 0.9 + i);
    var s = 64 * (0.85 + 0.2 * Math.sin(t * 1.1 + i));
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.rotate(tilt);
    ctx.globalAlpha = Math.min(1, alpha * 0.95);
    // 相框
    roundRectPath(ctx, -s / 2 - 5, -s / 2 - 5, s + 10, s + 10, 7);
    ctx.fillStyle = 'rgba(255,250,255,0.95)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(201,166,255,0.95)';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (ready) {
        // 照片（cover 裁切）
        ctx.save();
        roundRectPath(ctx, -s / 2, -s / 2, s, s, 5);
        ctx.clip();
        var iw = im.naturalWidth, ih = im.naturalHeight;
        var sw = iw, sh = ih, sx0 = 0, sy0 = 0;
        if (iw / ih > 1) { sw = ih; sx0 = (iw - sw) / 2; }
        else { sh = iw; sy0 = (ih - sh) / 2; }
        ctx.drawImage(im, sx0, sy0, sw, sh, -s / 2, -s / 2, s, s);
        ctx.restore();
    } else {
        // 占位：照片还没加载出来时显示提示
        roundRectPath(ctx, -s / 2, -s / 2, s, s, 5);
        ctx.fillStyle = 'rgba(40,20,64,0.85)';
        ctx.fill();
        ctx.globalAlpha = Math.min(1, alpha * 0.9);
        ctx.fillStyle = '#d8c3ff';
        ctx.font = '12px "Microsoft YaHei",sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('加载中…', 0, 0);
    }
    ctx.restore();
    ctx.globalCompositeOperation = 'lighter';
}

function drawGiftStars(time, angle, appear, morph) {
    var cy = 7.7 + (-0.6 - 7.7) * morph;
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < GIFT_STARS.length; i++) {
        var o = GIFT_STARS[i];
        if (appear <= 0.02) { o.vis = false; continue; }

        // 紫色雪花轨迹（树模式）
        if (morph < 0.5) {
            for (var k = 10; k >= 1; k--) {
                var tk = time - k * 0.07;
                var ta = o.a0 + tk * o.spd;
                var tr = o.r + 0.25 * Math.sin(tk * 0.5 + o.ph);
                var tyy = cy + o.amp * Math.sin(tk * o.hspd + o.ph);
                var tp = project(Math.cos(ta) * tr, tyy, Math.sin(ta) * tr, angle);
                var tf = 1 - k / 11;
                var ts = tp.scale * 0.09 * (0.5 + 0.5 * tf);
                if (tp.x < -ts || tp.x > W + ts || tp.y < -ts || tp.y > H + ts) continue;
                ctx.globalAlpha = Math.min(1, appear * (1 - morph) * tf * tf * 0.75);
                ctx.drawImage(starSprites[3], tp.x - ts / 2, tp.y - ts / 2, ts, ts);
            }
        }

        // 位置：星模式绕大星星小螺旋；爱心模式在爱心外围悬浮
        var rStar = o.r + 0.25 * Math.sin(time * 0.5 + o.ph);
        var rHeart = 6.6 + 0.4 * i;
        var r = rStar + (rHeart - rStar) * morph;
        var a = o.a0 + time * o.spd * (1 - 0.6 * morph);
        var yy = cy + o.amp * Math.sin(time * o.hspd + o.ph);
        var p = project(Math.cos(a) * r, yy, Math.sin(a) * r, angle);
        var depth = (p.z + 8) / 15;
        if (depth < 0) depth = 0;
        if (depth > 1) depth = 1;
        o.sx = p.x;
        o.sy = p.y;
        o.rad = Math.max(40, p.scale * 0.75);
        o.vis = true;

        var twk = 0.5 + 0.5 * Math.sin(time * 2.2 + o.ph);
        // 闪光星（树模式）
        if (morph < 0.999) {
            var gw = p.scale * 0.75;
            ctx.globalAlpha = appear * (1 - morph) * (0.35 + 0.25 * twk) * (0.4 + 0.6 * depth);
            ctx.drawImage(starSprites[0], o.sx - gw / 2, o.sy - gw / 2, gw, gw);
            var s = p.scale * 0.45 * (0.85 + 0.5 * twk) * (o.hover ? 1.25 : 1);
            drawSparkleStar(o.sx, o.sy, s, Math.min(1, appear * (1 - morph) * (0.4 + 0.6 * depth) * (0.55 + 0.45 * twk)));
        }
        // 带相框的小照片（爱心模式）
        if (morph > 0.001) {
            drawFramedPhoto(i, o.sx, o.sy, time + i * 1.7, appear * morph);
        }
        // 悬停提示
        if (o.hover) {
            var label = '📷 点击查看照片';
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = 1;
            ctx.font = '600 14px "Microsoft YaHei","PingFang SC",sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            var tw2 = ctx.measureText(label).width;
            var bx = o.sx;
            var by = o.sy + 42;
            roundRectPath(ctx, bx - tw2 / 2 - 12, by - 14, tw2 + 24, 28, 14);
            ctx.fillStyle = 'rgba(22,11,36,0.85)';
            ctx.fill();
            ctx.fillStyle = '#e8dcff';
            ctx.fillText(label, bx, by + 1);
            ctx.globalCompositeOperation = 'lighter';
        }
    }
}

function drawHeart(time, angle, appear) {
    if (appear <= 0.02) return;
    var S = 1.15;
    var y0 = 9.55;
    var bob = 0.12 * Math.sin(time * 0.8);
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < heartParticles.length; i++) {
        var pt = heartParticles[i];
        var tw = 0.5 + 0.5 * Math.sin(time * 2.4 + pt.phase);
        var p = project(pt.x * S, y0 + bob + pt.y * S, pt.z * S, angle);
        var depth = (p.z + 8) / 15;
        if (depth < 0) depth = 0;
        if (depth > 1) depth = 1;
        var size = pt.size * p.scale * (0.75 + 0.5 * tw);
        if (size < 1) size = 1;
        // 视口裁剪：屏幕外不绘制
        if (p.x < -size || p.x > W + size || p.y < -size || p.y > H + size) continue;
        ctx.globalAlpha = Math.min(1, appear * (0.4 + 0.6 * depth) * (0.45 + 0.55 * tw));
        ctx.drawImage(heartSprites[pt.c], p.x - size / 2, p.y - size / 2, size, size);
    }
}

// ---- 底部中央：拉丁文花体 Merry Christmas ----
function drawLatinGreeting(time, appear) {
    if (appear <= 0.01) return;
    var size = Math.max(30, Math.min(64, W * 0.06));
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'italic ' + size + 'px "Monotype Corsiva","Segoe Script","Brush Script MT","Lucida Handwriting",cursive';
    var y = H * 0.9;
    var shift = 0.5 + 0.5 * Math.sin(time * 0.9);
    var g = ctx.createLinearGradient(0, y - size / 2, 0, y + size / 2);
    g.addColorStop(0, '#f4eeff');
    g.addColorStop(0.35 + shift * 0.2, '#c9a6ff');
    g.addColorStop(0.7, '#9d6bff');
    g.addColorStop(1, '#6d3fd1');
    ctx.fillStyle = g;
    ctx.shadowColor = 'rgba(170,120,255,0.85)';
    ctx.shadowBlur = 24 + 10 * Math.sin(time * 2);
    ctx.globalAlpha = appear;
    ctx.fillText('Merry Christmas', W / 2, y);
    ctx.shadowBlur = 0;

    // 两侧花饰
    var tw = ctx.measureText('Merry Christmas').width;
    var fl = size * 0.55;
    var lx = W / 2 - tw / 2 - size * 0.45;
    var rx = W / 2 + tw / 2 + size * 0.45;
    ctx.strokeStyle = 'rgba(210,190,255,0.75)';
    ctx.lineWidth = Math.max(1, size * 0.035);
    ctx.beginPath();
    ctx.moveTo(lx - fl * 1.25, y);
    ctx.bezierCurveTo(lx - fl * 0.7, y - fl * 0.55, lx - fl * 0.45, y + fl * 0.45, lx - fl * 0.1, y);
    ctx.moveTo(rx + fl * 1.25, y);
    ctx.bezierCurveTo(rx + fl * 0.7, y - fl * 0.55, rx + fl * 0.45, y + fl * 0.45, rx + fl * 0.1, y);
    ctx.stroke();
    ctx.fillStyle = 'rgba(230,215,255,0.85)';
    ctx.beginPath();
    ctx.arc(lx - fl * 1.25, y, size * 0.05, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(rx + fl * 1.25, y, size * 0.05, 0, TAU);
    ctx.fill();
    ctx.restore();
}

function drawRingParticles(time, angle, appear) {
    if (appear <= 0.02) return;
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < ringParticles.length; i++) {
        var pt = ringParticles[i];
        var tw = 0.5 + 0.5 * Math.sin(time * 2 + pt.phase);
        var p = project(pt.x, -10.3, pt.z, angle);
        var depth = (p.z + 8) / 15;
        if (depth < 0) depth = 0;
        if (depth > 1) depth = 1;
        var size = pt.size * p.scale * (0.7 + 0.6 * tw);
        if (p.x < -size || p.x > W + size || p.y < -size || p.y > H + size) continue;
        ctx.globalAlpha = Math.min(1, appear * (0.3 + 0.5 * depth) * (0.4 + 0.6 * tw));
        ctx.drawImage(starSprites[2], p.x - size / 2, p.y - size / 2, size, size);
    }
}

function drawBgStars(time, angle) {
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < bgStars.length; i++) {
        var pt = bgStars[i];
        var tw = 0.5 + 0.5 * Math.sin(time * pt.speed + pt.phase);
        var p = project(pt.x, pt.y, pt.z, angle);
        var depth = (p.z + 8) / 15;
        if (depth < 0) depth = 0;
        if (depth > 1) depth = 1;
        var size = pt.size * p.scale * (0.7 + 0.6 * tw);
        if (p.x < -size || p.x > W + size || p.y < -size || p.y > H + size) continue;
        ctx.globalAlpha = Math.min(1, (0.25 + 0.45 * tw) * (0.3 + 0.7 * depth));
        ctx.drawImage(starSprites[2], p.x - size / 2, p.y - size / 2, size, size);
    }
}

// ---- 心跳 ECG 轨迹：每跳动一次，一道心电图横穿心脏 ----
function ecgValue(u) {
    if (u < 0.16) return 0;
    if (u < 0.24) return -0.12;
    if (u < 0.28) return 0;
    if (u < 0.31) return -0.22;
    if (u < 0.35) return 0.95;
    if (u < 0.39) return -0.35;
    if (u < 0.43) return 0;
    if (u < 0.62) return 0.22;
    if (u < 0.66) return 0;
    return 0;
}

// ---- 心跳 ECG 轨迹：浅紫发光曲线从左到右绘制；退场后整条轨迹逐渐消失 ----
function drawECG(time, angle) {
    if (heartMorph <= 0.3) return;
    var beatDur = Math.PI / 2.2;              // 与心跳同周期
    var phase = (time % beatDur) / beatDur;
    var drawDur = 0.62;                        // 绘制阶段占比
    var p = Math.min(1, phase / drawDur);
    var exitFade = 1;
    if (phase > drawDur) exitFade = Math.max(0, 1 - (phase - drawDur) / (0.99 - drawDur));
    if (exitFade <= 0.01) return;
    var x0 = -W * 0.12;
    var x1 = W * 1.12;
    var N = 220;
    var heartY = project(0, -0.6, 0, angle).y;
    var S = W * 0.5;
    var A = Math.max(20, S * 0.13);
    var headU = p;

    var pts = [];
    for (var i = 0; i <= N; i++) {
        var u = i / N;
        if (u > headU + 0.002) break;
        var px = x0 + (x1 - x0) * u;
        var wave = ecgValue((u + 0.83) % 1);
        var py = heartY + (wave - 0.05) * A;
        pts.push([px, py, u]);
    }

    ctx.globalCompositeOperation = 'lighter';
    for (var k = 0; k < pts.length - 1; k++) {
        var a = pts[k];
        var b = pts[k + 1];
        var nearHead = Math.max(0, 1 - (headU - a[2]) / 0.25);
        var alpha = (0.5 + 0.5 * nearHead) * exitFade;
        // 外发光（更粗）
        ctx.globalAlpha = Math.min(1, alpha * 0.26 * heartMorph);
        ctx.strokeStyle = '#c9a6ff';
        ctx.lineWidth = 11 * heartMorph;
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
        ctx.stroke();
        // 核心线条（连贯醒目）
        ctx.globalAlpha = Math.min(1, alpha * 0.92 * heartMorph);
        ctx.strokeStyle = '#e6d9ff';
        ctx.lineWidth = 3.4 * heartMorph;
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
        ctx.stroke();
        // 浅紫粒子点缀
        if (k % 5 === 0) {
            var sz = (2.4 + 2.6 * alpha) * heartMorph;
            ctx.globalAlpha = Math.min(1, alpha * 0.85 * heartMorph);
            ctx.drawImage(starSprites[0], a[0] - sz / 2, a[1] - sz / 2, sz, sz);
        }
    }
    // 头部亮点（仅绘制阶段）
    if (phase <= drawDur) {
        var hpx = x0 + (x1 - x0) * headU;
        var hpy = heartY + (ecgValue((headU + 0.83) % 1) - 0.05) * A;
        var hs = 18 * heartMorph;
        ctx.globalAlpha = Math.min(1, heartMorph);
        ctx.drawImage(starSprites[1], hpx - hs / 2, hpy - hs / 2, hs, hs);
    }
}

function drawStar(time, angle, morph) {
    starPos.visible = false;
    starPos.ready = false;
    var starIn = Math.min(1, Math.max(0, (time - (STAR_T - 0.4)) / 0.4));
    if (starIn <= 0.01) return;
    var sy = 7.7 + (-0.6 - 7.7) * morph;
    var p = project(0, sy, 0, angle);
    var pulse = 1 + 0.14 * Math.sin(time * 3.2);
    starPos.x = p.x;
    starPos.y = p.y;
    starPos.s = focal * 0.05;
    starPos.visible = true;
    starPos.ready = starIn >= 0.99;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(p.x, p.y);
    ctx.scale(pulse * (starPos.hovered ? 1.12 : 1), pulse * (starPos.hovered ? 1.12 : 1));

    // 柔和的紫色光晕打底
    var R = focal * 0.2;
    var g = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
    g.addColorStop(0, 'rgba(240,228,255,0.55)');
    g.addColorStop(0.35, 'rgba(214,188,255,0.2)');
    g.addColorStop(1, 'rgba(196,160,255,0)');
    ctx.globalAlpha = starIn;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, TAU);
    ctx.fill();

    ctx.rotate(-time * 0.3);
    var sr = focal * 0.05;

    // 星星本体：五角星轮廓内的粒子群
    for (var i = 0; i < starParticles.length; i++) {
        var pt = starParticles[i];
        var breathe = 1 + 0.05 * Math.sin(time * 2.2 + pt.phase);
        var px = pt.x * sr * breathe;
        var py = pt.y * sr * breathe;
        var tw = 0.5 + 0.5 * Math.sin(time * pt.ts + pt.phase);
        var spark = Math.pow(Math.max(0, Math.sin(time * 2 + pt.phase * 2)), 18);
        var size = pt.size * sr * (0.7 + 0.7 * tw + 0.8 * spark);
        ctx.globalAlpha = Math.min(1, starIn * (0.4 + 0.45 * tw + 0.5 * spark));
        ctx.drawImage(starSprites[pt.c], px - size / 2, py - size / 2, size, size);
    }

    // 环绕星光的粒子环
    for (var j = 0; j < starRing.length; j++) {
        var o = starRing[j];
        var a = o.a + time * o.spd;
        var rr = o.r * sr * (1 + 0.08 * Math.sin(time * 1.6 + o.phase));
        var ox = Math.cos(a) * rr;
        var oy = Math.sin(a) * rr;
        var tw2 = 0.5 + 0.5 * Math.sin(time * 2.5 + o.phase);
        var sz = o.size * sr * (0.6 + 0.8 * tw2);
        ctx.globalAlpha = starIn * (0.35 + 0.5 * tw2);
        ctx.drawImage(starSprites[o.c], ox - sz / 2, oy - sz / 2, sz, sz);
    }

    // 中心亮点
    var cs = sr * 0.55 * (1 + 0.2 * Math.sin(time * 3.2));
    ctx.globalAlpha = starIn * 0.95;
    ctx.drawImage(starSprites[starSprites.length - 1], -cs / 2, -cs / 2, cs, cs);

    ctx.restore();

    // 悬停提示：信藏在星星里
    if (starPos.hovered && starPos.ready) {
        var label = '💌 打开圣诞信';
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
        ctx.font = '600 14px "Microsoft YaHei","PingFang SC",sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        var tw2 = ctx.measureText(label).width;
        var bx = p.x, by = p.y + focal * 0.09;
        roundRectPath(ctx, bx - tw2 / 2 - 12, by - 14, tw2 + 24, 28, 14);
        ctx.fillStyle = 'rgba(22,11,36,0.85)';
        ctx.fill();
        ctx.fillStyle = '#e8dcff';
        ctx.fillText(label, bx, by + 1);
    }
}

var last = 0;
var startTime = 0;

function render() {
    var now = (window.performance && performance.now) ? performance.now() : Date.now();
    if (!startTime) startTime = now;
    var time = (now - startTime) / 1000;
    var dt = last ? Math.min(0.05, time - last) : 0.016;
    last = time;

    var textT = Math.min(1, Math.max(0, (time - SPIRAL_START) / TEXT_DUR));
    var treeT = Math.min(1, Math.max(0, (time - TREE_START) / TREE_DUR));
    var angle = time * 0.35 + Math.sin(time * 0.4) * 0.1;
    var glowIn = Math.min(1, Math.max(0, (treeT - 0.7) / 0.3));
    var orbitIn = Math.min(1, Math.max(0, (treeT - 0.8) / 0.25));
    var greetIn = Math.min(1, Math.max(0, (treeT - 0.9) / 0.2));
    var giftIn = Math.min(1, Math.max(0, (treeT - 0.85) / 0.25));
    var heartIn = Math.min(1, Math.max(0, (time - (STAR_T - 0.2)) / 0.6));
    var morphTarget = heartMode ? 1 : 0;
    heartMorph += (morphTarget - heartMorph) * Math.min(1, dt * 3.2);
    if (heartMorph < 0.001) heartMorph = 0;
    if (heartMorph > 0.999) heartMorph = 1;
    heartReadyNow = treeT >= 0.999;
    if (giftBtn) {
        var showGift = heartMorph > 0.9;
        if (giftBtn.hidden !== !showGift) giftBtn.hidden = !showGift;
    }
    var heartAngle = angle * (1 - heartMorph);

    drawBackground(time, dt);
    drawBgStars(time, angle);
    drawMeteors(time);
    drawGroundGlow(time, glowIn);
    drawRingParticles(time, angle, glowIn);
    drawTree(time, heartAngle, treeT, heartMorph);
    drawOrbits(time, angle, orbitIn);
    drawPetals(dt);
    drawTextTrail(time, angle, textT);
    drawTreeTrail(time, angle, treeT);
    drawBurstStars(time, angle, textT, treeT);
    drawStar(time, angle, heartMorph);
    drawECG(time, heartAngle);
    drawGiftStars(time, heartAngle, giftIn, heartMorph);
    drawHeart(time, angle, heartIn * (1 - heartMorph));
    drawLatinGreeting(time, greetIn);
    giftReadyNow = time >= TREE_START + TREE_DUR;
    updateStarHit();
    updateGiftHit();
}

function rafLoop() {
    render();
    requestAnimationFrame(rafLoop);
}

// ---- 圣诞信弹窗 ----
var overlay = document.getElementById('letter-overlay');
var closeBtn = document.getElementById('letter-close');

function openLetter() {
    if (!starPos.ready) return;
    overlay.hidden = false;
    startMusic();
    requestAnimationFrame(function () {
        requestAnimationFrame(function () {
            overlay.classList.add('open');
        });
    });
}

function closeLetter() {
    overlay.classList.remove('open');
    setTimeout(function () {
        if (!overlay.classList.contains('open')) overlay.hidden = true;
    }, 360);
}

if (overlay && closeBtn) {
    closeBtn.addEventListener('click', closeLetter);
    overlay.addEventListener('click', function (e) {
        if (e.target === overlay) closeLetter();
    });
    window.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape') return;
        if (photoOverlay && !photoOverlay.hidden) closePhoto();
        else if (!overlay.hidden) closeLetter();
    });
}

// ---- 环绕小星星：点开看图片 ----
var photoOverlay = document.getElementById('photo-overlay');
var photoClose = document.getElementById('photo-close');
var photoImg = document.getElementById('photo-img');

if (photoImg) {
    photoImg.addEventListener('error', function () {
        photoImg.alt = '图片加载失败：' + (photoImg.getAttribute('src') || '');
    });
}

function openPhoto(i) {
    if (!photoImg || !photoOverlay) return;
    photoImg.src = GIFT_SRCS[i];
    photoOverlay.hidden = false;
    requestAnimationFrame(function () {
        requestAnimationFrame(function () {
            photoOverlay.classList.add('open');
        });
    });
}

function closePhoto() {
    if (!photoOverlay) return;
    photoOverlay.classList.remove('open');
    setTimeout(function () {
        if (!photoOverlay.classList.contains('open')) photoOverlay.hidden = true;
    }, 360);
}

if (photoOverlay && photoClose) {
    photoClose.addEventListener('click', closePhoto);
    photoOverlay.addEventListener('click', function (e) {
        if (e.target === photoOverlay) closePhoto();
    });
}

// ---- 爱心模式右下角礼物按钮：所有效果渐隐退场 ----
var giftBtn = document.getElementById('gift-btn');
var farewellOverlay = document.getElementById('farewell-overlay');
var farewellExit = document.getElementById('farewell-exit');

function startFarewell() {
    if (!farewellOverlay) return;
    farewellOverlay.classList.remove('closing');
    farewellOverlay.hidden = false;
    requestAnimationFrame(function () {
        requestAnimationFrame(function () {
            farewellOverlay.classList.add('open');
        });
    });
}

function endFarewell() {
    if (!farewellOverlay) return;
    farewellOverlay.classList.add('closing');
    farewellOverlay.classList.remove('open');
    setTimeout(function () {
        if (!farewellOverlay.classList.contains('open')) {
            farewellOverlay.classList.remove('closing');
            farewellOverlay.hidden = true;
        }
    }, 3000);
}

if (giftBtn) giftBtn.addEventListener('click', startFarewell);
if (farewellExit) farewellExit.addEventListener('click', endFarewell);

// ---- 背景音乐：打开即自动播放；被拦截时静音播，树亮/点击后开声 ----
var bgm = document.getElementById('bgm');
var musicBtn = document.getElementById('music-toggle');
var musicAudible = false;
var musicMuted = false;

function showMusicBtn() {
    if (!musicBtn) return;
    musicBtn.hidden = false;
    musicBtn.textContent = musicAudible ? '🎵' : '🔇';
}

function startMusicAudible() {
    if (!bgm) return;
    var wasMuted = musicMuted;
    musicMuted = false;
    bgm.muted = false;
    bgm.volume = 0.55;
    if (wasMuted) { try { bgm.currentTime = 0; } catch (e) {} }
    var p = bgm.play();
    if (p && p.then) {
        p.then(function () {
            musicAudible = true;
            musicMuted = false;
            showMusicBtn();
        }).catch(function () {
            showMusicBtn();
        });
    } else {
        musicAudible = true;
        showMusicBtn();
    }
}

function startMuted() {
    if (!bgm) return;
    bgm.muted = true;
    bgm.volume = 0.55;
    var p = bgm.play();
    if (p && p.then) {
        p.then(function () {
            musicMuted = true;
            showMusicBtn();
        }).catch(function () {});
    }
}

function startMusic() {
    if (!bgm || musicAudible) return;
    startMusicAudible();
}

// 页面打开 0.8 秒后：后台加载，并尝试自动播放
setTimeout(function () {
    if (!bgm) return;
    try {
        bgm.preload = 'auto';
        bgm.load();
    } catch (e) {}
    var p = bgm.play();
    if (p && p.then) {
        p.then(function () {
            musicAudible = true;
            showMusicBtn();
        }).catch(function () {
            startMuted();
        });
    } else {
        musicAudible = true;
        showMusicBtn();
    }
}, 800);

// 树完全点亮（约 12.9 秒）时开声，从开头播放
setTimeout(function () {
    if (musicMuted && !musicAudible) startMusicAudible();
}, 12900);

// 首次点击/触摸：开声播放
document.addEventListener('pointerdown', function () {
    if (!musicAudible) startMusicAudible();
}, true);

function toggleMusic() {
    if (!bgm) return;
    if (bgm.paused) {
        var p = bgm.play();
        if (p && p.then) p.then(function () { musicBtn.textContent = '🎵'; }).catch(function () {});
    } else {
        bgm.pause();
        musicBtn.textContent = '🔇';
    }
}

if (musicBtn) musicBtn.addEventListener('click', toggleMusic);

// 兜底：信开着且音乐没响时，页面任意点击都会重试播放
document.addEventListener('click', function () {
    if (bgm && bgm.paused && overlay && !overlay.hidden) {
        var p = bgm.play();
        if (p && p.then) p.then(function () {
            if (musicBtn) musicBtn.textContent = '🎵';
        }).catch(function () {});
    }
});

canvas.addEventListener('mousemove', function (e) {
    var r = canvas.getBoundingClientRect();
    mouse.x = e.clientX - r.left;
    mouse.y = e.clientY - r.top;
});
canvas.addEventListener('mouseleave', function () {
    mouse.x = -9999;
    mouse.y = -9999;
});
canvas.addEventListener('click', function (e) {
    var r = canvas.getBoundingClientRect();
    // 环绕小星星 → 打开图片（仅爱心模式下可查看）
    if (giftReadyNow && heartMorph > 0.9) {
        for (var i = 0; i < GIFT_STARS.length; i++) {
            var o = GIFT_STARS[i];
            if (!o.vis) continue;
            var gdx = e.clientX - r.left - o.sx;
            var gdy = e.clientY - r.top - o.sy;
            if (gdx * gdx + gdy * gdy < o.rad * o.rad) { openPhoto(i); return; }
        }
    }
    // 树顶星星 → 打开信
    if (!starPos.visible || !starPos.ready) return;
    var dx = e.clientX - r.left - starPos.x;
    var dy = e.clientY - r.top - starPos.y;
    var hit = Math.max(40, starPos.s * 1.5);
    if (dx * dx + dy * dy < hit * hit) { openLetter(); return; }
    // 树身 → 切换跳动爱心 / 圣诞树
    if (heartReadyNow) {
        var cx = e.clientX - r.left;
        var cy = e.clientY - r.top;
        var nx = (cx - W / 2) / (W * 0.34);
        var ny = (cy - H / 2) / (H * 0.34);
        if (nx * nx + ny * ny <= 1) heartMode = !heartMode;
    }
});

function updateStarHit() {
    if (!starPos.visible) {
        if (starPos.hovered) {
            starPos.hovered = false;
            canvas.style.cursor = 'default';
        }
        return;
    }
    var dx = mouse.x - starPos.x;
    var dy = mouse.y - starPos.y;
    var hit = starPos.ready && dx * dx + dy * dy < Math.pow(Math.max(40, starPos.s * 1.3), 2);
    if (hit !== starPos.hovered) {
        starPos.hovered = hit;
        canvas.style.cursor = hit ? 'pointer' : 'default';
    }
}

function updateGiftHit() {
    var any = false;
    for (var i = 0; i < GIFT_STARS.length; i++) {
        var o = GIFT_STARS[i];
        var h = false;
        if (o.vis && giftReadyNow && heartMorph > 0.9) {
            var dx = mouse.x - o.sx;
            var dy = mouse.y - o.sy;
            h = dx * dx + dy * dy < o.rad * o.rad;
        }
        if (h) any = true;
        o.hover = h;
    }
    if (any) canvas.style.cursor = 'pointer';
}

for (var i = 0; i < PALETTE.length; i++) sprites.push(makeSprite(PALETTE[i]));
for (var j = 0; j < STAR_PALETTE.length; j++) starSprites.push(makeSprite(STAR_PALETTE[j]));
for (var k = 0; k < HEART_PALETTE.length; k++) heartSprites.push(makeSprite(HEART_PALETTE[k]));
window.addEventListener('resize', resize);
resize();
requestAnimationFrame(rafLoop);
})();
