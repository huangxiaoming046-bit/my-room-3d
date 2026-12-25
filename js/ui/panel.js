/**
 * 顶部导航栏、预设机位快捷栏与右侧悬浮/手机底部抽屉控制面板
 */

import { CAMERAS } from '../config/cameras.js';

const MOOD_LABELS = {
  day: '白天',
  dusk: '黄昏',
  night: '夜晚',
};

export function createPanel(ctx, { uiRoot, controls, floorplan, showToast } = {}) {
  const camCfg = ctx.config.cameras || CAMERAS;
  const presets = camCfg.presets || CAMERAS.presets;
  const pal = ctx.config.palette || {};

  // 读取床品与柜体木色可选项（优先使用 palette.js 定义的精确色卡）
  const beddingOptions = pal.overrides?.bedding?.options || [
    { id: 'olive', label: '橄榄绿', color: '#7D8458' },
    { id: 'oat', label: '燕麦色', color: '#D8CBB3' },
    { id: 'navy', label: '深海蓝', color: '#202C49' },
  ];
  const cabinetOptions = pal.overrides?.cabinet?.options || [
    { id: 'golden_teak', label: '金柚木', color: '#985D2F' },
    { id: 'teak', label: '柚木色', color: '#BD733D' },
    { id: 'honey', label: '蜂蜜色', color: '#D99647' },
  ];

  let activeBedding = pal.overrides?.bedding?.default || 'olive';
  let activeCabinet = pal.overrides?.cabinet?.default || 'golden_teak';

  // 手机竖屏默认收起抽屉，避免遮挡 3D 房间主体；桌面默认展开右侧悬浮卡片
  const isSmallScreen = () => Boolean(ctx.isMobile || (window.innerWidth && window.innerWidth <= 768));
  let isCollapsed = isSmallScreen();

  const roomW = ((ctx.config.room?.width ?? 2.77)).toFixed(2);
  const roomD = ((ctx.config.room?.depth ?? 4.35)).toFixed(2);

  // ==================== 1. 顶部栏（2D/3D 切换 + 环绕/漫游切换） ====================
  const topbar = document.createElement('header');
  topbar.className = 'ui-topbar';
  topbar.innerHTML = `
    <div class="ui-brand">
      <span class="ui-brand-title">我的房间</span>
      <span class="ui-brand-sub">日式古典 · ${roomW}×${roomD}m</span>
    </div>
    <div class="ui-top-actions">
      <div class="ui-seg-pill" data-group="mode" role="tablist" aria-label="2D与3D切换">
        <button type="button" class="ui-seg-btn is-active" data-mode="3d">3D 空间</button>
        <button type="button" class="ui-seg-btn" data-mode="2d">2D 平面</button>
      </div>
      <div class="ui-seg-pill" data-group="view" role="tablist" aria-label="视角模式">
        <button type="button" class="ui-seg-btn is-active" data-view="orbit">环绕</button>
        <button type="button" class="ui-seg-btn" data-view="roam">漫游</button>
      </div>
    </div>
  `;

  // ==================== 2. 预设机位快捷栏 ====================
  const camBar = document.createElement('nav');
  camBar.className = 'ui-cam-bar';
  camBar.setAttribute('aria-label', '预设机位');
  camBar.innerHTML = presets
    .map(
      (p, idx) =>
        `<button type="button" class="ui-cam-btn${idx === 0 ? ' is-active' : ''}" data-preset="${p.id}">${p.name}</button>`
    )
    .join('');

  // ==================== 3. 控制面板（桌面右侧卡片 / 手机底部抽屉） ====================
  const panel = document.createElement('aside');
  panel.id = 'ui-control-panel';
  panel.className = `ui-panel${isCollapsed ? ' is-collapsed' : ''}`;
  panel.innerHTML = `
    <div class="ui-panel-handle" aria-hidden="true"></div>
    <div class="ui-panel-header" data-action="toggle-drawer" role="button" tabindex="0" aria-expanded="${!isCollapsed}">
      <div class="ui-panel-title-wrap">
        <span class="ui-panel-dot"></span>
        <span class="ui-panel-title">空间控制</span>
        <span class="ui-panel-summary" data-role="summary">${MOOD_LABELS[ctx.state.mood] || '白天'} · 方案${ctx.state.wallScheme || 'A'}</span>
      </div>
      <button type="button" class="ui-panel-toggle" data-role="toggle-btn">${isCollapsed ? '展开' : '收起'}</button>
    </div>

    <div class="ui-panel-body">
      <!-- 氛围 -->
      <div class="ui-sec">
        <div class="ui-sec-head"><span>光影氛围</span></div>
        <div class="ui-grid-3" data-group="mood">
          <button type="button" class="ui-opt-btn" data-val="day">白天<small>百叶光斑</small></button>
          <button type="button" class="ui-opt-btn" data-val="dusk">黄昏<small>暖金斜阳</small></button>
          <button type="button" class="ui-opt-btn" data-val="night">夜晚<small>藤灯静谧</small></button>
        </div>
      </div>

      <!-- 墙面方案 -->
      <div class="ui-sec">
        <div class="ui-sec-head"><span>墙面方案</span></div>
        <div class="ui-grid-3" data-group="wallScheme">
          <button type="button" class="ui-opt-btn" data-val="A">方案 A<small>米白木线</small></button>
          <button type="button" class="ui-opt-btn" data-val="B">方案 B<small>橄榄吊顶</small></button>
          <button type="button" class="ui-opt-btn" data-val="C">方案 C<small>木护墙板</small></button>
        </div>
      </div>

      <!-- 顶面 & 标注开关 -->
      <div class="ui-sec">
        <div class="ui-sec-head"><span>视图辅助</span></div>
        <div class="ui-switch-row">
          <button type="button" class="ui-switch-item is-on" data-switch="showCeiling" aria-pressed="true">
            <span>顶面显示</span>
            <span class="ui-switch-track"><span class="ui-switch-thumb"></span></span>
          </button>
          <button type="button" class="ui-switch-item" data-switch="showLabels" aria-pressed="false">
            <span>3D 标注</span>
            <span class="ui-switch-track"><span class="ui-switch-thumb"></span></span>
          </button>
        </div>
      </div>

      <!-- 木百叶角度 -->
      <div class="ui-sec">
        <div class="ui-sec-head">
          <span>木百叶角度</span>
          <span class="ui-sec-val" data-val-display="blindTilt">${ctx.state.blindTilt ?? 35}°</span>
        </div>
        <input type="range" class="ui-range" data-slider="blindTilt" min="0" max="82" step="1" value="${ctx.state.blindTilt ?? 35}" aria-label="百叶角度" />
      </div>

      <!-- 灯光亮度 -->
      <div class="ui-sec">
        <div class="ui-sec-head">
          <span>灯光亮度</span>
          <span class="ui-sec-val" data-val-display="lightIntensity">${Math.round((ctx.state.lightIntensity ?? 1.0) * 100)}%</span>
        </div>
        <input type="range" class="ui-range" data-slider="lightIntensity" min="0.30" max="1.80" step="0.05" value="${ctx.state.lightIntensity ?? 1.0}" aria-label="灯光亮度" />
      </div>

      <!-- 床品颜色 -->
      <div class="ui-sec">
        <div class="ui-sec-head"><span>床品颜色</span></div>
        <div class="ui-grid-3" data-group="bedding">
          ${beddingOptions
            .map(
              (o) => `
            <button type="button" class="ui-swatch-btn${o.id === activeBedding ? ' is-active' : ''}" data-val="${o.id}">
              <span class="ui-swatch-dot" style="background:${o.color}"></span>
              <span>${o.label.replace(/色$/, '')}</span>
            </button>`
            )
            .join('')}
        </div>
      </div>

      <!-- 柜体木色 -->
      <div class="ui-sec">
        <div class="ui-sec-head"><span>柜体木色</span></div>
        <div class="ui-grid-3" data-group="cabinet">
          ${cabinetOptions
            .map(
              (o) => `
            <button type="button" class="ui-swatch-btn${o.id === activeCabinet ? ' is-active' : ''}" data-val="${o.id}">
              <span class="ui-swatch-dot" style="background:${o.color}"></span>
              <span>${o.label}</span>
            </button>`
            )
            .join('')}
        </div>
      </div>

      <!-- 画质档位 -->
      <div class="ui-sec">
        <div class="ui-sec-head"><span>渲染画质</span></div>
        <div class="ui-grid-3" data-group="quality">
          <button type="button" class="ui-opt-btn" data-val="high">高画质</button>
          <button type="button" class="ui-opt-btn" data-val="medium">均衡</button>
          <button type="button" class="ui-opt-btn" data-val="low">流畅</button>
        </div>
      </div>

      <!-- 截图下载 -->
      <div class="ui-sec">
        <button type="button" class="ui-action-btn" data-action="screenshot">
          <span>保存当前视角截图（PNG）</span>
        </button>
      </div>

      <!-- 操作提示 -->
      <div class="ui-hints">
        <div><strong>环绕：</strong>拖拽旋转 · 右键/双指平移 · 滚轮缩放（墙体自动剖切）</div>
        <div><strong>漫游：</strong>电脑 WASD + Shift 加速；手机左摇杆 + 右侧环顾</div>
        <div><strong>平面：</strong>点选 2D 平面图任意家具可飞入 3D 对应机位</div>
      </div>
    </div>
  `;

  if (uiRoot) {
    uiRoot.appendChild(topbar);
    uiRoot.appendChild(camBar);
    uiRoot.appendChild(panel);
  }

  const viewPill = topbar.querySelector('[data-group="view"]');
  const headerEl = panel.querySelector('.ui-panel-header');
  const toggleBtnEl = panel.querySelector('[data-role="toggle-btn"]');
  const summaryEl = panel.querySelector('[data-role="summary"]');

  // ==================== 4. UI 同步方法 ====================
  function syncActiveButtons(container, selector, activeVal) {
    const btns = container.querySelectorAll(selector);
    btns.forEach((b) => {
      const val = b.getAttribute('data-val') || b.getAttribute('data-mode') || b.getAttribute('data-view') || b.getAttribute('data-preset');
      b.classList.toggle('is-active', val === activeVal);
    });
  }

  function syncSummary() {
    if (summaryEl) {
      summaryEl.textContent = `${MOOD_LABELS[ctx.state.mood] || '白天'} · 方案${ctx.state.wallScheme || 'A'}`;
    }
  }

  function setPanelCollapsed(collapsed) {
    isCollapsed = Boolean(collapsed);
    panel.classList.toggle('is-collapsed', isCollapsed);
    headerEl.setAttribute('aria-expanded', String(!isCollapsed));
    if (toggleBtnEl) toggleBtnEl.textContent = isCollapsed ? '展开' : '收起';
    if (floorplan) floorplan.setPanelCollapsed(isCollapsed);
    camBar.classList.toggle('is-drawer-open', !isCollapsed && isSmallScreen());
  }

  function syncAllUI() {
    const is3D = ctx.state.mode === '3d';
    syncActiveButtons(topbar.querySelector('[data-group="mode"]'), '.ui-seg-btn', ctx.state.mode);
    syncActiveButtons(viewPill, '.ui-seg-btn', ctx.state.view);
    viewPill.classList.toggle('is-hidden', !is3D);
    camBar.classList.toggle('is-hidden', !is3D);
    camBar.classList.toggle('is-drawer-open', !isCollapsed && isSmallScreen());

    syncActiveButtons(panel.querySelector('[data-group="mood"]'), '.ui-opt-btn', ctx.state.mood);
    syncActiveButtons(panel.querySelector('[data-group="wallScheme"]'), '.ui-opt-btn', ctx.state.wallScheme);
    syncActiveButtons(panel.querySelector('[data-group="quality"]'), '.ui-opt-btn', ctx.quality);
    syncActiveButtons(panel.querySelector('[data-group="bedding"]'), '.ui-swatch-btn', activeBedding);
    syncActiveButtons(panel.querySelector('[data-group="cabinet"]'), '.ui-swatch-btn', activeCabinet);

    const ceilBtn = panel.querySelector('[data-switch="showCeiling"]');
    if (ceilBtn) {
      ceilBtn.classList.toggle('is-on', Boolean(ctx.state.showCeiling));
      ceilBtn.setAttribute('aria-pressed', String(Boolean(ctx.state.showCeiling)));
    }
    const lblBtn = panel.querySelector('[data-switch="showLabels"]');
    if (lblBtn) {
      lblBtn.classList.toggle('is-on', Boolean(ctx.state.showLabels));
      lblBtn.setAttribute('aria-pressed', String(Boolean(ctx.state.showLabels)));
    }

    const blindSlider = panel.querySelector('[data-slider="blindTilt"]');
    const blindVal = Math.round(ctx.state.blindTilt ?? 35);
    if (blindSlider && document.activeElement !== blindSlider) {
      blindSlider.value = String(blindVal);
    }
    const blindDisp = panel.querySelector('[data-val-display="blindTilt"]');
    if (blindDisp) blindDisp.textContent = `${blindVal}°`;

    const lightSlider = panel.querySelector('[data-slider="lightIntensity"]');
    const lightVal = Number(ctx.state.lightIntensity ?? 1.0);
    if (lightSlider && document.activeElement !== lightSlider) {
      lightSlider.value = String(lightVal);
    }
    const lightDisp = panel.querySelector('[data-val-display="lightIntensity"]');
    if (lightDisp) lightDisp.textContent = `${Math.round(lightVal * 100)}%`;

    syncSummary();
    if (floorplan) floorplan.setPanelCollapsed(isCollapsed);
  }

  function setPresetHighlight(presetId) {
    syncActiveButtons(camBar, '.ui-cam-btn', presetId || '__none__');
  }

  function setMode(nextMode) {
    const mode = nextMode === '2d' ? '2d' : '3d';
    if (mode === '2d' && isSmallScreen() && !isCollapsed) {
      setPanelCollapsed(true);
    }
    if (ctx.state.mode === mode) return;
    ctx.emit('mode', mode);
    if (floorplan) floorplan.setVisible(mode === '2d');
    syncAllUI();
  }

  // ==================== 5. 交互绑定 ====================
  // 面板展开/收起（同时支持手机抽屉上下轻扫手势）
  headerEl.addEventListener('click', () => {
    setPanelCollapsed(!isCollapsed);
  });
  headerEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setPanelCollapsed(!isCollapsed);
    }
  });

  let touchStartY = null;
  headerEl.addEventListener('touchstart', (e) => {
    if (e.touches && e.touches.length === 1) {
      touchStartY = e.touches[0].clientY;
    }
  }, { passive: true });
  headerEl.addEventListener('touchend', (e) => {
    if (touchStartY === null || !e.changedTouches || !e.changedTouches.length) return;
    const dy = e.changedTouches[0].clientY - touchStartY;
    touchStartY = null;
    if (Math.abs(dy) > 26) {
      setPanelCollapsed(dy > 0);
    }
  }, { passive: true });

  // 顶部 2D/3D 与 环绕/漫游
  topbar.addEventListener('click', (e) => {
    const modeBtn = e.target.closest('[data-mode]');
    if (modeBtn) {
      setMode(modeBtn.getAttribute('data-mode'));
      return;
    }
    const viewBtn = e.target.closest('[data-view]');
    if (viewBtn && controls) {
      const nextView = viewBtn.getAttribute('data-view');
      if (ctx.state.mode !== '3d') setMode('3d');
      if (nextView === 'roam' && isSmallScreen() && !isCollapsed) {
        setPanelCollapsed(true);
      }
      controls.setView(nextView);
      syncAllUI();
    }
  });

  // 预设机位快捷栏点击
  camBar.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-preset]');
    if (!btn || !controls) return;
    const presetId = btn.getAttribute('data-preset');
    if (ctx.state.mode !== '3d') setMode('3d');
    if (isSmallScreen() && !isCollapsed) setPanelCollapsed(true);
    controls.flyTo(presetId);
  });

  // 面板内按钮点击委托
  panel.addEventListener('click', (e) => {
    const optBtn = e.target.closest('[data-group] [data-val]');
    if (optBtn) {
      const groupEl = optBtn.closest('[data-group]');
      const group = groupEl.getAttribute('data-group');
      const val = optBtn.getAttribute('data-val');

      if (group === 'mood') {
        ctx.emit('mood', val);
      } else if (group === 'wallScheme') {
        ctx.emit('wallScheme', val);
      } else if (group === 'quality') {
        ctx.emit('quality', val);
        if (showToast) showToast(`画质已切换为：${optBtn.textContent.trim()}`);
      } else if (group === 'bedding') {
        activeBedding = val;
        ctx.emit('materialOverride', { group: 'bedding', optionId: val });
      } else if (group === 'cabinet') {
        activeCabinet = val;
        ctx.emit('materialOverride', { group: 'cabinet', optionId: val });
      }
      syncAllUI();
      return;
    }

    const swBtn = e.target.closest('[data-switch]');
    if (swBtn) {
      const key = swBtn.getAttribute('data-switch');
      const next = !ctx.state[key];
      ctx.emit(key, next);
      syncAllUI();
      return;
    }

    const shotBtn = e.target.closest('[data-action="screenshot"]');
    if (shotBtn) {
      downloadScreenshot();
    }
  });

  // 面板滑杆（百叶角度 & 灯光亮度）
  panel.addEventListener('input', (e) => {
    const slider = e.target.closest('[data-slider]');
    if (!slider) return;
    const key = slider.getAttribute('data-slider');
    const num = Number(slider.value);
    if (!Number.isFinite(num)) return;

    if (key === 'blindTilt') {
      const disp = panel.querySelector('[data-val-display="blindTilt"]');
      if (disp) disp.textContent = `${Math.round(num)}°`;
      ctx.emit('blindTilt', num);
    } else if (key === 'lightIntensity') {
      const disp = panel.querySelector('[data-val-display="lightIntensity"]');
      if (disp) disp.textContent = `${Math.round(num * 100)}%`;
      ctx.emit('lightIntensity', num);
    }
  });

  // 截图下载功能
  function downloadScreenshot() {
    try {
      // 若当前在 2D 模式，先切回 3D 或直接截取 WebGL 画布最新一帧
      const dataUrl = ctx.canvas.toDataURL('image/png');
      const link = document.createElement('a');
      const stamp = new Date().toISOString().slice(11, 19).replace(/:/g, '');
      link.download = `我的房间_${ctx.state.mood}_方案${ctx.state.wallScheme}_${stamp}.png`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      if (showToast) showToast('截图已保存');
    } catch (err) {
      console.error('[ui.screenshot]', err);
      if (showToast) showToast('截图失败，请重试');
    }
  }

  // 监听外部事件与直接状态变更，确保程序化调用（如 lighting.setMood / lib.setWallScheme）始终与面板同步
  ctx.on('mood', (m) => {
    if (m && typeof m === 'object' && typeof m.name === 'string') {
      ctx.state.mood = m.name;
    }
    syncAllUI();
  });
  ctx.on('wallScheme', syncAllUI);
  ctx.on('blindTilt', syncAllUI);
  ctx.on('lightIntensity', syncAllUI);
  ctx.on('quality', syncAllUI);
  ctx.on('showCeiling', syncAllUI);
  ctx.on('showLabels', syncAllUI);
  ctx.on('materialOverride', (payload) => {
    if (payload && payload.group === 'bedding' && payload.optionId) {
      activeBedding = payload.optionId;
    } else if (payload && payload.group === 'cabinet' && payload.optionId) {
      activeCabinet = payload.optionId;
    }
    syncAllUI();
  });
  ctx.on('view', (v) => {
    if (v === 'roam' && isSmallScreen() && !isCollapsed) {
      setPanelCollapsed(true);
    }
    syncAllUI();
  });
  ctx.on('mode', (m) => {
    if (m === '2d' && isSmallScreen() && !isCollapsed) {
      setPanelCollapsed(true);
    }
    syncAllUI();
  });

  // 轻量帧级快照比对：捕获未走 ctx.emit 的直接属性修改
  const watched = {
    mood: ctx.state.mood,
    wallScheme: ctx.state.wallScheme,
    blindTilt: ctx.state.blindTilt,
    lightIntensity: ctx.state.lightIntensity,
    quality: ctx.quality,
    showCeiling: ctx.state.showCeiling,
    showLabels: ctx.state.showLabels,
    mode: ctx.state.mode,
    view: ctx.state.view,
  };

  function checkExternalStateSync() {
    const schemeChanged = watched.wallScheme !== ctx.state.wallScheme;
    if (
      watched.mood !== ctx.state.mood ||
      schemeChanged ||
      watched.blindTilt !== ctx.state.blindTilt ||
      watched.lightIntensity !== ctx.state.lightIntensity ||
      watched.quality !== ctx.quality ||
      watched.showCeiling !== ctx.state.showCeiling ||
      watched.showLabels !== ctx.state.showLabels ||
      watched.mode !== ctx.state.mode ||
      watched.view !== ctx.state.view
    ) {
      watched.mood = ctx.state.mood;
      watched.wallScheme = ctx.state.wallScheme;
      watched.blindTilt = ctx.state.blindTilt;
      watched.lightIntensity = ctx.state.lightIntensity;
      watched.quality = ctx.quality;
      watched.showCeiling = ctx.state.showCeiling;
      watched.showLabels = ctx.state.showLabels;
      watched.mode = ctx.state.mode;
      watched.view = ctx.state.view;
      syncAllUI();
      if (schemeChanged && floorplan) {
        floorplan.render();
      }
    }
  }

  window.addEventListener('resize', () => {
    camBar.classList.toggle('is-drawer-open', !isCollapsed && isSmallScreen());
  });

  syncAllUI();

  return {
    topbar,
    camBar,
    panel,
    setMode,
    setPanelCollapsed,
    setPresetHighlight,
    syncAllUI,
    checkExternalStateSync,
  };
}
