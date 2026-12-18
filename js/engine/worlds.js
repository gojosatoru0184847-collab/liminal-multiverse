// ============================================================
// worlds.js — Scene builders cho Hub + 5 Member Worlds.
// Mỗi world là một hàm riêng: environment, architecture,
// lighting, particles, animation & camera đều độc lập —
// không dùng chung scene rồi đổi màu.
// ============================================================
import * as THREE from 'three';
import { MEMBERS, WORLDS } from '../data/members.js';

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// Soft round sprite texture (canvas radial gradient) — dùng cho particles/nebula.
function glowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, inner); grad.addColorStop(0.35, inner.replace('1)', '0.55)')); grad.addColorStop(1, outer);
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  return tex;
}
let _glow = null;
const glowTex = () => (_glow ||= glowTexture());

function particles(count, spread, color, size = 0.06, box = null) {
  const pos = new Float32Array(count * 3);
  const [sx, sy, sz] = spread;
  for (let i = 0; i < count; i++) {
    pos[i * 3] = rand(-sx, sx);
    pos[i * 3 + 1] = rand(-sy, sy) + (box ?? 0);
    // QUAN TRỌNG: không phát hạt gần mặt phẳng camera (z >= ~10),
    // nếu không hạt gần camera sẽ phóng thành vệt sáng khổng lồ.
    pos[i * 3 + 2] = rand(-sz, Math.min(sz, 4));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color, size, map: glowTex(), transparent: true, opacity: 0.85,
    depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
  });
  return new THREE.Points(geo, mat);
}

// Studio cube-map tự tạo (6 canvas gradient) cho chrome phản chiếu.
// Nhẹ hơn PMREM nhiều: không compile shader blur CubeUV, thân thiện GPU yếu/mobile.
let _studioCube = null;
function studioCubeTexture() {
  if (_studioCube) return _studioCube;
  const faces = [];
  for (let f = 0; f < 6; f++) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, '#161d29'); grad.addColorStop(0.42, '#5b6f8c');
    grad.addColorStop(0.52, '#e9f1fa'); grad.addColorStop(0.62, '#42536b');
    grad.addColorStop(1, '#05070a');
    g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
    g.globalAlpha = 0.85; g.fillStyle = '#ffffff';
    for (let i = 0; i < 5; i++) g.fillRect(rand(0, 110), rand(18, 60), rand(6, 26), rand(2, 5));
    faces.push(c);
  }
  const tex = new THREE.CubeTexture(faces);
  tex.mapping = THREE.CubeReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  _studioCube = tex;
  return tex;
}
const chromeEnv = () => studioCubeTexture();

function baseScene(bg, fogDensity) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(bg);
  scene.fog = new THREE.FogExp2(bg, fogDensity);
  return scene;
}

// Neo nhân vật trong thế giới: avatar thật cắt tròn thành sprite
// + vòng orbit kim loại bao quanh — "đặt nhân vật trong không gian 3D".
function addAvatarAnchor(scene, worldId, pos, size = 2.4) {
  const member = MEMBERS.find((m) => m.worldId === worldId);
  const w = WORLDS[worldId];
  if (!member) return null;
  const accent = new THREE.Color(w.accent);
  const group = new THREE.Group();
  group.position.copy(pos);
  group.userData.baseY = pos.y;

  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex(), color: accent, transparent: true, opacity: 0.32,
    depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  glow.scale.set(size * 1.5, size * 1.5, 1);
  group.add(glow);

  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(size / 2 + 0.16, 0.035, 12, 72),
    new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.95 }));
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(size / 2 + 0.38, 0.014, 8, 72),
    new THREE.MeshBasicMaterial({ color: 0xe8eef7, transparent: true, opacity: 0.45 }));
  ring2.rotation.x = 0.5;
  group.add(ring1, ring2);
  group.userData.rings = [ring1, ring2];

  // Sprite avatar (cắt tròn bằng canvas, tự thu nhỏ xuống 512px cho GPU)
  const mat = new THREE.SpriteMaterial({ transparent: true, opacity: 0.98, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(size, size, 1);
  group.add(sprite);
  const img = new Image();
  img.onload = () => {
    const S = 512;
    const c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d');
    g.beginPath(); g.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2); g.clip();
    const side = Math.min(img.width, img.height);
    g.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, S, S);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    mat.map = tex; mat.needsUpdate = true;
  };
  img.src = member.avatar;
  scene.add(group);
  return group;
}

// Canvas texture cho hành tinh (vân ngang + đốm) — Cosmic Void.
function planetTexture(base, bands, spots) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 1024, 512);
  bands.forEach(([col, alpha]) => {
    g.globalAlpha = alpha; g.fillStyle = col;
    for (let i = 0; i < 14; i++) g.fillRect(0, rand(0, 512), 1024, rand(6, 42));
  });
  g.globalAlpha = 1;
  spots.forEach((col) => {
    for (let i = 0; i < 60; i++) {
      g.globalAlpha = rand(0.08, 0.4); g.fillStyle = col;
      g.beginPath(); g.arc(rand(0, 1024), rand(0, 512), rand(8, 70), 0, 7); g.fill();
    }
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ============================================================
// HUB — Multiverse Hub: 5 cổng portal + vòng trung tâm
// ============================================================
const loader = new THREE.TextureLoader();
loader.setCrossOrigin('anonymous');

export function buildHub(ctx) {
  const scene = baseScene(0x050609, 0.013);

  scene.add(new THREE.AmbientLight(0x44546e, 2.0));
  const key = new THREE.DirectionalLight(0xdfe9f7, 3.0); key.position.set(6, 12, 8); scene.add(key);
  const core = new THREE.PointLight(0x67e8f9, 140, 70, 1.8); core.position.set(0, 3, 2); scene.add(core);

  // Starfield
  scene.add(particles(ctx.mobile ? 1100 : 2200, [34, 18, 26], 0xbdd7f2, 0.08, 4));
  scene.add(particles(ctx.mobile ? 320 : 620, [22, 10, 14], 0x67e8f9, 0.06, 3));
  scene.add(particles(ctx.mobile ? 220 : 420, [16, 7, 10], 0xffffff, 0.045, 3));

  // TRUNG TÂM TRỜI (thay vòng cũ): lõi chrome + vành xiên + hành tinh nhỏ bay quanh,
  // lơ lửng phía trên các portal như thiên thể — vật thể đặc có chuyển động, không rối mắt.
  const chrome = new THREE.MeshStandardMaterial({ color: 0xd7e3f0, metalness: 1, roughness: 0.18, envMap: chromeEnv(), envMapIntensity: 1.1 });
  const bigRing = new THREE.Group();
  const coreSphere = new THREE.Mesh(new THREE.SphereGeometry(1.3, 48, 32),
    new THREE.MeshStandardMaterial({ color: 0x9fb4cc, metalness: 0.95, roughness: 0.22, envMap: chromeEnv(), envMapIntensity: 1.2, emissive: 0x0a1a28 }));
  const equator = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.045, 12, 96), chrome);
  equator.rotation.x = 1.12;
  bigRing.add(coreSphere, equator);
  const orbiters = [];
  [[2.45, 0.17, 0x9fd8ff], [2.95, 0.12, 0xe8eef7]].forEach(([r, s, col], idx) => {
    const pivot = new THREE.Group();
    pivot.rotation.set(0.9 + idx * 0.5, idx * 1.3, 0);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(s, 20, 14),
      new THREE.MeshStandardMaterial({ color: col, metalness: 0.8, roughness: 0.3, envMap: chromeEnv(), emissive: new THREE.Color(col).multiplyScalar(0.25) }));
    orb.position.x = r;
    pivot.add(orb);
    bigRing.add(pivot);
    orbiters.push({ pivot, speed: idx ? -0.35 : 0.5 });
  });
  const coreGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex(), color: 0x2b7ea6, transparent: true, opacity: 0.3,
    depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  coreGlow.scale.set(8.5, 8.5, 1);
  coreGlow.position.z = -0.5;
  bigRing.add(coreGlow);
  bigRing.position.set(0, 6.4, -13);
  scene.add(bigRing);

  // Kiến trúc đại sảnh: hàng cột/phiến chrome khổng lồ bao quanh + sàn phản chiếu tối
  const slabMat = new THREE.MeshStandardMaterial({ color: 0x39465a, metalness: 0.85, roughness: 0.38, envMap: chromeEnv(), envMapIntensity: 0.55 });
  const slabDark = new THREE.MeshStandardMaterial({ color: 0x141b26, metalness: 0.6, roughness: 0.55, envMap: chromeEnv(), envMapIntensity: 0.35 });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.22;
    const h = 9 + Math.sin(i * 1.7) * 3.5 + (i % 3);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(rand(1.1, 2.2), h, rand(0.8, 1.6)), i % 3 ? slabMat : slabDark);
    slab.position.set(Math.cos(a) * rand(16, 21), h / 2 - 3.4, -6 + Math.sin(a) * rand(13, 18));
    slab.rotation.y = -a + rand(-0.15, 0.15);
    slab.rotation.z = rand(-0.03, 0.03);
    scene.add(slab);
  }
  const floor = new THREE.Mesh(new THREE.CircleGeometry(34, 48),
    new THREE.MeshStandardMaterial({ color: 0x0a0e16, metalness: 0.75, roughness: 0.32, envMap: chromeEnv(), envMapIntensity: 0.5 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -3.45;
  scene.add(floor);

  // Khối hình học trôi xung quanh
  const floaters = [];
  for (let i = 0; i < (ctx.mobile ? 22 : 44); i++) {
    const geo = pick([new THREE.IcosahedronGeometry(rand(0.12, 0.42), 0), new THREE.OctahedronGeometry(rand(0.12, 0.36), 0), new THREE.TetrahedronGeometry(rand(0.13, 0.4), 0)]);
    const m = new THREE.Mesh(geo, Math.random() > 0.78 ? chrome : new THREE.MeshStandardMaterial({ color: 0x111b28, metalness: 0.7, roughness: 0.4, emissive: 0x081826 }));
    m.position.set(rand(-16, 16), rand(-1, 8), rand(-13, -4));
    m.userData.spin = new THREE.Vector3(rand(-0.5, 0.5), rand(-0.5, 0.5), rand(-0.5, 0.5));
    m.userData.baseY = m.position.y;
    scene.add(m); floaters.push(m);
  }
  // Mặt lưới đất mờ
  const grid = new THREE.GridHelper(80, 60, 0x155e75, 0x0e2233);
  grid.material.transparent = true; grid.material.opacity = 0.35;
  grid.position.y = -3.4; scene.add(grid);

  // --- 5 PORTALS ---
  const portals = [];
  MEMBERS.forEach((member, i) => {
    const w = WORLDS[member.worldId];
    const accent = new THREE.Color(w.accent);
    const group = new THREE.Group();
    const angle = THREE.MathUtils.degToRad(-62.5 + i * (125 / (MEMBERS.length - 1)));
    // Vòng cung thu hẹp trên màn hình dọc để 5 portal vừa khung hình điện thoại
    const aspectNow = ctx.camera?.aspect || 1.6;
    const arcR = aspectNow < 0.8 ? 6.1 : aspectNow < 1.25 ? 8.4 : 10.2;
    // Phân tầng chiều sâu: cổng giữa lớn/gần nhất, hai bên lùi xa dần (không đều tăm tắp)
    const centerDist = 1 - Math.abs(i / (MEMBERS.length - 1) - 0.5) * 2;
    const depthZ = -4.4 + centerDist * 2.8;
    const heightY = 1.5 + centerDist * 1.4;
    const portalScale = 0.9 + centerDist * 0.35;
    group.position.set(Math.sin(angle) * arcR, heightY, depthZ);
    group.scale.setScalar(portalScale);
    // Vệt sáng phản chiếu dưới chân cổng trên mặt sàn
    const pool = new THREE.Mesh(new THREE.CircleGeometry(2.3 * portalScale, 32),
      new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(group.position.x, -3.38, group.position.z);
    scene.add(pool);

    const frameMat = new THREE.MeshStandardMaterial({ color: 0xcfe0f2, metalness: 1, roughness: 0.22, emissive: accent.clone().multiplyScalar(0.12), envMap: chromeEnv(), envMapIntensity: 1.0 });
    const frame = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.1, 18, 64), frameMat);
    const frame2 = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.03, 12, 64),
      new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.8 }));
    frame2.rotation.x = 0.35;
    const discMat = new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.48, 48), discMat);
    disc.position.z = -0.05;

    // Avatar thành viên trong portal
    const avatarMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95 });
    const avatar = new THREE.Mesh(new THREE.CircleGeometry(1.08, 48), avatarMat);
    avatar.position.z = 0.02;
    loader.load(member.avatar, (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      // Avatar gốc có thể rất lớn (vd 4032px) — thu nhỏ phía GPU xuống tối đa 1024px
      // để tiết kiệm VRAM trên mobile. File gốc trên đĩa giữ nguyên 100%.
      const img = t.image;
      if (img && Math.max(img.width, img.height) > 1024) {
        const scale = 1024 / Math.max(img.width, img.height);
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        const small = new THREE.CanvasTexture(c);
        small.colorSpace = THREE.SRGBColorSpace;
        avatarMat.map = small;
      } else {
        avatarMat.map = t;
      }
      avatarMat.needsUpdate = true;
    });

    // Mảnh vỡ quay quanh viền
    const shards = new THREE.Group();
    for (let s = 0; s < 14; s++) {
      const shard = new THREE.Mesh(new THREE.TetrahedronGeometry(0.11, 0),
        new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.9 }));
      const a = (s / 14) * Math.PI * 2;
      shard.position.set(Math.cos(a) * 1.74, Math.sin(a) * 1.74, rand(-0.06, 0.06));
      shard.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
      shards.add(shard);
    }
    // Không dùng PointLight riêng cho từng portal (tốn shader lights);
    // hover phản hồi bằng emissive + opacity của disc (đã có).

    // Hit-mesh vô hình để raycast chính xác
    const hit = new THREE.Mesh(new THREE.CircleGeometry(2.05, 24),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    hit.userData = { memberId: member.id, worldId: member.worldId, group };

    group.add(frame, frame2, disc, avatar, shards, hit);
    group.userData = { frameMat, discMat, frame2Mat: frame2.material, shards, hit, baseScale: portalScale };
    scene.add(group);
    portals.push(hit);
  });

  const camBase = new THREE.Vector3(0, 2.4, (ctx.camera?.aspect || 1.6) < 0.8 ? 16 : 13.2);
  return {
    scene, portals,
    cameraPos: camBase,
    lookAt: new THREE.Vector3(0, 2.4, -3),
    update(t, dt) {
      if (!ctx.reducedMotion) {
        coreSphere.rotation.y = t * 0.12;
        equator.rotation.z = t * 0.05;
        orbiters.forEach((o) => { o.pivot.rotateZ(o.speed * dt); });
        bigRing.position.y = 6.4 + Math.sin(t * 0.4) * 0.18;
        floaters.forEach((f, i) => {
          f.rotation.x += f.userData.spin.x * dt; f.rotation.y += f.userData.spin.y * dt;
          f.position.y = f.userData.baseY + Math.sin(t * 0.5 + i * 1.7) * 0.35;
        });
        core.intensity = 135 + Math.sin(t * 0.8) * 25;
      }
      portals.forEach((hit, i) => {
        const g = hit.userData.group, u = g.userData;
        u.shards.rotation.z = ctx.reducedMotion ? 0 : t * (0.35 + i * 0.05) * (i % 2 ? -1 : 1);
        if (!u.hovered) {
          const s = g.scale.x + ((u.baseScale * (1 + Math.sin(t * 1.1 + i * 1.3) * 0.02)) - g.scale.x) * Math.min(1, dt * 6);
          g.scale.setScalar(s);
          u.discMat.opacity = 0.14 + Math.sin(t * 1.4 + i) * 0.04;
        }
      });
    },
    setHovered(hit, on) {
      const g = hit?.userData.group; if (!g) return;
      const u = g.userData; u.hovered = on;
      if (on) { g.scale.setScalar(u.baseScale * 1.14); u.discMat.opacity = 0.42; u.frameMat.emissiveIntensity = 2.2; u.frame2Mat.opacity = 1; }
      else { g.scale.setScalar(u.baseScale); u.discMat.opacity = 0.16; u.frameMat.emissiveIntensity = 1; u.frame2Mat.opacity = 0.8; }
    },
    portalWorldPos(hit) {
      const v = new THREE.Vector3(); hit.userData.group.getWorldPosition(v); return v;
    },
  };
}

// ============================================================
// WORLD 01 — CHROME DIMENSION (Hải Hậu)
// Hành tinh chrome + vòng quỹ đạo + monolith xoắn ốc.
// Camera: bay chậm quanh hành tinh.
// ============================================================
export function buildChromeWorld(ctx) {
  const scene = baseScene(0x07090d, 0.02);
  scene.add(new THREE.AmbientLight(0x8899bb, 0.9));
  const key = new THREE.DirectionalLight(0xeaf2ff, 3); key.position.set(8, 10, 6); scene.add(key);
  const rim = new THREE.PointLight(0x7dd7ff, 80, 70, 1.7); rim.position.set(-10, 4, -6); scene.add(rim);
  scene.add(particles(ctx.mobile ? 500 : 1100, [30, 16, 22], 0xcfe0f5, 0.06, 3));

  const chrome = new THREE.MeshStandardMaterial({ color: 0xe6eef8, metalness: 1, roughness: 0.12, envMap: chromeEnv(), envMapIntensity: 1.25 });
  const darkChrome = new THREE.MeshStandardMaterial({ color: 0x5a6b80, metalness: 1, roughness: 0.3, envMap: chromeEnv(), envMapIntensity: 1.0 });

  const planet = new THREE.Mesh(new THREE.SphereGeometry(3.4, 64, 48), chrome);
  planet.position.set(-2.5, 2.4, -9); scene.add(planet);

  const ringsGroup = new THREE.Group(); ringsGroup.position.copy(planet.position); scene.add(ringsGroup);
  const orbiters = [];
  [4.6, 5.5, 6.5].forEach((r, i) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 10, 140),
      new THREE.MeshBasicMaterial({ color: i === 1 ? 0x9fd8ff : 0x8fa3bd, transparent: true, opacity: 0.75 }));
    ring.rotation.set(1.15 + i * 0.22, i * 0.6, 0);
    ringsGroup.add(ring);
    const moon = new THREE.Mesh(new THREE.SphereGeometry(0.22 + i * 0.06, 24, 18), i % 2 ? chrome : darkChrome);
    const pivot = new THREE.Group(); pivot.rotation.copy(ring.rotation);
    moon.position.set(r, 0, 0); pivot.add(moon); ringsGroup.add(pivot);
    orbiters.push({ pivot, speed: 0.25 + i * 0.13 });
  });

  // Monoliths xoắn ốc phải
  const monos = [];
  for (let i = 0; i < (ctx.mobile ? 16 : 26); i++) {
    const h = rand(1.2, 4.6);
    const m = new THREE.Mesh(pick([new THREE.BoxGeometry(0.5, h, 0.5), new THREE.CylinderGeometry(0.28, 0.28, h, 6)]),
      i % 3 ? chrome : darkChrome);
    const a = i * 0.55;
    m.position.set(6.5 + Math.cos(a) * rand(1, 3.2), rand(-2.5, 5), -6 + Math.sin(a) * rand(1, 3));
    m.rotation.set(rand(-0.3, 0.3), rand(0, 3), rand(-0.3, 0.3));
    m.userData = { spin: rand(0.1, 0.5), baseY: m.position.y };
    scene.add(m); monos.push(m);
  }
  // Tinh thể băng nhỏ trôi
  const shards = [];
  for (let i = 0; i < (ctx.mobile ? 12 : 22); i++) {
    const s = new THREE.Mesh(new THREE.OctahedronGeometry(rand(0.15, 0.4), 0),
      new THREE.MeshStandardMaterial({ color: 0xbfe6ff, metalness: 0.4, roughness: 0.15, transparent: true, opacity: 0.85, emissive: 0x1c4a63 }));
    s.position.set(rand(-14, 14), rand(-2, 8), rand(-12, 2));
    s.userData = { spin: rand(0.3, 1), baseY: s.position.y, ph: rand(0, 6) };
    scene.add(s); shards.push(s);
  }

  const anchor = addAvatarAnchor(scene, 'chrome', new THREE.Vector3(3.2, 2.7, -5), 3);
  return {
    scene, portals: [],
    cameraPos: new THREE.Vector3(0, 2.6, 13), lookAt: new THREE.Vector3(-1, 2.2, -6),
    update(t, dt) {
      if (ctx.reducedMotion) return;
      if (anchor) { anchor.position.y = anchor.userData.baseY + Math.sin(t * 0.65) * 0.13; anchor.userData.rings.forEach((r) => r.lookAt(ctx.camera.position)); }
      planet.rotation.y = t * 0.06;
      orbiters.forEach(o => { o.pivot.rotation.z = 0; o.pivot.rotateZ(o.speed * dt); });
      monos.forEach((m, i) => { m.rotation.y += m.userData.spin * dt; m.position.y = m.userData.baseY + Math.sin(t * 0.4 + i) * 0.18; });
      shards.forEach(s => { s.rotation.y += s.userData.spin * dt; s.rotation.x += s.userData.spin * 0.6 * dt; s.position.y = s.userData.baseY + Math.sin(t * 0.7 + s.userData.ph) * 0.3; });
      // Camera bay chậm quanh kiến trúc
      ctx.camera.position.x = Math.sin(t * 0.07) * 3.4;
      ctx.camera.position.z = 13 - Math.abs(Math.cos(t * 0.07)) * 2.2;
      ctx.camera.lookAt(-1, 2.2, -6);
    },
  };
}

// ============================================================
// WORLD 02 — COSMIC VOID (Trần Đức)
// Tinh vân sprites nhiều lớp + hành tinh vân + thiên thạch + sao băng.
// Camera: tiến chậm rồi lùi (push-in).
// ============================================================
export function buildCosmicWorld(ctx) {
  const scene = baseScene(0x05070f, 0.016);
  scene.add(new THREE.AmbientLight(0x334466, 1.1));
  const sun = new THREE.DirectionalLight(0xaac8ff, 2.2); sun.position.set(-8, 6, 8); scene.add(sun);
  const nebLight = new THREE.PointLight(0x2dd4bf, 50, 70, 1.6); nebLight.position.set(6, 3, -8); scene.add(nebLight);

  scene.add(particles(ctx.mobile ? 1400 : 2600, [44, 24, 30], 0xdbeafe, 0.075, 5));
  scene.add(particles(ctx.mobile ? 400 : 800, [30, 16, 20], 0x93c5fd, 0.05, 4));

  // Tinh vân: sprites mềm nhiều lớp, màu khác nhau
  const nebulae = [];
  const nebColors = ['rgba(45,212,191,', 'rgba(103,232,249,', 'rgba(167,139,250,', 'rgba(59,130,246,'];
  for (let i = 0; i < (ctx.mobile ? 10 : 18); i++) {
    const col = pick(nebColors);
    const tex = glowTexture(col + '0.85)', col + '0)');
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: rand(0.1, 0.26), depthWrite: false, blending: THREE.AdditiveBlending });
    const sp = new THREE.Sprite(mat);
    const sc = rand(14, 34); sp.scale.set(sc, sc * rand(0.5, 0.8), 1);
    sp.position.set(rand(-26, 26), rand(-4, 14), rand(-30, -12));
    sp.userData = { drift: rand(0.05, 0.25), ph: rand(0, 6), op: mat.opacity };
    scene.add(sp); nebulae.push(sp);
  }

  // Hành tinh với bề mặt vân
  const pTex = planetTexture('#1e3a5f', [['#7dd3fc', 0.35], ['#2dd4bf', 0.25], ['#0f2748', 0.5]], ['#a5f3fc', '#f0abfc', '#ffffff']);
  const planet = new THREE.Mesh(new THREE.SphereGeometry(3.1, 64, 48),
    new THREE.MeshStandardMaterial({ map: pTex, roughness: 0.65, metalness: 0.15, emissive: 0x0a1e3a }));
  planet.position.set(3.5, 3.4, -13); scene.add(planet);
  const pRing = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.09, 10, 120),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.4 }));
  pRing.position.copy(planet.position); pRing.rotation.set(1.25, 0.3, 0); scene.add(pRing);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(0.8, 32, 24),
    new THREE.MeshStandardMaterial({ color: 0x9db4cc, roughness: 0.9 }));
  moon.position.set(-7, 5.5, -16); scene.add(moon);

  // Vành đai thiên thạch
  const rocks = [];
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x6b7a8d, roughness: 0.95, metalness: 0.2 });
  for (let i = 0; i < (ctx.mobile ? 30 : 60); i++) {
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(rand(0.08, 0.35), 0), rockMat);
    const a = rand(0, Math.PI * 2), rad = rand(7, 13);
    r.position.set(Math.cos(a) * rad, rand(-3, 7), -10 + Math.sin(a) * rad * 0.5);
    r.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
    r.userData = { spin: rand(0.2, 1), ph: rand(0, 6) };
    scene.add(r); rocks.push(r);
  }

  // Sao băng: quả cầu sáng chạy theo đường cong lặp
  const comet = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), new THREE.MeshBasicMaterial({ color: 0xe0faff }));
  const cometTail = new THREE.PointLight(0x67e8f9, 12, 12, 2);
  comet.add(cometTail); scene.add(comet);
  const cometCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-20, 10, -14), new THREE.Vector3(-6, 6, -10),
    new THREE.Vector3(8, 8.5, -16), new THREE.Vector3(20, 4, -12),
  ]);

  const anchor = addAvatarAnchor(scene, 'cosmic', new THREE.Vector3(-3.4, 3.1, -7.5), 3.1);
  return {
    scene, portals: [],
    cameraPos: new THREE.Vector3(0, 2.8, 13), lookAt: new THREE.Vector3(0, 3, -8),
    update(t, dt) {
      if (ctx.reducedMotion) return;
      if (anchor) { anchor.position.y = anchor.userData.baseY + Math.sin(t * 0.65) * 0.13; anchor.userData.rings.forEach((r) => r.lookAt(ctx.camera.position)); }
      planet.rotation.y = t * 0.09; moon.rotation.y = t * 0.05;
      pRing.rotation.z = t * 0.04;
      nebulae.forEach(n => {
        n.position.x += Math.sin(t * 0.05 + n.userData.ph) * 0.003;
        n.material.opacity = n.userData.op * (0.8 + Math.sin(t * 0.18 + n.userData.ph) * 0.25);
      });
      rocks.forEach(r => { r.rotation.x += r.userData.spin * dt; r.rotation.y += r.userData.spin * 0.7 * dt; r.position.y += Math.sin(t + r.userData.ph) * 0.002; });
      const u = (t * 0.045) % 1;
      comet.position.copy(cometCurve.getPoint(u));
      comet.visible = u < 0.92;
      // Camera push-in chậm, lùi nhẹ theo chu kỳ
      const push = Math.sin(t * 0.06) * 1.6;
      ctx.camera.position.set(Math.sin(t * 0.045) * 1.4, 2.8 + Math.sin(t * 0.07) * 0.5, 13 - push);
      ctx.camera.lookAt(0, 3, -8);
    },
  };
}

// ============================================================
// WORLD 03 — ABANDONED FUTURE (Hoàng Lâm)
// Hành lang cột khổng lồ, sương, mảnh vỡ, sáng hổ phách nhấp nháy.
// Camera: bay xuyên hành lang (ping-pong).
// ============================================================
export function buildAbandonedWorld(ctx) {
  const scene = baseScene(0x0b0d0a, 0.045);
  scene.add(new THREE.AmbientLight(0x3a4238, 1.2));
  const hemi = new THREE.HemisphereLight(0x8a9784, 0x11130e, 0.7); scene.add(hemi);
  const amber = new THREE.PointLight(0xffb454, 90, 60, 1.6); amber.position.set(0, 7, -14); scene.add(amber);
  const cold = new THREE.DirectionalLight(0xb8c9bb, 1.1); cold.position.set(-6, 12, 4); scene.add(cold);

  const concrete = new THREE.MeshStandardMaterial({ color: 0x4a524a, roughness: 0.95, metalness: 0.08 });
  const darkConc = new THREE.MeshStandardMaterial({ color: 0x2c332c, roughness: 1, metalness: 0.05 });

  // Hai dãy cột + dầm dọc hành lang
  const corridor = new THREE.Group(); scene.add(corridor);
  for (let i = 0; i < 16; i++) {
    const z = 8 - i * 4.2;
    [-6.5, 6.5].forEach((x) => {
      const h = rand(9, 15);
      const col = new THREE.Mesh(pick([new THREE.BoxGeometry(1.4, h, 1.4), new THREE.CylinderGeometry(0.8, 1, h, 10)]),
        i % 3 ? concrete : darkConc);
      col.position.set(x + rand(-0.5, 0.5), h / 2 - 2, z + rand(-0.6, 0.6));
      col.rotation.y = rand(0, 3);
      if (Math.random() > 0.82) col.rotation.z = rand(-0.18, 0.18); // cột nghiêng — đổ nát
      corridor.add(col);
    });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(15, 0.9, 1.2), darkConc);
    beam.position.set(rand(-0.6, 0.6), rand(8.5, 11), z);
    beam.rotation.z = rand(-0.06, 0.06);
    corridor.add(beam);
    // Sàn vỡ từng đoạn
    const slab = new THREE.Mesh(new THREE.BoxGeometry(rand(8, 14), 0.35, 3.6), i % 2 ? concrete : darkConc);
    slab.position.set(rand(-2, 2), -2.4, z + 1.8);
    slab.rotation.set(rand(-0.04, 0.04), rand(0, 0.12), rand(-0.05, 0.05));
    corridor.add(slab);
  }
  // Tấm tường khổng lồ phía xa + khe sáng
  const endWall = new THREE.Mesh(new THREE.BoxGeometry(26, 20, 2), darkConc);
  endWall.position.set(0, 5, -58); scene.add(endWall);
  const slit = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 16),
    new THREE.MeshBasicMaterial({ color: 0xffc26b, transparent: true, opacity: 0.9 }));
  slit.position.set(-3, 5, -56.8); slit.rotation.z = 0.08; scene.add(slit);

  // Tia sáng volumetric giả lập: plane additive nghiêng
  const shafts = [];
  for (let i = 0; i < (ctx.mobile ? 5 : 9); i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffc987, transparent: true, opacity: rand(0.05, 0.1),
      side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const shaft = new THREE.Mesh(new THREE.PlaneGeometry(rand(1.5, 3.5), 16), mat);
    shaft.position.set(rand(-6, 6), 5, rand(-34, 4));
    shaft.rotation.set(0.2, rand(0, 3), 0.5);
    shaft.userData = { op: mat.opacity, ph: rand(0, 6) };
    scene.add(shaft); shafts.push(shaft);
  }

  // Mảnh vỡ trôi + bụi
  const debris = [];
  for (let i = 0; i < (ctx.mobile ? 22 : 44); i++) {
    const d = new THREE.Mesh(pick([new THREE.BoxGeometry(rand(0.15, 0.7), rand(0.1, 0.4), rand(0.15, 0.6)), new THREE.TetrahedronGeometry(rand(0.1, 0.3), 0)]),
      Math.random() > 0.5 ? concrete : darkConc);
    d.position.set(rand(-7, 7), rand(-1.5, 8), rand(-42, 8));
    d.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
    d.userData = { spin: rand(0.2, 0.9), baseY: d.position.y, ph: rand(0, 6) };
    scene.add(d); debris.push(d);
  }
  scene.add(particles(ctx.mobile ? 600 : 1200, [9, 6, 26], 0xc9b78a, 0.045, 3));

  const anchor = addAvatarAnchor(scene, 'abandoned', new THREE.Vector3(-2.4, 3.4, -22), 4.2);
  return {
    scene, portals: [],
    cameraPos: new THREE.Vector3(0, 2.2, 10), lookAt: new THREE.Vector3(0, 2.6, -20),
    update(t, dt) {
      if (ctx.reducedMotion) return;
      // Đèn hổ phách nhấp nháy như điện chập chờn
      if (anchor) { anchor.position.y = anchor.userData.baseY + Math.sin(t * 0.65) * 0.13; anchor.userData.rings.forEach((r) => r.lookAt(ctx.camera.position)); }
      const flicker = Math.sin(t * 13) * Math.sin(t * 2.7) > 0.86 ? 0.25 : 1;
      amber.intensity = (80 + Math.sin(t * 0.9) * 15) * flicker;
      slit.material.opacity = 0.75 + Math.sin(t * 1.3) * 0.2;
      shafts.forEach(s => { s.material.opacity = s.userData.op * (0.7 + Math.sin(t * 0.35 + s.userData.ph) * 0.35); });
      debris.forEach(d => {
        d.rotation.x += d.userData.spin * dt; d.rotation.y += d.userData.spin * 0.8 * dt;
        d.position.y = d.userData.baseY + Math.sin(t * 0.5 + d.userData.ph) * 0.25;
      });
      // Camera bay xuyên hành lang, tới điểm giữa rồi quay lại (ping-pong êm)
      const span = 24;
      const prog = (Math.sin(t * 0.055 - Math.PI / 2) + 1) / 2; // 0→1→0
      ctx.camera.position.set(Math.sin(t * 0.11) * 1.6, 2.2 + Math.sin(t * 0.17) * 0.5, 10 - prog * span);
      ctx.camera.lookAt(ctx.camera.position.x * 0.4, 2.8, ctx.camera.position.z - 18);
    },
  };
}

// ============================================================
// WORLD 04 — DIGITAL DREAM (Minh Trí)
// Hình học trong suốt, knot biến đổi, bong bóng bay lên, sáng pastel.
// Camera: đu đưa mềm.
// ============================================================
export function buildDreamWorld(ctx) {
  const scene = baseScene(0x0a0a14, 0.03);
  scene.add(new THREE.AmbientLight(0x555577, 1.3));
  const lights = [];
  [[0xff9ed2, -8, 4, -6], [0x7df0ff, 8, 6, -8], [0xa7f3d0, 0, -2, 2]].forEach(([c, x, y, z]) => {
    const l = new THREE.PointLight(c, 55, 55, 1.6); l.position.set(x, y, z);
    l.userData = { base: new THREE.Vector3(x, y, z), ph: rand(0, 6) };
    scene.add(l); lights.push(l);
  });
  scene.add(particles(ctx.mobile ? 500 : 1000, [26, 14, 20], 0xfbcfe8, 0.055, 3));

  const pastels = [0xff9ed2, 0x7df0ff, 0xa7f3d0, 0xc4b5fd, 0xfde68a];
  const floaters = [];
  const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(1.7, 0.5, 160, 24),
    new THREE.MeshStandardMaterial({
      color: 0xfbcfe8, transparent: true, opacity: 0.5, roughness: 0.15, metalness: 0.1,
      emissive: 0x831843, emissiveIntensity: 0.55,
    }));
  knot.position.set(-3.5, 3.6, -10); scene.add(knot);
  const knotWire = new THREE.Mesh(new THREE.TorusKnotGeometry(1.7, 0.52, 90, 12),
    new THREE.MeshBasicMaterial({ color: 0x7df0ff, wireframe: true, transparent: true, opacity: 0.25 }));
  knotWire.position.copy(knot.position); scene.add(knotWire);
  floaters.push({ m: knot, spin: 0.35, ph: 0, knot: true }, { m: knotWire, spin: 0.35, ph: 0, knot: true });

  for (let i = 0; i < (ctx.mobile ? 16 : 28); i++) {
    const col = pick(pastels);
    const geo = pick([
      new THREE.IcosahedronGeometry(rand(0.35, 1.1), 0),
      new THREE.OctahedronGeometry(rand(0.4, 1), 0),
      new THREE.TorusGeometry(rand(0.4, 0.9), rand(0.1, 0.28), 14, 40),
      new THREE.ConeGeometry(rand(0.3, 0.6), rand(0.8, 1.8), 5),
    ]);
    const solid = Math.random() > 0.45;
    const mat = solid
      ? new THREE.MeshStandardMaterial({ color: col, transparent: true, opacity: rand(0.35, 0.65), roughness: 0.25, metalness: 0.2, emissive: col, emissiveIntensity: 0.18 })
      : new THREE.MeshBasicMaterial({ color: col, wireframe: true, transparent: true, opacity: rand(0.3, 0.6) });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(rand(-13, 13), rand(-2, 8.5), rand(-16, 0));
    m.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
    m.userData = { spin: new THREE.Vector3(rand(-0.4, 0.4), rand(-0.4, 0.4), rand(-0.4, 0.4)), baseY: m.position.y, ph: rand(0, 6) };
    scene.add(m); floaters.push({ m, spin: 0, ph: rand(0, 6) });
  }

  // Bong bóng bay lên
  const bubbles = [];
  const bubMat = new THREE.MeshStandardMaterial({
    color: 0xbfefff, transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.3,
    emissive: 0x155e75, emissiveIntensity: 0.4,
  });
  for (let i = 0; i < (ctx.mobile ? 18 : 34); i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(rand(0.12, 0.45), 20, 14), bubMat);
    b.position.set(rand(-12, 12), rand(-3, 9), rand(-14, 2));
    b.userData = { speed: rand(0.25, 0.8), ph: rand(0, 6) };
    scene.add(b); bubbles.push(b);
  }
  // Vòng xoáy sàn
  const swirl = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Mesh(new THREE.TorusGeometry(2 + i * 1.3, 0.045, 10, 90),
      new THREE.MeshBasicMaterial({ color: pastels[i], transparent: true, opacity: 0.5 - i * 0.1 }));
    g.rotation.x = Math.PI / 2; g.position.y = -2.6 + i * 0.04;
    swirl.add(g);
  }
  swirl.position.set(2, 0, -7); scene.add(swirl);

  const anchor = addAvatarAnchor(scene, 'dream', new THREE.Vector3(3.4, 3.1, -6.5), 3);
  return {
    scene, portals: [],
    cameraPos: new THREE.Vector3(0, 2.6, 12.5), lookAt: new THREE.Vector3(0, 2.8, -8),
    update(t, dt) {
      if (ctx.reducedMotion) return;
      if (anchor) { anchor.position.y = anchor.userData.baseY + Math.sin(t * 0.65) * 0.13; anchor.userData.rings.forEach((r) => r.lookAt(ctx.camera.position)); }
      const pulse = 1 + Math.sin(t * 0.9) * 0.07;
      knot.scale.setScalar(pulse); knotWire.scale.setScalar(pulse);
      knot.rotation.x = t * 0.22; knot.rotation.y = t * 0.3;
      knotWire.rotation.x = t * 0.22; knotWire.rotation.y = t * 0.3;
      floaters.forEach(f => {
        if (f.knot) return;
        f.m.rotation.x += f.m.userData.spin.x * dt;
        f.m.rotation.y += f.m.userData.spin.y * dt;
        f.m.position.y = f.m.userData.baseY + Math.sin(t * 0.55 + f.m.userData.ph) * 0.4;
      });
      bubbles.forEach(b => {
        b.position.y += b.userData.speed * dt;
        b.position.x += Math.sin(t * 1.2 + b.userData.ph) * 0.004;
        if (b.position.y > 10) b.position.y = -3;
      });
      lights.forEach((l, i) => {
        l.position.x = l.userData.base.x + Math.sin(t * 0.3 + l.userData.ph) * 2.5;
        l.position.y = l.userData.base.y + Math.cos(t * 0.23 + i * 2) * 1.8;
      });
      swirl.rotation.y = t * 0.16;
      // Camera đu đưa mềm
      ctx.camera.position.set(Math.sin(t * 0.12) * 2.2, 2.6 + Math.sin(t * 0.09) * 0.9, 12.5);
      ctx.camera.lookAt(0, 2.8, -8);
    },
  };
}

// ============================================================
// WORLD 05 — NEON FRONTIER (Anh Thế)
// Skyline sci-fi: tòa nhà viền sáng, vệt sáng giao thông chạy.
// Camera: bay lượn giữa phố.
// ============================================================
export function buildNeonWorld(ctx) {
  const scene = baseScene(0x060812, 0.032);
  scene.add(new THREE.AmbientLight(0x22304d, 1.5));
  const moonLight = new THREE.DirectionalLight(0x9fd8ff, 1.4); moonLight.position.set(-6, 14, -10); scene.add(moonLight);
  const glowA = new THREE.PointLight(0x22e6ff, 70, 60, 1.6); glowA.position.set(0, 4, -6); scene.add(glowA);
  const glowB = new THREE.PointLight(0xff4fd8, 45, 55, 1.6); glowB.position.set(-6, 3, -22); scene.add(glowB);
  scene.add(particles(ctx.mobile ? 400 : 800, [24, 12, 26], 0x67e8f9, 0.05, 5));

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0d1424, roughness: 0.6, metalness: 0.5 });
  const edgeCols = [0x22e6ff, 0xff4fd8, 0x7dd3fc, 0xa7f3d0];
  const buildings = new THREE.Group(); scene.add(buildings);
  const edgeMats = edgeCols.map(c => new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: 0.75 }));

  function building(x, z) {
    const w = rand(1.6, 3.4), h = rand(4, 16), d = rand(1.6, 3.4);
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyMat);
    body.position.y = h / 2 - 2.5;
    g.add(body);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(body.geometry), pick(edgeMats));
    edges.position.copy(body.position); g.add(edges);
    // Cửa sổ sáng ngẫu nhiên (plane nhỏ trên mặt trước)
    const winMat = new THREE.MeshBasicMaterial({ color: pick(edgeCols), transparent: true, opacity: 0.85 });
    const rows = Math.floor(h * 0.9);
    for (let r = 0; r < rows; r++) {
      if (Math.random() > 0.45) continue;
      const win = new THREE.Mesh(new THREE.PlaneGeometry(rand(0.18, 0.4), 0.12), winMat);
      win.position.set(rand(-w / 2 + 0.3, w / 2 - 0.3), -2.5 + 0.5 + r * 0.55, d / 2 + 0.02);
      g.add(win);
    }
    // Ăng-ten đỉnh
    if (Math.random() > 0.5) {
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, rand(1, 2.4), 6),
        new THREE.MeshBasicMaterial({ color: pick(edgeCols) }));
      ant.position.y = h - 2.5 + 0.8; g.add(ant);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xff3355 }));
      beacon.position.y = ant.position.y + 1.1; beacon.userData.beacon = true; g.add(beacon);
    }
    g.position.set(x, 0, z);
    return g;
  }

  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < (ctx.mobile ? 14 : 22); i++) {
      buildings.add(building(side * rand(7, 15), 6 - i * rand(2.4, 3.4) - rand(0, 1.5)));
    }
  }
  for (let i = 0; i < (ctx.mobile ? 8 : 16); i++) buildings.add(building(rand(-22, 22), rand(-52, -36)));

  // Mặt phố: lưới + vệt sáng giao thông hai làn chạy ngược nhau
  const road = new THREE.Mesh(new THREE.PlaneGeometry(11, 90),
    new THREE.MeshStandardMaterial({ color: 0x070b16, roughness: 0.4, metalness: 0.6 }));
  road.rotation.x = -Math.PI / 2; road.position.set(0, -2.45, -24); scene.add(road);
  const roadGrid = new THREE.GridHelper(90, 45, 0x0e4a5f, 0x0a2f42);
  roadGrid.material.transparent = true; roadGrid.material.opacity = 0.35;
  roadGrid.rotation.y = Math.PI / 2; roadGrid.position.set(0, -2.4, -24); scene.add(roadGrid);

  const streams = [];
  function makeStream(laneX, color, dir) {
    const grp = new THREE.Group();
    for (let i = 0; i < (ctx.mobile ? 8 : 14); i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, rand(1.2, 3)),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }));
      s.position.set(laneX + rand(-0.25, 0.25), -2.1, rand(-54, 8));
      s.userData.speed = rand(9, 18) * dir;
      grp.add(s); streams.push(s);
    }
    scene.add(grp);
  }
  makeStream(-2.2, 0x22e6ff, 1); makeStream(2.2, 0xff4fd8, -1);
  makeStream(-0.6, 0x7dd3fc, 1); makeStream(0.6, 0xf0abfc, -1);

  // Vòng cổng neon phía xa
  const gate = new THREE.Group();
  const gateRing = new THREE.Mesh(new THREE.TorusGeometry(5, 0.08, 12, 80),
    new THREE.MeshBasicMaterial({ color: 0x22e6ff, transparent: true, opacity: 0.8 }));
  const gateRing2 = new THREE.Mesh(new THREE.TorusGeometry(5.7, 0.04, 10, 80),
    new THREE.MeshBasicMaterial({ color: 0xff4fd8, transparent: true, opacity: 0.6 }));
  gateRing2.rotation.x = 0.5;
  gate.add(gateRing, gateRing2); gate.position.set(0, 3.5, -42); scene.add(gate);

  const anchor = addAvatarAnchor(scene, 'neon', new THREE.Vector3(0, 4.4, -16), 3.4);
  return {
    scene, portals: [],
    cameraPos: new THREE.Vector3(0, 2.2, 11), lookAt: new THREE.Vector3(0, 2.6, -20),
    update(t, dt) {
      if (ctx.reducedMotion) return;
      if (anchor) { anchor.position.y = anchor.userData.baseY + Math.sin(t * 0.65) * 0.13; anchor.userData.rings.forEach((r) => r.lookAt(ctx.camera.position)); }
      streams.forEach(s => {
        s.position.z += s.userData.speed * dt;
        if (s.position.z > 10) s.position.z = -54;
        if (s.position.z < -56) s.position.z = 8;
      });
      gate.rotation.z = t * 0.12; gateRing2.rotation.y = t * 0.3;
      glowA.intensity = 65 + Math.sin(t * 1.7) * 12;
      // Camera bay lượn giữa phố, hơi nghiêng theo đường cong
      const prog = (Math.sin(t * 0.05 - Math.PI / 2) + 1) / 2;
      ctx.camera.position.set(Math.sin(t * 0.14) * 2.4, 2.2 + Math.sin(t * 0.2) * 0.7, 11 - prog * 16);
      ctx.camera.lookAt(Math.sin(t * 0.14 + 0.6) * 2, 2.8, ctx.camera.position.z - 18);
    },
  };
}

// ============================================================
// WORLD 06 — SUNSET REACH (Anh Định)
// Hoàng hôn trên mặt nước: trời gradient ấm, mặt trời lặn, cầu vòm
// in bóng, đom đóm/ánh sáng ấm trôi. Camera: trôi ngang dọc bờ.
// ============================================================
export function buildSunsetWorld(ctx) {
  const scene = baseScene(0x140d0b, 0.015);
  scene.add(new THREE.AmbientLight(0x8a5a44, 1.6));
  const sunLight = new THREE.DirectionalLight(0xffb37a, 2.6);
  sunLight.position.set(-6, 5, -18); scene.add(sunLight);
  const warm = new THREE.PointLight(0xff9e5e, 90, 60, 1.7);
  warm.position.set(-3, 4, -12); scene.add(warm);

  // Vòm trời gradient hoàng hôn (canvas texture trên cầu BackSide, không ăn fog)
  const sc = document.createElement('canvas'); sc.width = 64; sc.height = 512;
  const sg = sc.getContext('2d');
  const sgrad = sg.createLinearGradient(0, 0, 0, 512);
  sgrad.addColorStop(0, '#24344f'); sgrad.addColorStop(0.45, '#7a5a52');
  sgrad.addColorStop(0.68, '#d98a5e'); sgrad.addColorStop(0.78, '#ffb37a');
  sgrad.addColorStop(0.86, '#3a2418'); sgrad.addColorStop(1, '#120b08');
  sg.fillStyle = sgrad; sg.fillRect(0, 0, 64, 512);
  const skyTex = new THREE.CanvasTexture(sc); skyTex.colorSpace = THREE.SRGBColorSpace;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(70, 32, 18),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false }));
  scene.add(sky);

  // Mặt trời lặn + quầng sáng
  const sun = new THREE.Mesh(new THREE.SphereGeometry(3.1, 40, 28),
    new THREE.MeshBasicMaterial({ color: 0xffc38a, fog: false }));
  sun.position.set(-3, 4.6, -30); scene.add(sun);
  const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex(), color: 0xff9e5e, transparent: true, opacity: 0.5,
    depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  }));
  sunGlow.scale.set(19, 19, 1); sunGlow.position.copy(sun.position); scene.add(sunGlow);

  // Mặt nước phản chiếu + vệt sáng mặt trời loang trên nước
  const sea = new THREE.Mesh(new THREE.CircleGeometry(48, 48),
    new THREE.MeshStandardMaterial({ color: 0x16222e, metalness: 0.85, roughness: 0.18, envMap: chromeEnv(), envMapIntensity: 0.7 }));
  sea.rotation.x = -Math.PI / 2; sea.position.y = -2.6; scene.add(sea);
  const glintMat = new THREE.MeshBasicMaterial({
    color: 0xff9e5e, transparent: true, opacity: 0.16,
    depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const glint = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 30), glintMat);
  glint.rotation.x = -Math.PI / 2; glint.position.set(-3, -2.55, -13); scene.add(glint);

  // Cầu vòm in bóng phía xa + cột đá hai bên bờ (silhouette)
  const silMat = new THREE.MeshStandardMaterial({ color: 0x120c09, roughness: 1, metalness: 0.05 });
  const bridge = new THREE.Mesh(new THREE.TorusGeometry(9, 0.22, 10, 48, Math.PI), silMat);
  bridge.position.set(0, -2.6, -19); scene.add(bridge);
  for (let i = 0; i < 10; i++) {
    const side = i % 2 ? 1 : -1;
    const h = rand(2.5, 7);
    const rock = new THREE.Mesh(pick([new THREE.ConeGeometry(rand(0.9, 1.8), h, 7), new THREE.BoxGeometry(rand(1, 2), h, rand(1, 2))]), silMat);
    rock.position.set(side * rand(7, 17), -2.6 + h / 2, rand(-22, 2));
    rock.rotation.y = rand(0, 3); rock.rotation.z = rand(-0.08, 0.08);
    scene.add(rock);
  }
  scene.add(particles(ctx.mobile ? 350 : 700, [17, 6, 14], 0xffc98a, 0.07, 2.5));

  const anchor = addAvatarAnchor(scene, 'sunset', new THREE.Vector3(3.1, 2.6, -6), 3);
  return {
    scene, portals: [],
    cameraPos: new THREE.Vector3(0, 2.4, 12), lookAt: new THREE.Vector3(-1, 3, -12),
    update(t, dt) {
      if (ctx.reducedMotion) return;
      if (anchor) { anchor.position.y = anchor.userData.baseY + Math.sin(t * 0.65) * 0.13; anchor.userData.rings.forEach((r) => r.lookAt(ctx.camera.position)); }
      sunGlow.material.opacity = 0.46 + Math.sin(t * 0.8) * 0.07;
      glintMat.opacity = 0.13 + Math.sin(t * 1.7) * 0.045;
      warm.intensity = 85 + Math.sin(t * 0.7) * 14;
      // Camera trôi ngang dọc bờ, giữ hoàng hôn trong khung hình
      ctx.camera.position.set(Math.sin(t * 0.06) * 2.4, 2.4 + Math.sin(t * 0.09) * 0.45, 12);
      ctx.camera.lookAt(-1 + Math.sin(t * 0.06) * 0.7, 3.1, -12);
    },
  };
}

export const BUILDERS = {
  hub: buildHub,
  chrome: buildChromeWorld,
  cosmic: buildCosmicWorld,
  abandoned: buildAbandonedWorld,
  dream: buildDreamWorld,
  neon: buildNeonWorld,
  sunset: buildSunsetWorld,
};
