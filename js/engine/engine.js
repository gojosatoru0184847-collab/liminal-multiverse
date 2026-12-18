// ============================================================
// engine.js — Renderer, loop, raycast portal, camera parallax,
// tải world lười (lazy) và dispose khi rời world (chống leak).
// ============================================================
import * as THREE from 'three';
import { BUILDERS } from './worlds.js';

export const isMobile = () =>
  matchMedia('(max-width: 820px)').matches || /Android|iPhone|iPad/i.test(navigator.userAgent);

export const prefersReducedMotion = () =>
  matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Engine {
  constructor(canvas, { onHoverPortal, onClickPortal, onFallback, onRestored, onPortalsFrame } = {}) {
    this.canvas = canvas;
    this.onHoverPortal = onHoverPortal;
    this.onClickPortal = onClickPortal;
    this.onRestored = onRestored;
    this.onPortalsFrame = onPortalsFrame;
    this._projV = new THREE.Vector3();
    // Nếu GPU/context mất (thiết bị yếu, đổi tab lâu...): hiện nền dự phòng
    // CSS thay vì canvas trắng. Context khôi phục thì tự chạy lại.
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); onFallback?.(new Error('WebGL context lost')); });
    canvas.addEventListener('webglcontextrestored', () => { this.clock?.getDelta(); onRestored?.(); });
    this.mobile = isMobile();
    this.reducedMotion = prefersReducedMotion();
    // Ngoài màn hình lúc khởi tạo: tránh raycast trúng portal giữa màn hình
    // trước khi người dùng di chuyển chuột/chạm lần đầu.
    this.pointer = new THREE.Vector2(2, 2);
    this.pointerTarget = { x: 0, y: 0 };
    this.hasPointer = false;
    this.scrollDrift = 0; // 0..1 theo scroll trang hub
    this.current = null;
    this.currentKey = null;
    this.hoveredHit = null;
    this.disposed = false;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch (e) {
      onFallback?.(e);
      this.available = false;
      return;
    }
    this.available = true;
    this.renderer = renderer;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, this.mobile ? 1.75 : 2));
    renderer.setSize(innerWidth, innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    this.camera = new THREE.PerspectiveCamera(innerWidth / innerHeight < 1 ? 76 : 58, innerWidth / innerHeight, 0.1, 220);
    this.camera.position.set(0, 2.4, 15.5);
    this.raycaster = new THREE.Raycaster();
    this.clock = new THREE.Clock();

    addEventListener('resize', () => this.handleResize());
    addEventListener('pointermove', (e) => this.handlePointer(e), { passive: true });
    // Lắng nghe ở window (không chỉ canvas): lớp Hero phủ lên canvas sẽ chặn
    // sự kiện chạm tới canvas, khiến chạm vào portal không ăn.
    addEventListener('pointerdown', (e) => { this.downPos = { x: e.clientX, y: e.clientY }; });
    addEventListener('pointerup', (e) => {
      if (e.target?.closest?.('a,button,input,textarea,select')) { this.downPos = null; return; }
      // Chỉ tính click khi không phải drag
      if (!this.downPos) return;
      const dx = e.clientX - this.downPos.x, dy = e.clientY - this.downPos.y;
      this.downPos = null;
      if (Math.hypot(dx, dy) > 8) return;
      // Cập nhật ray ngay tại điểm chạm (mobile không có hover)
      this.pointer.x = (e.clientX / innerWidth) * 2 - 1;
      this.pointer.y = -((e.clientY / innerHeight) * 2 - 1);
      const hit = this.currentKey === 'hub' ? (this.castPortals() ?? this.hoveredHit) : this.hoveredHit;
      if (hit) this.onClickPortal?.(hit);
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) this.clock.getDelta(); // tránh nhảy thời gian khi quay lại tab
    });
    this.loop();
  }

  handleResize() {
    if (!this.available) return;
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.fov = this.camera.aspect < 1 ? 76 : 58; // màn dọc: mở góc nhìn ngang
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(innerWidth, innerHeight);
  }

  handlePointer(e) {
    this.hasPointer = true;
    this.pointerTarget.x = (e.clientX / innerWidth) * 2 - 1;
    this.pointerTarget.y = (e.clientY / innerHeight) * 2 - 1;
    this.pointer.x = this.pointerTarget.x;
    this.pointer.y = -this.pointerTarget.y;
  }

  /** Tải world theo key ('hub' | worldId). Dispose scene cũ hoàn toàn. */
  loadWorld(key) {
    if (!this.available) return null;
    this.disposeCurrent();
    const ctx = {
      renderer: this.renderer, camera: this.camera,
      mobile: this.mobile, reducedMotion: this.reducedMotion,
    };
    const built = BUILDERS[key](ctx);
    // Dithering giúp chống vệt loang màu (banding) trên nền chuyển sắc/sương mù
    built.scene.traverse((o) => {
      const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      ms.forEach((m) => { if ('dithering' in m) m.dithering = true; });
    });
    this.current = built;
    this.currentKey = key;
    if (built.cameraPos) this.camera.position.copy(built.cameraPos);
    if (built.lookAt) this.camera.lookAt(built.lookAt);
    return built;
  }

  disposeCurrent() {
    if (!this.current?.scene) return;
    const scene = this.current.scene;
    scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
      mats.forEach((m) => {
        for (const k in m) {
          const v = m[k];
          if (v && v.isTexture) v.dispose();
        }
        m.dispose();
      });
    });
    if (scene.environment) scene.environment.dispose();
    this.current = null;
    this.currentKey = null;
    this.hoveredHit = null;
  }

  castPortals() {
    if (!this.current?.portals?.length) return null;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.current.portals, false);
    return hits[0]?.object ?? null;
  }

  loop() {
    if (this.disposed) return;
    requestAnimationFrame(() => this.loop());
    if (!this.available || document.hidden || !this.current) return;
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;

    // Hover portal (chỉ ở Hub, chuột thật)
    if (this.currentKey === 'hub' && !this.mobile && this.hasPointer) {
      const hit = this.castPortals();
      if (hit !== this.hoveredHit) {
        if (this.hoveredHit) this.current.setHovered?.(this.hoveredHit, false);
        this.hoveredHit = hit;
        if (hit) this.current.setHovered?.(hit, true);
        this.onHoverPortal?.(hit);
        document.body.style.cursor = hit ? 'pointer' : '';
      } else if (hit) {
        this.onHoverPortal?.(hit, true);
      }
    }

    this.current.update?.(t, dt);

    // Parallax camera theo chuột — chỉ khi world không tự điều khiển camera.
    // Các world có camera riêng: builder đã set camera trong update()
    // nên parallax chỉ áp dụng nhẹ cho Hub.
    if (this.currentKey === 'hub' && !this.reducedMotion && !this.camTweening) {
      const px = this.pointerTarget.x * 1.5;
      const py = -this.pointerTarget.y * 0.8;
      const base = this.current.cameraPos;
      this.camera.position.x += (base.x + px - this.camera.position.x) * Math.min(1, dt * 2.2);
      this.camera.position.y += (base.y + py + this.scrollDrift * -1.2 - this.camera.position.y) * Math.min(1, dt * 2.2);
      this.camera.position.z += (base.z - this.scrollDrift * 3.5 - this.camera.position.z) * Math.min(1, dt * 2.2);
      this.camera.lookAt(this.current.lookAt.x + this.pointerTarget.x * 0.8, this.current.lookAt.y, -3);
    }

    // Chiếu vị trí portal (Hub) ra tọa độ màn hình cho nhãn HTML neo không gian
    if (this.currentKey === 'hub' && this.onPortalsFrame && this.current.portals?.length) {
      const items = this.current.portals.map((hit, idx) => {
        const g = hit.userData.group;
        g.getWorldPosition(this._projV);
        const dist = this.camera.position.distanceTo(this._projV);
        const v = this._projV.clone().project(this.camera);
        const x = (v.x * 0.5 + 0.5) * innerWidth;
        const yCenter = (-v.y * 0.5 + 0.5) * innerHeight;
        // Nhãn nằm NGAY DƯỚI cổng (không che avatar trong portal)
        const rPx = (2.0 * g.scale.x * (innerHeight * 0.5)) / (dist * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)));
        const y = yCenter + rPx + 26 + (this.camera.aspect < 1 ? (idx % 2 ? 38 : -4) : 0);
        return {
          memberId: hit.userData.memberId, x, y, dist,
          visible: v.z < 1 && x > -60 && x < innerWidth + 60 && y > -40 && y < innerHeight + 40,
          scale: THREE.MathUtils.clamp(17 / dist, 0.72, 1.12),
          opacity: this.camTweening ? 0 : 1,
        };
      });
      this.onPortalsFrame(items);
    }

    this.renderer.render(this.current.scene, this.camera);
  }

  /** Animate camera tới vị trí rồi gọi callback (dùng GSAP nếu có). */
  flyTo(position, lookAtVec, duration = 1.15, onDone) {
    if (!this.available) { onDone?.(); return; }
    this.camTweening = true;
    const g = window.gsap;
    if (!g || this.reducedMotion) {
      this.camera.position.copy(position);
      if (lookAtVec) this.camera.lookAt(lookAtVec);
      this.camTweening = false; onDone?.(); return;
    }
    const proxy = { lx: this.camera.position.x, ly: this.camera.position.y, lz: this.camera.position.z };
    g.to(this.camera.position, {
      x: position.x, y: position.y, z: position.z, duration,
      ease: 'power2.inOut',
      onUpdate: () => { if (lookAtVec) this.camera.lookAt(lookAtVec); },
      onComplete: () => { this.camTweening = false; onDone?.(); },
    });
  }

  portalPos(hit) {
    return this.current?.portalWorldPos?.(hit) ?? new THREE.Vector3(0, 2, 0);
  }

  dispose() {
    this.disposed = true;
    this.disposeCurrent();
    this.renderer?.dispose();
  }
}
