/**
 * 顶部导航栏、预设机位快捷栏与右侧悬浮/手机底部抽屉控制面板 (V2)
 * 严格遵循 设计方案-v2.md §5.4 分组与交互规范：
 * 1. 光影氛围  2. 墙面方案  3. 窗与门（百叶位置、百叶升降 0-100+刻度 0.8s 动画、百叶角度、房门 0-85°）
 * 4. 灯光（亮度 + 吊灯/床头灯/书桌灯/斗柜灯 4 胶囊，随氛围自动重置同步）
 * 5. 视图辅助  6. 床品颜色  7. 柜体木色  8. 渲染画质  9. 截图  10. 默认折叠的操作说明
 */

import { CAMERAS } from '../config/cameras.js';

const MOOD_LABELS = {
  day: '白天',
  dusk: '黄昏',
  night: '夜晚',
};

const LAMP_KEYS = ['pendant', 'nightLamp', 'deskLamp', 'chestLamp', 'shelfLight'];

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function getDefaultLampsForMood(mood) {
  if (mood === 'night') {
    return { pendant: true, nightLamp: true, deskLamp: true, chestLamp: true, shelfLight: true };
  }
  if (mood === 'dusk') {
    return { pendant: true, nightLamp: false, deskLamp: false, chestLamp: true, shelfLight: true };
  }
  return { pendant: false, nightLamp: false, deskLamp: false, chestLamp: false, shelfLight: false };
}

function formatBlindDrop(drop01) {
  const pct = Math.round(clamp(Number(drop01 ?? 1), 0, 1) * 100);
  if (pct <= 0) return '收起';
  if (pct >= 100) return '全降';
  if (Math.abs(pct - 50) <= 3) return '半降';
  return `${pct}%`;
}

function formatDoorAngle(deg) {
  const d = Math.round(clamp(Number(deg ?? 35), 0, 85));
  if (d <= 0) return '关闭';
  if (d >= 85) return '全开';
  return `${d}°`;
}

export function createPanel(ctx, { uiRoot, controls, floorplan, showToast } = {}) {
  const camCfg = ctx.config.cameras || CAMERAS;
  const presets = camCfg.presets || CAMERAS.presets;
  const pal = ctx.config.palette || {};

  // 确保 V2 state 字段安全就绪
  if (!ctx.state.blindMount) ctx.state.blindMount = 'flush';
  if (ctx.state.blindDrop === undefined) ctx.state.blindDrop = 1;
  if (ctx.state.doorAngle === undefined) ctx.state.doorAngle = 35;
  if (!ctx.state.gamingMode) ctx.state.gamingMode = 'window';
  if (!ctx.state.lamps || typeof ctx.state.lamps !== 'object') {
    ctx.state.lamps = getDefaultLampsForMood(ctx.state.mood || 'day');
  }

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

  const isSmallScreen = () => Boolean(ctx.isMobile || (window.innerWidth && window.innerWidth <= 768));
  let isCollapsed = isSmallScreen();
  let isHintsOpen = false;

  // 百叶升降刻度点击 0.8s 平滑过渡状态
  let dropAnim = null;

  const roomW = ((ctx.config.room?.width ?? 2.77)).toFixed(2);
  const roomD = ((ctx.config.room?.depth ?? 4.35)).toFixed(2);

  function buildSummaryText() {
    const moodTxt = MOOD_LABELS[ctx.state.mood] || '白天';
    const schemeTxt = `方案${ctx.state.wallScheme || 'A'}`;
    const mountTxt = ctx.state.blindMount === 'inset' ? '百叶内嵌' : '百叶齐平';
    const gamingTxt = ctx.state.gamingMode === 'bed' ? ' · 贴床追剧' : (ctx.state.gamingMode === 'sofa' ? ' · 沙发开玩' : '');
    return `${moodTxt} · ${schemeTxt} · ${mountTxt}${gamingTxt}`;
  }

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

  // ==================== 3. 控制面板 V2（桌面右侧卡片 / 手机底部抽屉） ====================
  const initDropPct = Math.round(clamp(ctx.state.blindDrop ?? 1, 0, 1) * 100);
  const initDoorDeg = Math.round(clamp(ctx.state.doorAngle ?? 35, 0, 85));

  const panel = document.createElement('aside');
  panel.id = 'ui-control-panel';
  panel.className = `ui-panel${isCollapsed ? ' is-collapsed' : ''}`;
  panel.innerHTML = `
    <div class="ui-panel-handle" aria-hidden="true"></div>
    <div class="ui-panel-header" data-action="toggle-drawer" role="button" tabindex="0" aria-expanded="${!isCollapsed}">
      <div class="ui-panel-title-wrap">
        <span class="ui-panel-dot"></span>
        <span class="ui-panel-title">空间控制</span>
        <span class="ui-panel-summary" data-role="summary">${buildSummaryText()}</span>
      </div>
      <button type="button" class="ui-panel-toggle" data-role="toggle-btn">${isCollapsed ? '展开' : '收起'}</button>
    </div>

    <div class="ui-panel-body">
      <!-- 1. 光影氛围 -->
      <div class="ui-sec">
        <div class="ui-sec-group-title"><span>光影氛围</span></div>
        <div class="ui-grid-3" data-group="mood">
          <button type="button" class="ui-opt-btn" data-val="day">白天<small>百叶光斑</small></button>
          <button type="button" class="ui-opt-btn" data-val="dusk">黄昏<small>暖金斜阳</small></button>
          <button type="button" class="ui-opt-btn" data-val="night">夜晚<small>四灯暖晕</small></button>
        </div>
      </div>

      <!-- 2. 墙面方案 -->
      <div class="ui-sec">
        <div class="ui-sec-group-title"><span>墙面方案</span></div>
        <div class="ui-grid-3" data-group="wallScheme">
          <button type="button" class="ui-opt-btn" data-val="A">方案 A<small>米白木线</small></button>
          <button type="button" class="ui-opt-btn" data-val="B">方案 B<small>橄榄吊顶</small></button>
          <button type="button" class="ui-opt-btn" data-val="C">方案 C<small>木护墙板</small></button>
        </div>
      </div>

      <!-- 3. 窗与门 -->
      <div class="ui-sec">
        <div class="ui-sec-group-title"><span>窗与门</span></div>

        <!-- 百叶位置 -->
        <div class="ui-sub-row">
          <div class="ui-sec-head"><span>百叶位置</span></div>
          <div class="ui-grid-2" data-group="blindMount">
            <button type="button" class="ui-opt-btn" data-val="flush">墙面齐平</button>
            <button type="button" class="ui-opt-btn" data-val="inset">飘窗内嵌</button>
          </div>
        </div>

        <!-- 百叶升降 -->
        <div class="ui-sub-row">
          <div class="ui-sec-head">
            <span>百叶升降</span>
            <span class="ui-sec-val" data-val-display="blindDrop">${formatBlindDrop(ctx.state.blindDrop)}</span>
          </div>
          <input type="range" class="ui-range" data-slider="blindDrop" min="0" max="100" step="1" value="${initDropPct}" aria-label="百叶升降" />
          <div class="ui-ticks" data-role="drop-ticks">
            <button type="button" class="ui-tick-btn" data-drop-tick="0">收起</button>
            <button type="button" class="ui-tick-btn" data-drop-tick="50">半降</button>
            <button type="button" class="ui-tick-btn" data-drop-tick="100">全降</button>
          </div>
        </div>

        <!-- 百叶角度 -->
        <div class="ui-sub-row">
          <div class="ui-sec-head">
            <span>百叶角度</span>
            <span class="ui-sec-val" data-val-display="blindTilt">${Math.round(ctx.state.blindTilt ?? 35)}°</span>
          </div>
          <input type="range" class="ui-range" data-slider="blindTilt" min="0" max="82" step="1" value="${Math.round(ctx.state.blindTilt ?? 35)}" aria-label="百叶角度" />
        </div>

        <!-- 房门开合 (硬上限 85° 防撞衣柜) -->
        <div class="ui-sub-row">
          <div class="ui-sec-head">
            <span>房门开合</span>
            <span class="ui-sec-val" data-val-display="doorAngle">${formatDoorAngle(ctx.state.doorAngle)}</span>
          </div>
          <input type="range" class="ui-range" data-slider="doorAngle" min="0" max="85" step="1" value="${initDoorDeg}" aria-label="房门开合" />
        </div>

        <!-- 移动边几（包豪斯 C 型移动边几三态） -->
        <div class="ui-sub-row">
          <div class="ui-sec-head"><span>移动边几</span></div>
          <div class="ui-grid-3" data-group="gamingMode">
            <button type="button" class="ui-opt-btn" data-val="window">靠窗边几</button>
            <button type="button" class="ui-opt-btn" data-val="bed">贴床追剧</button>
            <button type="button" class="ui-opt-btn" data-val="sofa">沙发开玩</button>
          </div>
        </div>
      </div>

      <!-- 4. 灯光 -->
      <div class="ui-sec">
        <div class="ui-sec-group-title"><span>灯光</span></div>

        <div class="ui-sub-row">
          <div class="ui-sec-head">
            <span>灯光亮度</span>
            <span class="ui-sec-val" data-val-display="lightIntensity">${Math.round((ctx.state.lightIntensity ?? 1.0) * 100)}%</span>
          </div>
          <input type="range" class="ui-range" data-slider="lightIntensity" min="0.30" max="1.80" step="0.05" value="${ctx.state.lightIntensity ?? 1.0}" aria-label="灯光亮度" />
        </div>

        <div class="ui-sub-row">
          <div class="ui-sec-head"><span>灯具开关</span></div>
          <div class="ui-lamp-pills" data-role="lamp-pills">
            <button type="button" class="ui-lamp-pill" data-lamp="pendant">吊灯</button>
            <button type="button" class="ui-lamp-pill" data-lamp="nightLamp">床头灯</button>
            <button type="button" class="ui-lamp-pill" data-lamp="deskLamp">书桌灯</button>
            <button type="button" class="ui-lamp-pill" data-lamp="chestLamp">斗柜灯</button>
            <button type="button" class="ui-lamp-pill" data-lamp="shelfLight">展架灯</button>
          </div>
        </div>
      </div>

      <!-- 5. 视图辅助 -->
      <div class="ui-sec">
        <div class="ui-sec-group-title"><span>视图辅助</span></div>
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

      <!-- 6. 床品颜色 -->
      <div class="ui-sec">
        <div class="ui-sec-group-title"><span>床品颜色</span></div>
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

      <!-- 7. 柜体木色 -->
      <div class="ui-sec">
        <div class="ui-sec-group-title"><span>柜体木色</span></div>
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

      <!-- 8. 渲染画质 -->
      <div class="ui-sec">
        <div class="ui-sec-group-title"><span>渲染画质</span></div>
        <div class="ui-grid-3" data-group="quality">
          <button type="button" class="ui-opt-btn" data-val="high">高画质</button>
          <button type="button" class="ui-opt-btn" data-val="medium">均衡</button>
          <button type="button" class="ui-opt-btn" data-val="low">流畅</button>
        </div>
      </div>

      <!-- 9. 截图下载 -->
      <div class="ui-sec">
        <button type="button" class="ui-action-btn" data-action="screenshot">
          <span>保存当前视角截图（PNG）</span>
        </button>
      </div>

      <!-- 10. 操作说明（默认折叠，防臃肿） -->
      <div class="ui-sec">
        <div class="ui-hints-fold" data-role="hints-fold">
          <button type="button" class="ui-hints-trigger" data-action="toggle-hints" aria-expanded="false">
            <span>操作说明</span>
            <span class="ui-hints-chevron" aria-hidden="true">⌄</span>
          </button>
          <div class="ui-hints">
            <div><strong>环绕：</strong>拖拽旋转 · 右键/双指平移 · 滚轮缩放（墙体自动剖切）</div>
            <div><strong>漫游：</strong>电脑 WASD + Shift 加速；手机左摇杆 + 右侧环顾</div>
            <div><strong>平面：</strong>点选 2D 平面图任意家具可飞入 3D 对应机位</div>
          </div>
        </div>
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
  const hintsFoldEl = panel.querySelector('[data-role="hints-fold"]');
  const hintsBtnEl = panel.querySelector('[data-action="toggle-hints"]');

  // ==================== 4. UI 同步方法 ====================
  function syncActiveButtons(container, selector, activeVal) {
    if (!container) return;
    const btns = container.querySelectorAll(selector);
    btns.forEach((b) => {
      const val =
        b.getAttribute('data-val') ||
        b.getAttribute('data-mode') ||
        b.getAttribute('data-view') ||
        b.getAttribute('data-preset');
      b.classList.toggle('is-active', val === activeVal);
    });
  }

  function syncSummary() {
    if (summaryEl) {
      summaryEl.textContent = buildSummaryText();
    }
  }

  function syncDropControls() {
    const drop01 = clamp(Number(ctx.state.blindDrop ?? 1), 0, 1);
    const pct = Math.round(drop01 * 100);
    const slider = panel.querySelector('[data-slider="blindDrop"]');
    if (slider && document.activeElement !== slider) {
      slider.value = String(pct);
    }
    const disp = panel.querySelector('[data-val-display="blindDrop"]');
    if (disp) disp.textContent = formatBlindDrop(drop01);

    const tickBtns = panel.querySelectorAll('[data-drop-tick]');
    tickBtns.forEach((btn) => {
      const t = Number(btn.getAttribute('data-drop-tick'));
      const matched =
        (t === 0 && pct <= 0) ||
        (t === 50 && Math.abs(pct - 50) <= 3) ||
        (t === 100 && pct >= 100);
      btn.classList.toggle('is-active', matched);
    });
  }

  function syncDoorControls() {
    const deg = Math.round(clamp(Number(ctx.state.doorAngle ?? 35), 0, 85));
    const slider = panel.querySelector('[data-slider="doorAngle"]');
    if (slider && document.activeElement !== slider) {
      slider.value = String(deg);
    }
    const disp = panel.querySelector('[data-val-display="doorAngle"]');
    if (disp) disp.textContent = formatDoorAngle(deg);
  }

  function syncLampPills() {
    const lamps = ctx.state.lamps || {};
    const pills = panel.querySelectorAll('[data-lamp]');
    pills.forEach((btn) => {
      const key = btn.getAttribute('data-lamp');
      const isOn = Boolean(lamps[key]);
      btn.classList.toggle('is-on', isOn);
      btn.setAttribute('aria-pressed', String(isOn));
    });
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
    syncActiveButtons(panel.querySelector('[data-group="blindMount"]'), '.ui-opt-btn', ctx.state.blindMount || 'flush');
    syncActiveButtons(panel.querySelector('[data-group="gamingMode"]'), '.ui-opt-btn', ctx.state.gamingMode || 'window');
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

    syncDropControls();
    syncDoorControls();
    syncLampPills();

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

  function applyMoodLampsReset(moodName) {
    const def = getDefaultLampsForMood(moodName);
    if (!ctx.state.lamps || typeof ctx.state.lamps !== 'object') {
      ctx.state.lamps = { ...def };
    } else {
      for (const k of LAMP_KEYS) {
        ctx.state.lamps[k] = def[k];
      }
    }
  }

  // ==================== 5. 交互绑定 ====================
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
  headerEl.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches && e.touches.length === 1) {
        touchStartY = e.touches[0].clientY;
      }
    },
    { passive: true }
  );
  headerEl.addEventListener(
    'touchend',
    (e) => {
      if (touchStartY === null || !e.changedTouches || !e.changedTouches.length) return;
      const dy = e.changedTouches[0].clientY - touchStartY;
      touchStartY = null;
      if (Math.abs(dy) > 26) {
        setPanelCollapsed(dy > 0);
      }
    },
    { passive: true }
  );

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

  camBar.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-preset]');
    if (!btn || !controls) return;
    const presetId = btn.getAttribute('data-preset');
    if (ctx.state.mode !== '3d') setMode('3d');
    if (isSmallScreen() && !isCollapsed) setPanelCollapsed(true);
    controls.flyTo(presetId);
  });

  panel.addEventListener('click', (e) => {
    // 1) 分组选项按钮（mood / wallScheme / blindMount / bedding / cabinet / quality）
    const optBtn = e.target.closest('[data-group] [data-val]');
    if (optBtn) {
      const groupEl = optBtn.closest('[data-group]');
      const group = groupEl.getAttribute('data-group');
      const val = optBtn.getAttribute('data-val');

      if (group === 'mood') {
        applyMoodLampsReset(val);
        ctx.emit('mood', val);
      } else if (group === 'wallScheme') {
        ctx.emit('wallScheme', val);
      } else if (group === 'blindMount') {
        ctx.emit('blindMount', val);
      } else if (group === 'gamingMode') {
        const nextM = (val === 'bed' || val === 'sofa') ? val : 'window';
        ctx.state.gamingMode = nextM;
        ctx.emit('gamingMode', nextM);
        if (showToast) {
          const msg = nextM === 'bed' ? '包豪斯移动边几已滑至床边，躺床追剧！' : (nextM === 'sofa' ? '移动边几与懒人沙发就位，开玩！' : '移动边几已优雅停回靠窗海报下');
          showToast(msg);
        }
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

    // 2) 百叶升降刻度点击（0.8s 平滑动画）
    const tickBtn = e.target.closest('[data-drop-tick]');
    if (tickBtn) {
      const targetPct = clamp(Number(tickBtn.getAttribute('data-drop-tick')), 0, 100);
      const targetDrop = targetPct / 100;
      const startDrop = clamp(Number(ctx.state.blindDrop ?? 1), 0, 1);
      if (Math.abs(targetDrop - startDrop) < 0.005) {
        dropAnim = null;
        ctx.emit('blindDrop', targetDrop);
        syncDropControls();
      } else {
        dropAnim = {
          elapsed: 0,
          duration: 0.8,
          from: startDrop,
          to: targetDrop,
        };
      }
      return;
    }

    // 3) 5 颗灯具胶囊开关
    const lampBtn = e.target.closest('[data-lamp]');
    if (lampBtn) {
      const id = lampBtn.getAttribute('data-lamp');
      if (id) {
        const nextOn = !Boolean(ctx.state.lamps?.[id]);
        if (!ctx.state.lamps) ctx.state.lamps = {};
        ctx.state.lamps[id] = nextOn;
        ctx.emit('lampToggle', { id, on: nextOn });
        syncLampPills();
      }
      return;
    }

    // 4) 顶面 / 3D 标注开关
    const swBtn = e.target.closest('[data-switch]');
    if (swBtn) {
      const key = swBtn.getAttribute('data-switch');
      const next = !ctx.state[key];
      ctx.emit(key, next);
      syncAllUI();
      return;
    }

    // 5) 截图按钮
    const shotBtn = e.target.closest('[data-action="screenshot"]');
    if (shotBtn) {
      downloadScreenshot();
      return;
    }

    // 6) 操作说明折叠条
    const hintsBtn = e.target.closest('[data-action="toggle-hints"]');
    if (hintsBtn && hintsFoldEl) {
      isHintsOpen = !isHintsOpen;
      hintsFoldEl.classList.toggle('is-open', isHintsOpen);
      if (hintsBtnEl) hintsBtnEl.setAttribute('aria-expanded', String(isHintsOpen));
    }
  });

  // 滑杆实时拖动（blindDrop / blindTilt / doorAngle / lightIntensity）
  panel.addEventListener('input', (e) => {
    const slider = e.target.closest('[data-slider]');
    if (!slider) return;
    const key = slider.getAttribute('data-slider');
    const num = Number(slider.value);
    if (!Number.isFinite(num)) return;

    if (key === 'blindDrop') {
      dropAnim = null; // 用户手动接管滑杆时立即停止刻度动画
      const drop01 = clamp(num / 100, 0, 1);
      ctx.emit('blindDrop', drop01);
      syncDropControls();
    } else if (key === 'blindTilt') {
      const disp = panel.querySelector('[data-val-display="blindTilt"]');
      if (disp) disp.textContent = `${Math.round(num)}°`;
      ctx.emit('blindTilt', num);
    } else if (key === 'doorAngle') {
      const deg = clamp(Math.round(num), 0, 85);
      ctx.emit('doorAngle', deg);
      syncDoorControls();
    } else if (key === 'lightIntensity') {
      const disp = panel.querySelector('[data-val-display="lightIntensity"]');
      if (disp) disp.textContent = `${Math.round(num * 100)}%`;
      ctx.emit('lightIntensity', num);
    }
  });

  function downloadScreenshot() {
    try {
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

  // ==================== 6. 事件监听 & 外部状态同步 ====================
  ctx.on('mood', (m) => {
    const moodName = typeof m === 'string' ? m : (m && typeof m.name === 'string' ? m.name : ctx.state.mood);
    if (moodName) {
      ctx.state.mood = moodName;
      applyMoodLampsReset(moodName);
    }
    syncAllUI();
  });
  ctx.on('wallScheme', syncAllUI);
  ctx.on('blindMount', syncAllUI);
  ctx.on('blindDrop', syncDropControls);
  ctx.on('blindTilt', syncAllUI);
  ctx.on('doorAngle', syncDoorControls);
  ctx.on('gamingMode', (val) => {
    const norm = val === 'hidden' ? 'window' : (val === 'gaming' ? 'sofa' : val);
    if (norm === 'window' || norm === 'bed' || norm === 'sofa') {
      ctx.state.gamingMode = norm;
    }
    syncAllUI();
  });
  ctx.on('lampToggle', syncLampPills);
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

  function snapshotLampsSig() {
    const l = ctx.state.lamps || {};
    return `${l.pendant ? 1 : 0}${l.nightLamp ? 1 : 0}${l.deskLamp ? 1 : 0}${l.chestLamp ? 1 : 0}${l.shelfLight ? 1 : 0}`;
  }

  const watched = {
    mood: ctx.state.mood,
    wallScheme: ctx.state.wallScheme,
    blindMount: ctx.state.blindMount,
    blindDrop: ctx.state.blindDrop,
    blindTilt: ctx.state.blindTilt,
    doorAngle: ctx.state.doorAngle,
    gamingMode: ctx.state.gamingMode,
    lampsSig: snapshotLampsSig(),
    lightIntensity: ctx.state.lightIntensity,
    quality: ctx.quality,
    showCeiling: ctx.state.showCeiling,
    showLabels: ctx.state.showLabels,
    mode: ctx.state.mode,
    view: ctx.state.view,
  };

  function checkExternalStateSync() {
    const curLampsSig = snapshotLampsSig();
    const moodChanged = watched.mood !== ctx.state.mood;
    const floorplanChanged =
      watched.wallScheme !== ctx.state.wallScheme ||
      watched.blindMount !== ctx.state.blindMount ||
      watched.doorAngle !== ctx.state.doorAngle;

    if (
      moodChanged ||
      floorplanChanged ||
      watched.blindDrop !== ctx.state.blindDrop ||
      watched.blindTilt !== ctx.state.blindTilt ||
      watched.gamingMode !== ctx.state.gamingMode ||
      watched.lampsSig !== curLampsSig ||
      watched.lightIntensity !== ctx.state.lightIntensity ||
      watched.quality !== ctx.quality ||
      watched.showCeiling !== ctx.state.showCeiling ||
      watched.showLabels !== ctx.state.showLabels ||
      watched.mode !== ctx.state.mode ||
      watched.view !== ctx.state.view
    ) {
      // 若外部直接调用 lighting.setMood 修改了 ctx.state.mood 而未重置 lamps，兜底同步氛围默认灯态
      if (moodChanged && watched.lampsSig === curLampsSig) {
        applyMoodLampsReset(ctx.state.mood);
      }
      watched.mood = ctx.state.mood;
      watched.wallScheme = ctx.state.wallScheme;
      watched.blindMount = ctx.state.blindMount;
      watched.blindDrop = ctx.state.blindDrop;
      watched.blindTilt = ctx.state.blindTilt;
      watched.doorAngle = ctx.state.doorAngle;
      watched.gamingMode = ctx.state.gamingMode;
      watched.lampsSig = snapshotLampsSig();
      watched.lightIntensity = ctx.state.lightIntensity;
      watched.quality = ctx.quality;
      watched.showCeiling = ctx.state.showCeiling;
      watched.showLabels = ctx.state.showLabels;
      watched.mode = ctx.state.mode;
      watched.view = ctx.state.view;
      syncAllUI();
      if (floorplanChanged && floorplan) {
        floorplan.render();
      }
    }
  }

  function update(dt) {
    if (dropAnim) {
      dropAnim.elapsed += Math.min(Math.max(dt || 0.016, 0), 0.1);
      const t = clamp(dropAnim.elapsed / dropAnim.duration, 0, 1);
      const val = dropAnim.from + (dropAnim.to - dropAnim.from) * easeInOutCubic(t);
      ctx.emit('blindDrop', val);
      syncDropControls();
      if (t >= 1) {
        dropAnim = null;
      }
    }
    checkExternalStateSync();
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
    update,
  };
}
