/**
 * 3D 空间悬浮标注（将 ctx.labels 中的三维坐标实时投影到屏幕 DOM 标签）
 * - 支持点击标注直接平滑飞往对应家具机位
 * - 若有核心家具未注册标签，自动按 ctx.config 补齐兜底，不重复
 */

const ID_TO_CAMERA = {
  bed: 'bed',
  tvUnit: 'bedTv',
  tv: 'bedTv',
  tv43: 'bedTv',
  bookshelf: 'bookshelf',
  desk: 'desk',
  chair: 'desk',
  oshiire: 'oshiire',
  wardrobe: 'oshiire',
  nightstand: 'nightstand',
  bay_window: 'bayWindow',
  bayWindow: 'bayWindow',
  blinds: 'bayWindow',
  door: 'door',
  pendant: 'pendant',
  rug: 'rug',
  plant_large: 'plant_large',
};

export function createLabels(ctx, { uiRoot, onSelectLabel } = {}) {
  const { THREE, camera } = ctx;

  const container = document.createElement('div');
  container.id = 'ui-labels';
  container.className = 'ui-labels is-hidden';
  if (uiRoot) uiRoot.appendChild(container);

  const domMap = new Map();
  let seededDefaults = false;

  // 若部分核心家具未由其他模块注册 addLabel，则根据 config 轻度补齐（已有则不重复）
  function ensureCoreLabels() {
    if (seededDefaults) return;
    seededDefaults = true;

    const cw = ctx.config.casework || {};
    const sf = ctx.config.soft || {};
    const candidates = [
      sf.bed && {
        id: 'bed',
        text: '床 1.5×2.0',
        pos: [(sf.bed.minX + sf.bed.maxX) * 0.5, 0.72, (sf.bed.minZ + sf.bed.maxZ) * 0.5],
      },
      cw.tvUnit && {
        id: 'tvUnit',
        text: '电视矮柜',
        pos: [0.22, 0.75, (cw.tvUnit.minZ + cw.tvUnit.maxZ) * 0.5],
      },
      cw.bookshelf && {
        id: 'bookshelf',
        text: '通顶书架',
        pos: [0.28, 1.55, (cw.bookshelf.minZ + cw.bookshelf.maxZ) * 0.5],
      },
      cw.desk && {
        id: 'desk',
        text: '实木书桌',
        pos: [(cw.desk.minX + cw.desk.maxX) * 0.5, 0.96, cw.desk.minZ + 0.25],
      },
      cw.oshiire && {
        id: 'oshiire',
        text: '押入れ衣柜',
        pos: [cw.oshiire.minX + 0.12, 1.45, (cw.oshiire.minZ + cw.oshiire.maxZ) * 0.5],
      },
      sf.pendant && {
        id: 'pendant',
        text: '藤编吊灯',
        pos: [sf.pendant.x, sf.pendant.bottomY + 0.15, sf.pendant.z],
      },
    ].filter(Boolean);

    for (const c of candidates) {
      const exists = ctx.labels.some((l) => {
        if (l.id === c.id) return true;
        if (l.text && c.text && (l.text.includes(c.text.slice(0, 2)) || c.text.includes(l.text.slice(0, 2)))) {
          return true;
        }
        const dx = (l.position?.x ?? 0) - c.pos[0];
        const dz = (l.position?.z ?? 0) - c.pos[2];
        return dx * dx + dz * dz < 0.28 * 0.28;
      });
      if (!exists) {
        ctx.addLabel({ id: c.id, text: c.text, position: c.pos });
      }
    }
  }

  function inferCameraId(label) {
    if (label.camera) return label.camera;
    if (label.id && ID_TO_CAMERA[label.id]) return ID_TO_CAMERA[label.id];
    const t = String(label.text || '');
    if (t.includes('电视')) return 'bedTv';
    if (t.includes('书架')) return 'bookshelf';
    if (t.includes('书桌') || t.includes('椅') || t.includes('洞洞板')) return 'desk';
    if (t.includes('衣柜') || t.includes('押入')) return 'oshiire';
    if (t.includes('飘窗') || t.includes('百叶')) return 'bayWindow';
    if (t.includes('床头')) return 'nightstand';
    if (t.includes('床')) return 'bed';
    if (t.includes('绿植')) return 'plant_large';
    return 'door';
  }

  function getOrCreateTag(label, idx) {
    const key = label.id || `lbl_${idx}_${label.text}`;
    let el = domMap.get(key);
    if (!el) {
      el = document.createElement('button');
      el.type = 'button';
      el.className = 'ui-label-tag';
      el.textContent = label.text || label.id || '';
      const camId = inferCameraId(label);
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        if (onSelectLabel && camId) onSelectLabel(camId, label.text);
      });
      container.appendChild(el);
      domMap.set(key, el);
    } else if (el.textContent !== (label.text || label.id || '')) {
      el.textContent = label.text || label.id || '';
    }
    return el;
  }

  function syncVisibility() {
    const visible = Boolean(ctx.state.showLabels) && ctx.state.mode === '3d';
    container.classList.toggle('is-hidden', !visible);
    if (visible) ensureCoreLabels();
  }

  ctx.on('showLabels', syncVisibility);
  ctx.on('mode', syncVisibility);

  const proj = new THREE.Vector3();

  function update() {
    const visible = Boolean(ctx.state.showLabels) && ctx.state.mode === '3d';
    if (!visible) return;

    ensureCoreLabels();

    const width = container.clientWidth || window.innerWidth || 1;
    const height = container.clientHeight || window.innerHeight || 1;

    const list = ctx.labels || [];
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      const el = getOrCreateTag(item, i);
      const pos = item.position;
      if (!pos) {
        el.style.display = 'none';
        continue;
      }

      proj.set(pos.x || 0, pos.y || 0, pos.z || 0);
      const dist = camera.position.distanceTo(proj);
      proj.project(camera);

      // 超出相机视锥背面或边缘时隐藏
      if (proj.z > 1.0 || proj.z < -1.0 || proj.x < -1.08 || proj.x > 1.08 || proj.y < -1.08 || proj.y > 1.08) {
        el.style.display = 'none';
        continue;
      }

      const sx = (proj.x * 0.5 + 0.5) * width;
      const sy = (-proj.y * 0.5 + 0.5) * height;

      el.style.display = 'inline-flex';
      el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
      // 近大远淡的层次感
      const alpha = dist > 6.5 ? 0.55 : dist < 0.45 ? 0.4 : 0.94;
      el.style.opacity = alpha.toFixed(2);
      el.style.zIndex = String(Math.max(1, Math.round(500 - dist * 40)));
    }
  }

  syncVisibility();

  return {
    el: container,
    update,
  };
}
