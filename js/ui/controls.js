/**
 * 视角与导航控制器
 * - 环绕视角（OrbitControls）：围绕房间中心，距离/俯仰限制，墙体自动剖切，高于 2.75 自动隐藏顶面（且尊重顶面开关）
 * - 漫游视角（Roam）：桌面 PointerLock + WASD/方向键 + Shift 加速（含未锁定时拖拽环顾兜底）；
 *   手机左下虚拟摇杆 + 右侧滑动环顾；眼高 1.55，半径 0.2，2D 圆形对 AABB 碰撞滑移
 * - 预设机位 1.2 秒平滑飞行过渡
 * - FOV 自适应：桌面 70，手机竖屏 80
 */

import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CAMERAS } from '../config/cameras.js';

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

// 五次平滑缓动（起止零速度零加速度，1.2 秒飞行丝滑自然）
function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function createControls(ctx, { uiRoot, onPresetChange, onViewChange, onToast } = {}) {
  const { THREE, camera, canvas } = ctx;
  const camCfg = ctx.config.cameras || CAMERAS;
  const orbitCfg = camCfg.orbit || CAMERAS.orbit;
  const roamCfg = camCfg.roam || CAMERAS.roam;

  // ==================== 1. FOV 自适应 ====================
  function computeTargetFov() {
    const w = window.innerWidth || canvas.clientWidth || 1440;
    const h = window.innerHeight || canvas.clientHeight || 900;
    const isPortraitPhone = (ctx.isMobile && h >= w) || (w <= 768 && h >= w);
    return isPortraitPhone
      ? (camCfg.fov?.mobilePortrait ?? 80)
      : (camCfg.fov?.desktop ?? 70);
  }

  function syncFov() {
    const targetFov = computeTargetFov();
    if (Math.abs(camera.fov - targetFov) > 0.01) {
      camera.fov = targetFov;
      camera.updateProjectionMatrix();
    }
  }
  syncFov();
  window.addEventListener('resize', syncFov);

  // ==================== 2. OrbitControls ====================
  const orbit = new OrbitControls(camera, canvas);
  orbit.enableDamping = true;
  orbit.dampingFactor = orbitCfg.dampingFactor ?? 0.075;
  orbit.minDistance = orbitCfg.minDistance ?? 0.75;
  orbit.maxDistance = orbitCfg.maxDistance ?? 8.6;
  orbit.minPolarAngle = orbitCfg.minPolarAngle ?? 0.08;
  orbit.maxPolarAngle = orbitCfg.maxPolarAngle ?? Math.PI * 0.488;
  orbit.panSpeed = 0.75;
  orbit.rotateSpeed = 0.78;
  orbit.zoomSpeed = 0.9;

  // 初始落位：门口全景（围绕房间内部向中心/西北望，不穿门扇）
  const initPreset = (camCfg.presets && camCfg.presets[0]) || CAMERAS.presets[0];
  camera.position.set(...initPreset.position);
  orbit.target.set(...(orbitCfg.target || [1.385, 1.0, 2.175]));
  // 对齐初始预设视线以确保开屏构图最佳
  if (initPreset.target) {
    orbit.target.set(...initPreset.target);
  }
  orbit.update();

  let activePresetId = initPreset.id || 'door';

  // 用户手动拖拽环绕时取消预设高亮
  orbit.addEventListener('start', () => {
    if (flight) {
      flight = null;
    }
  });

  // ==================== 3. 漫游 HUD & 虚拟摇杆 DOM ====================
  const roamBanner = document.createElement('div');
  roamBanner.className = 'ui-roam-banner';
  roamBanner.textContent = '点击画面锁定鼠标 · WASD / 方向键移动 · Shift 加速 · ESC 退出';

  const crosshair = document.createElement('div');
  crosshair.className = 'ui-crosshair';

  const roamTouchLayer = document.createElement('div');
  roamTouchLayer.className = 'ui-roam-touch';
  roamTouchLayer.innerHTML = `
    <div class="ui-look-zone" data-role="look-zone" aria-label="拖动环顾视角"></div>
    <div class="ui-joystick" data-role="joystick" aria-label="虚拟移动摇杆">
      <div class="ui-joystick-knob"></div>
    </div>
  `;

  if (uiRoot) {
    uiRoot.appendChild(roamBanner);
    uiRoot.appendChild(crosshair);
    uiRoot.appendChild(roamTouchLayer);
  }

  const lookZoneEl = roamTouchLayer.querySelector('.ui-look-zone');
  const joystickEl = roamTouchLayer.querySelector('.ui-joystick');
  const knobEl = roamTouchLayer.querySelector('.ui-joystick-knob');

  function isMobileViewport() {
    return Boolean(ctx.isMobile || (window.innerWidth && window.innerWidth <= 768));
  }

  // ==================== 4. 漫游输入状态 ====================
  const keys = new Set();
  const roamPos = new THREE.Vector3(...(roamCfg.spawnPosition || [1.58, 1.55, 2.48]));
  let roamYaw = roamCfg.spawnYaw ?? 0.48;
  let roamPitch = roamCfg.spawnPitch ?? -0.05;
  let isPointerLocked = false;
  let desktopDragLook = false;
  let desktopDragLastX = 0;
  let desktopDragLastY = 0;

  // 虚拟摇杆向量 (x: 左右 -1..1, y: 前后 -1..1，向上推为负 y 即前进)
  const joyVec = { x: 0, y: 0 };
  let joyPointerId = null;
  let joyCenter = { x: 0, y: 0 };
  const JOY_MAX_R = 36;

  let lookPointerId = null;
  let lookLast = { x: 0, y: 0 };

  function updateRoamBanner() {
    if (ctx.state.mode !== '3d' || ctx.state.view !== 'roam') {
      roamBanner.classList.remove('is-visible');
      crosshair.classList.remove('is-visible');
      roamTouchLayer.classList.remove('is-active');
      return;
    }
    const mobile = isMobileViewport();
    roamTouchLayer.classList.toggle('is-active', mobile);
    if (mobile) {
      roamBanner.textContent = '左下摇杆行走 · 右侧滑动环顾';
      roamBanner.classList.add('is-visible');
      crosshair.classList.remove('is-visible');
    } else {
      crosshair.classList.toggle('is-visible', isPointerLocked);
      roamBanner.textContent = isPointerLocked
        ? 'WASD / 方向键行走 · Shift 加速 · ESC 解锁鼠标'
        : '点击画面锁定鼠标（或按住拖拽环顾）· WASD / 方向键行走 · Shift 加速';
      roamBanner.classList.add('is-visible');
    }
  }

  // 键盘监听
  function onKeyDown(e) {
    if (ctx.state.mode !== '3d' || ctx.state.view !== 'roam') return;
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    const code = e.code;
    if (
      code === 'KeyW' || code === 'KeyA' || code === 'KeyS' || code === 'KeyD' ||
      code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowRight' ||
      code === 'ShiftLeft' || code === 'ShiftRight'
    ) {
      keys.add(code);
      if (code.startsWith('Arrow')) e.preventDefault();
    }
  }

  function onKeyUp(e) {
    keys.delete(e.code);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', () => keys.clear());

  // PointerLock（桌面漫游）
  function onCanvasClick() {
    if (ctx.state.mode !== '3d' || ctx.state.view !== 'roam') return;
    if (isMobileViewport()) return;
    if (document.pointerLockElement !== canvas && canvas.requestPointerLock) {
      try {
        const p = canvas.requestPointerLock();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch (_) {
        // 某些受限环境不支持 PointerLock，自动回退到拖拽环顾
      }
    }
  }
  canvas.addEventListener('click', onCanvasClick);

  document.addEventListener('pointerlockchange', () => {
    isPointerLocked = document.pointerLockElement === canvas;
    updateRoamBanner();
  });

  document.addEventListener('mousemove', (e) => {
    if (ctx.state.mode !== '3d' || ctx.state.view !== 'roam') return;
    if (isPointerLocked) {
      const sens = 0.0022;
      roamYaw -= (e.movementX || 0) * sens;
      roamPitch = clamp(roamPitch - (e.movementY || 0) * sens, -1.38, 1.38);
    }
  });

  // 桌面未锁定鼠标时的按住拖拽环顾兜底（同时兼容自动化测试）
  canvas.addEventListener('pointerdown', (e) => {
    if (ctx.state.mode !== '3d' || ctx.state.view !== 'roam') return;
    if (isMobileViewport() || isPointerLocked) return;
    desktopDragLook = true;
    desktopDragLastX = e.clientX;
    desktopDragLastY = e.clientY;
  });

  window.addEventListener('pointermove', (e) => {
    if (!desktopDragLook || isPointerLocked) return;
    if (ctx.state.mode !== '3d' || ctx.state.view !== 'roam') {
      desktopDragLook = false;
      return;
    }
    const dx = e.clientX - desktopDragLastX;
    const dy = e.clientY - desktopDragLastY;
    desktopDragLastX = e.clientX;
    desktopDragLastY = e.clientY;
    const sens = 0.0032;
    roamYaw -= dx * sens;
    roamPitch = clamp(roamPitch - dy * sens, -1.38, 1.38);
  });

  window.addEventListener('pointerup', () => {
    desktopDragLook = false;
  });

  // 手机左下虚拟摇杆（Pointer Events：兼容真实多指触控与 390x844 鼠标模拟）
  function resetJoystick() {
    joyPointerId = null;
    joyVec.x = 0;
    joyVec.y = 0;
    if (knobEl) knobEl.style.transform = 'translate(0px, 0px)';
  }

  function updateJoystickFromPoint(clientX, clientY) {
    let dx = clientX - joyCenter.x;
    let dy = clientY - joyCenter.y;
    const dist = Math.hypot(dx, dy);
    if (dist > JOY_MAX_R) {
      dx = (dx / dist) * JOY_MAX_R;
      dy = (dy / dist) * JOY_MAX_R;
    }
    joyVec.x = dx / JOY_MAX_R;
    joyVec.y = dy / JOY_MAX_R;
    if (knobEl) {
      knobEl.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
    }
  }

  joystickEl.addEventListener('pointerdown', (e) => {
    if (joyPointerId !== null) return;
    e.stopPropagation();
    e.preventDefault();
    joyPointerId = e.pointerId;
    const rect = joystickEl.getBoundingClientRect();
    joyCenter = {
      x: rect.left + rect.width * 0.5,
      y: rect.top + rect.height * 0.5,
    };
    try {
      joystickEl.setPointerCapture(e.pointerId);
    } catch (_) {}
    updateJoystickFromPoint(e.clientX, e.clientY);
  });

  joystickEl.addEventListener('pointermove', (e) => {
    if (e.pointerId !== joyPointerId) return;
    e.stopPropagation();
    e.preventDefault();
    updateJoystickFromPoint(e.clientX, e.clientY);
  });

  const endJoy = (e) => {
    if (e.pointerId !== joyPointerId) return;
    resetJoystick();
  };
  joystickEl.addEventListener('pointerup', endJoy);
  joystickEl.addEventListener('pointercancel', endJoy);

  // 手机右侧拖动环顾区域
  lookZoneEl.addEventListener('pointerdown', (e) => {
    if (lookPointerId !== null) return;
    lookPointerId = e.pointerId;
    lookLast = { x: e.clientX, y: e.clientY };
    try {
      lookZoneEl.setPointerCapture(e.pointerId);
    } catch (_) {}
  });

  lookZoneEl.addEventListener('pointermove', (e) => {
    if (e.pointerId !== lookPointerId) return;
    const dx = e.clientX - lookLast.x;
    const dy = e.clientY - lookLast.y;
    lookLast = { x: e.clientX, y: e.clientY };
    const sens = 0.0042;
    roamYaw -= dx * sens;
    roamPitch = clamp(roamPitch - dy * sens, -1.35, 1.35);
  });

  const endLook = (e) => {
    if (e.pointerId !== lookPointerId) return;
    lookPointerId = null;
  };
  lookZoneEl.addEventListener('pointerup', endLook);
  lookZoneEl.addEventListener('pointercancel', endLook);

  window.addEventListener('resize', updateRoamBanner);

  // ==================== 5. 2D 碰撞检测与滑移 ====================
  function resolveCollisions2D(pos, radius) {
    const room = ctx.config.room || { width: 2.77, depth: 4.35 };
    const W = room.width ?? 2.77;
    const D = room.depth ?? 4.35;
    const r = radius ?? 0.20;

    let px = pos.x;
    let pz = pos.z;

    // 兜底房间内墙边界约束（防止无 shell 时走出房间）
    px = clamp(px, r, W - r);
    pz = clamp(pz, r, D - r);

    const colliders = ctx.colliders || [];
    // 多轮迭代处理墙角与家具夹角贴墙滑移
    for (let iter = 0; iter < 3; iter++) {
      for (let i = 0; i < colliders.length; i++) {
        const b = colliders[i];
        const cx = clamp(px, b.minX, b.maxX);
        const cz = clamp(pz, b.minZ, b.maxZ);
        const vx = px - cx;
        const vz = pz - cz;
        const distSq = vx * vx + vz * vz;

        if (distSq < r * r) {
          if (distSq > 1e-8) {
            const dist = Math.sqrt(distSq);
            const push = r - dist;
            px += (vx / dist) * push;
            pz += (vz / dist) * push;
          } else {
            // 圆心落入碰撞盒内部：向最近的边推出
            const dLeft = Math.abs(px - b.minX);
            const dRight = Math.abs(b.maxX - px);
            const dTop = Math.abs(pz - b.minZ);
            const dBottom = Math.abs(b.maxZ - pz);
            const minD = Math.min(dLeft, dRight, dTop, dBottom);
            if (minD === dLeft) px = b.minX - r;
            else if (minD === dRight) px = b.maxX + r;
            else if (minD === dTop) pz = b.minZ - r;
            else pz = b.maxZ + r;
          }
        }
      }
      px = clamp(px, r, W - r);
      pz = clamp(pz, r, D - r);
    }

    pos.x = px;
    pos.z = pz;
  }

  function overlapsAnyCollider(x, z, r) {
    const room = ctx.config.room || { width: 2.77, depth: 4.35 };
    const W = room.width ?? 2.77;
    const D = room.depth ?? 4.35;
    if (x < r || x > W - r || z < r || z > D - r) return true;
    const colliders = ctx.colliders || [];
    for (let i = 0; i < colliders.length; i++) {
      const b = colliders[i];
      const cx = clamp(x, b.minX, b.maxX);
      const cz = clamp(z, b.minZ, b.maxZ);
      const dx = x - cx;
      const dz = z - cz;
      if (dx * dx + dz * dz < r * r * 0.85) return true;
    }
    return false;
  }

  function applyRoamCameraTransform() {
    camera.position.set(roamPos.x, roamCfg.eyeHeight ?? 1.55, roamPos.z);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = roamYaw;
    camera.rotation.x = roamPitch;
    camera.rotation.z = 0;
  }

  // ==================== 6. 平滑飞行（1.2s） ====================
  let flight = null;

  function findTargetSpec(id) {
    if (!id) return null;
    const cfg = ctx.config.cameras || CAMERAS;
    if (cfg.targets && cfg.targets[id]) {
      return cfg.targets[id];
    }
    const list = cfg.presets || CAMERAS.presets;
    const found = list.find((p) => p.id === id);
    if (found) {
      return {
        presetId: found.id,
        position: found.position,
        target: found.target,
      };
    }
    return null;
  }

  function flyTo(idOrSpec, duration = camCfg.flyDuration ?? 1.2) {
    const spec = typeof idOrSpec === 'string' ? findTargetSpec(idOrSpec) : idOrSpec;
    if (!spec || !spec.position || !spec.target) return false;

    // 若当前在漫游模式，自动切回环绕视角以执行预设飞行
    if (ctx.state.view !== 'orbit') {
      setView('orbit', { silentToast: true });
    }

    // 获取当前相机朝向交点作为平滑插值起点
    const startPos = camera.position.clone();
    const startTarget = orbit.target.clone();
    const endPos = new THREE.Vector3(...spec.position);
    const endTarget = new THREE.Vector3(...spec.target);

    activePresetId = spec.presetId !== undefined ? spec.presetId : (typeof idOrSpec === 'string' ? idOrSpec : null);
    if (onPresetChange) onPresetChange(activePresetId);

    if (duration <= 0.01) {
      camera.position.copy(endPos);
      orbit.target.copy(endTarget);
      orbit.update();
      flight = null;
      return true;
    }

    flight = {
      elapsed: 0,
      duration,
      startPos,
      startTarget,
      endPos,
      endTarget,
    };
    return true;
  }

  // ==================== 7. 视角切换（Orbit / Roam） ====================
  const tmpDir = new THREE.Vector3();

  function setView(nextView, opts = {}) {
    const view = nextView === 'roam' ? 'roam' : 'orbit';
    if (ctx.state.view === view && !opts.force) {
      updateRoamBanner();
      return;
    }

    flight = null;
    keys.clear();
    resetJoystick();
    desktopDragLook = false;

    if (view === 'roam') {
      orbit.enabled = false;
      const r = roamCfg.radius ?? 0.20;
      const eyeY = roamCfg.eyeHeight ?? 1.55;

      // 若当前相机已在房间可行走区域，就地落脚；否则落到门口安全出生点
      const curX = camera.position.x;
      const curZ = camera.position.z;
      if (!overlapsAnyCollider(curX, curZ, r)) {
        roamPos.set(curX, eyeY, curZ);
        camera.getWorldDirection(tmpDir);
        roamYaw = Math.atan2(-tmpDir.x, -tmpDir.z);
        roamPitch = clamp(Math.asin(clamp(tmpDir.y, -0.99, 0.99)), -0.65, 0.65);
      } else {
        const sp = roamCfg.spawnPosition || [1.58, eyeY, 2.48];
        roamPos.set(sp[0], eyeY, sp[2]);
        resolveCollisions2D(roamPos, r);
        roamYaw = roamCfg.spawnYaw ?? 0.48;
        roamPitch = roamCfg.spawnPitch ?? -0.05;
      }

      resolveCollisions2D(roamPos, r);
      applyRoamCameraTransform();

      activePresetId = null;
      if (onPresetChange) onPresetChange(null);
      ctx.emit('view', 'roam');
      if (onViewChange) onViewChange('roam');
    } else {
      // 退出漫游回到环绕视角
      if (document.pointerLockElement === canvas && document.exitPointerLock) {
        try {
          document.exitPointerLock();
        } catch (_) {}
      }
      camera.getWorldDirection(tmpDir);
      // 将环绕中心设在视线前方合理距离并约束在房间内
      const room = ctx.config.room || { width: 2.77, depth: 4.35, height: 2.75 };
      const tx = clamp(camera.position.x + tmpDir.x * 1.6, 0.1, (room.width ?? 2.77) - 0.1);
      const ty = clamp(camera.position.y + tmpDir.y * 1.6, 0.35, 2.1);
      const tz = clamp(camera.position.z + tmpDir.z * 1.6, -0.4, (room.depth ?? 4.35) - 0.1);
      orbit.target.set(tx, ty, tz);
      orbit.enabled = ctx.state.mode === '3d';
      orbit.update();

      ctx.emit('view', 'orbit');
      if (onViewChange) onViewChange('orbit');
    }

    updateRoamBanner();
  }

  // ==================== 8. 墙体自动剖切 & 顶面显隐 ====================
  function updateWallCutawayAndCeiling() {
    const room = ctx.config.room || { width: 2.77, depth: 4.35, height: 2.75 };
    const W = room.width ?? 2.77;
    const D = room.depth ?? 4.35;
    const H = room.height ?? 2.75;
    const bw = room.bayWindow || { x0: 0.67, x1: 2.08, z1: -0.80 };

    const p = camera.position;
    const inRoam = ctx.state.view === 'roam';

    if (inRoam) {
      if (ctx.walls.north) ctx.walls.north.visible = true;
      if (ctx.walls.south) ctx.walls.south.visible = true;
      if (ctx.walls.east) ctx.walls.east.visible = true;
      if (ctx.walls.west) ctx.walls.west.visible = true;
      if (ctx.ceiling) ctx.ceiling.visible = Boolean(ctx.state.showCeiling);
      return;
    }

    // 环绕视角：当相机位于某面墙外侧（该墙面向相机遮挡视线）时自动隐藏该墙
    const margin = 0.06;
    const inBaySpan = p.x >= (bw.x0 ?? 0.67) + 0.03 && p.x <= (bw.x1 ?? 2.08) - 0.03;
    const northCutZ = inBaySpan ? ((bw.z1 ?? -0.80) + margin) : margin;

    if (ctx.walls.north) ctx.walls.north.visible = p.z > northCutZ;
    if (ctx.walls.south) ctx.walls.south.visible = p.z < D - margin;
    if (ctx.walls.west) ctx.walls.west.visible = p.x > margin;
    if (ctx.walls.east) ctx.walls.east.visible = p.x < W - margin;

    // 相机高于层高 2.75 自动隐藏顶面，且始终尊重“顶面开关”
    if (ctx.ceiling) {
      const hideByHeight = p.y > H;
      ctx.ceiling.visible = Boolean(ctx.state.showCeiling) && !hideByHeight;
    }
  }

  // 监听模式切换（2D 模式下暂停 3D 控制器响应）
  ctx.on('mode', (mode) => {
    const is3D = mode === '3d';
    if (!is3D && document.pointerLockElement === canvas && document.exitPointerLock) {
      try {
        document.exitPointerLock();
      } catch (_) {}
    }
    orbit.enabled = is3D && ctx.state.view === 'orbit';
    updateRoamBanner();
  });

  ctx.on('showCeiling', () => {
    updateWallCutawayAndCeiling();
  });

  // ==================== 9. 每帧更新 ====================
  function update(dt) {
    if (ctx.state.mode === '3d') {
      if (flight) {
        flight.elapsed += dt;
        const t = clamp(flight.elapsed / flight.duration, 0, 1);
        const k = easeInOutCubic(t);
        camera.position.lerpVectors(flight.startPos, flight.endPos, k);
        orbit.target.lerpVectors(flight.startTarget, flight.endTarget, k);
        orbit.update();
        if (t >= 1) {
          flight = null;
        }
      } else if (ctx.state.view === 'orbit') {
        orbit.enabled = true;
        // 温和限制环绕中心在房间附近，避免平移迷失
        const room = ctx.config.room || { width: 2.77, depth: 4.35, height: 2.75 };
        orbit.target.x = clamp(orbit.target.x, -0.25, (room.width ?? 2.77) + 0.25);
        orbit.target.y = clamp(orbit.target.y, 0.2, (room.height ?? 2.75) - 0.15);
        orbit.target.z = clamp(orbit.target.z, -0.75, (room.depth ?? 4.35) + 0.25);
        orbit.update();
      } else if (ctx.state.view === 'roam') {
        orbit.enabled = false;

        // 键盘方向键视角微调支持（方便无鼠标时也可左右环顾）
        let moveForward = 0;
        let moveRight = 0;
        if (keys.has('KeyW') || keys.has('ArrowUp')) moveForward += 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) moveForward -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) moveRight += 1;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) moveRight -= 1;

        // 叠加手机虚拟摇杆输入（向上推 joyVec.y < 0 表示前进）
        moveForward += -joyVec.y;
        moveRight += joyVec.x;

        const len = Math.hypot(moveForward, moveRight);
        if (len > 1e-4) {
          const normScale = len > 1 ? 1 / len : 1;
          const fwd = moveForward * normScale;
          const str = moveRight * normScale;

          const sprint = (keys.has('ShiftLeft') || keys.has('ShiftRight'))
            ? (roamCfg.sprintMultiplier ?? 1.75)
            : 1.0;
          const speed = (roamCfg.walkSpeed ?? 1.85) * sprint;

          // 基于当前水平朝向计算世界坐标位移（+x 东，+z 南，yaw=0 朝 -z 北）
          const sinY = Math.sin(roamYaw);
          const cosY = Math.cos(roamYaw);
          const forwardX = -sinY;
          const forwardZ = -cosY;
          const rightX = cosY;
          const rightZ = -sinY;

          const stepDist = speed * dt;
          // 分步推进防高速穿模
          const steps = Math.max(1, Math.ceil(stepDist / 0.08));
          const subDt = dt / steps;
          for (let s = 0; s < steps; s++) {
            roamPos.x += (forwardX * fwd + rightX * str) * speed * subDt;
            roamPos.z += (forwardZ * fwd + rightZ * str) * speed * subDt;
            resolveCollisions2D(roamPos, roamCfg.radius ?? 0.20);
          }
        }

        roamPos.y = roamCfg.eyeHeight ?? 1.55;
        applyRoamCameraTransform();
      }
    }

    updateWallCutawayAndCeiling();
  }

  updateWallCutawayAndCeiling();
  updateRoamBanner();

  return {
    orbit,
    update,
    flyTo,
    setView,
    syncFov,
    getActivePreset: () => activePresetId,
  };
}
