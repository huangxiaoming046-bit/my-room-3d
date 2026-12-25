/**
 * 2D 建筑平面图（SVG 动态生成）
 * - 数据完全从 ctx.config.room / casework / soft / palette 动态读取，不写死坐标
 * - 采用 2x 高精度 viewBox 坐标系（1 米 = 200 SVG 单位，所有字号 >= 19 SVG 单位）+ geometricPrecision，
 *   彻底规避移动端浏览器最小字号强制放大导致的字符挤压与重叠
 * - 点击任意家具 → 自动切换到 3D 模式并 1.2 秒平滑飞到对应鉴赏机位
 */

const K = 2;          // 2x SVG 坐标倍率，确保所有 SVG 字号 >= 19，彻底规避移动端最小字号膨胀
const S = 100 * K;    // 1 米 = 200 SVG 单位

function mm(meters) {
  return Math.round((meters || 0) * 1000);
}

function u(meters) {
  return Number(((meters || 0) * S).toFixed(2));
}

function px(val) {
  return Number(((val || 0) * K).toFixed(2));
}

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * 绘制建筑 CAD 风格水平尺寸标注线（带 45° 建筑斜短线起止符）
 */
function drawDimH(x1, x2, y, wallY, labelText, { fontSize = 11.5, color = '#7A6248' } = {}) {
  const sx1 = u(x1);
  const sx2 = u(x2);
  const sy = u(y);
  const swy = u(wallY);
  const fs = px(fontSize);
  const midX = ((sx1 + sx2) * 0.5).toFixed(2);
  const dir = sy < swy ? -1 : 1;
  const extStart = swy + dir * px(4);
  const extEnd = sy + dir * px(5);
  const tick = px(3.6);

  return `
    <g class="fp-dim" stroke="${color}" fill="none">
      <line x1="${sx1}" y1="${extStart}" x2="${sx1}" y2="${extEnd}" stroke-width="${px(0.7)}" stroke-opacity="0.65" />
      <line x1="${sx2}" y1="${extStart}" x2="${sx2}" y2="${extEnd}" stroke-width="${px(0.7)}" stroke-opacity="0.65" />
      <line x1="${sx1}" y1="${sy}" x2="${sx2}" y2="${sy}" stroke-width="${px(0.85)}" />
      <line x1="${(sx1 - tick).toFixed(1)}" y1="${(sy + tick).toFixed(1)}" x2="${(sx1 + tick).toFixed(1)}" y2="${(sy - tick).toFixed(1)}" stroke-width="${px(1.25)}" />
      <line x1="${(sx2 - tick).toFixed(1)}" y1="${(sy + tick).toFixed(1)}" x2="${(sx2 + tick).toFixed(1)}" y2="${(sy - tick).toFixed(1)}" stroke-width="${px(1.25)}" />
      <rect x="${(Number(midX) - labelText.length * fs * 0.38).toFixed(1)}" y="${(sy - fs * 0.68).toFixed(1)}" width="${(labelText.length * fs * 0.76).toFixed(1)}" height="${(fs * 1.26).toFixed(1)}" fill="#EFE9DC" stroke="none" rx="${px(2)}" />
      <text x="${midX}" y="${(sy + fs * 0.35).toFixed(1)}" fill="${color}" stroke="none" font-size="${fs}" font-weight="500" text-anchor="middle" text-rendering="geometricPrecision">${esc(labelText)}</text>
    </g>
  `;
}

/**
 * 绘制建筑 CAD 风格垂直尺寸标注线
 */
function drawDimV(z1, z2, x, wallX, labelText, { fontSize = 11.5, color = '#7A6248' } = {}) {
  const sz1 = u(z1);
  const sz2 = u(z2);
  const sx = u(x);
  const swx = u(wallX);
  const fs = px(fontSize);
  const midZ = ((sz1 + sz2) * 0.5).toFixed(2);
  const dir = sx < swx ? -1 : 1;
  const extStart = swx + dir * px(4);
  const extEnd = sx + dir * px(5);
  const tick = px(3.6);

  return `
    <g class="fp-dim" stroke="${color}" fill="none">
      <line x1="${extStart}" y1="${sz1}" x2="${extEnd}" y2="${sz1}" stroke-width="${px(0.7)}" stroke-opacity="0.65" />
      <line x1="${extStart}" y1="${sz2}" x2="${extEnd}" y2="${sz2}" stroke-width="${px(0.7)}" stroke-opacity="0.65" />
      <line x1="${sx}" y1="${sz1}" x2="${sx}" y2="${sz2}" stroke-width="${px(0.85)}" />
      <line x1="${(sx - tick).toFixed(1)}" y1="${(sz1 + tick).toFixed(1)}" x2="${(sx + tick).toFixed(1)}" y2="${(sz1 - tick).toFixed(1)}" stroke-width="${px(1.25)}" />
      <line x1="${(sx - tick).toFixed(1)}" y1="${(sz2 + tick).toFixed(1)}" x2="${(sx + tick).toFixed(1)}" y2="${(sz2 - tick).toFixed(1)}" stroke-width="${px(1.25)}" />
      <g transform="translate(${sx}, ${midZ}) rotate(-90)">
        <rect x="${(-labelText.length * fs * 0.38).toFixed(1)}" y="${(-fs * 0.68).toFixed(1)}" width="${(labelText.length * fs * 0.76).toFixed(1)}" height="${(fs * 1.26).toFixed(1)}" fill="#EFE9DC" stroke="none" rx="${px(2)}" />
        <text x="0" y="${(fs * 0.35).toFixed(1)}" fill="${color}" stroke="none" font-size="${fs}" font-weight="500" text-anchor="middle" text-rendering="geometricPrecision">${esc(labelText)}</text>
      </g>
    </g>
  `;
}

export function createFloorplan(ctx, { uiRoot, onSelectFurniture } = {}) {
  const wrap = document.createElement('div');
  wrap.id = 'ui-floorplan';
  wrap.className = 'ui-floorplan';
  wrap.innerHTML = `
    <div class="ui-floorplan-stage">
      <svg class="ui-floorplan-svg" text-rendering="geometricPrecision" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="房间 2D 彩色建筑平面图"></svg>
    </div>
    <div class="ui-floorplan-caption">点击平面图中的任意家具，即可切入 3D 对应机位鉴赏</div>
  `;
  if (uiRoot) uiRoot.appendChild(wrap);

  const svgEl = wrap.querySelector('.ui-floorplan-svg');

  // 当前可调材质颜色缓存（与控制面板联动）
  const activeOverrides = {
    bedding: 'olive',
    cabinet: 'golden_teak',
  };

  function resolveColors() {
    const pal = ctx.config.palette || {};
    const p2d = pal.plan2d || {};
    const roomColors = pal.room || pal.colors || {};
    const ov = pal.overrides || {};

    const beddingOpt = ov.bedding?.byId?.[activeOverrides.bedding];
    const cabinetOpt = ov.cabinet?.byId?.[activeOverrides.cabinet];
    const scheme = pal.wallSchemes?.[ctx.state.wallScheme || 'A'];

    const cabinetHex = cabinetOpt?.color || p2d.tvCabinet || roomColors.cabinetGoldenTeak || '#985D2F';
    const beddingHex = beddingOpt?.color || p2d.bedding || roomColors.olive || '#7D8458';
    const beddingStripe = beddingOpt?.stripeSecondary || p2d.mattress || '#ECE5D5';

    return {
      floor: '#DFC9AA',
      floorPlank: 'rgba(106, 66, 34, 0.13)',
      hallFloor: p2d.floorHallway || '#E6DFD1',
      wallFill: p2d.wallFill || roomColors.trimTeakBrown || '#5F3917',
      wallStroke: p2d.wallStroke || '#3B230E',
      wallAccent: scheme?.wallColor || '#E9E2D2',
      windowGlass: p2d.windowFill || '#CFE0E3',
      windowFrame: p2d.windowFrame || '#5F3917',
      blindSlat: scheme?.blindColor || '#C2925E',
      sillWood: roomColors.woodTeak || '#B87742',
      doorLeaf: cabinetHex,
      doorArc: p2d.doorArc || '#8C6D4F',
      bedFrame: p2d.bedFrame || '#5F3917',
      mattress: beddingStripe,
      bedding: beddingHex,
      pillow: beddingOpt?.sheenColor || p2d.pillow || '#A3A77E',
      pillowNavy: p2d.pillowNavy || roomColors.navy || '#202C49',
      pillowHoney: p2d.pillowHoney || roomColors.honey || '#D99647',
      cabinet: cabinetHex,
      tv: p2d.tv || '#26282A',
      desk: p2d.desk || roomColors.trimTeakBrown || '#6D431D',
      pegboard: roomColors.lacquerOffwhite || '#EAE4D7',
      chair: p2d.chair || roomColors.leatherTan || '#96633C',
      wardrobePaper: p2d.wardrobe || roomColors.washi || '#EFE8DA',
      wardrobeFrame: p2d.wardrobeFrame || '#5F3917',
      nightstand: p2d.nightstand || '#6D431D',
      bayCushion: p2d.bayCushion || roomColors.oat || '#D8CBB3',
      rug: p2d.rug || roomColors.rustRed || '#944835',
      rugBorder: p2d.rugBorder || roomColors.navy || '#202C49',
      pendant: p2d.pendant || roomColors.rattan || '#B98E58',
      cork: roomColors.cork || '#A87A4E',
      plant: p2d.plant || roomColors.plantLeaf || '#4E733F',
      pot: roomColors.ceramicWhite || '#F2EDE2',
      text: p2d.labelText || '#3F2712',
      textLight: '#FBF7F0',
      dim: p2d.dimLine || '#755B41',
    };
  }

  function render() {
    const room = ctx.config.room || {
      width: 2.77,
      depth: 4.35,
      height: 2.75,
      wallThickness: 0.24,
      bayWindow: { x0: 0.67, x1: 2.08, width: 1.41, z0: 0, z1: -0.80, depth: 0.80, glassZ: -0.78, panels: 3 },
      door: { x: 2.77, z0: 2.13, z1: 2.95, width: 0.82, hingeZ: 2.95, openAngleDeg: 35 },
    };
    const cw = ctx.config.casework || {};
    const sf = ctx.config.soft || {};
    const c = resolveColors();

    const W = room.width ?? 2.77;
    const D = room.depth ?? 4.35;
    const wt = room.wallThickness ?? 0.24;
    const bw = room.bayWindow || { x0: 0.67, x1: 2.08, width: 1.41, z0: 0, z1: -0.80, depth: 0.80, glassZ: -0.78, panels: 3 };
    const bwX0 = bw.x0 ?? 0.67;
    const bwX1 = bw.x1 ?? 2.08;
    const bwW = bw.width ?? (bwX1 - bwX0);
    const bwZ1 = bw.z1 ?? -0.80;
    const bwD = bw.depth ?? Math.abs(bwZ1);
    const door = room.door || { x: W, z0: 2.13, z1: 2.95, width: 0.82, hingeZ: 2.95, openAngleDeg: 35 };
    const doorZ0 = door.z0 ?? 2.13;
    const doorZ1 = door.z1 ?? 2.95;
    const doorW = door.width ?? (doorZ1 - doorZ0);

    // 读取各家具配置（完全走 config，带安全兜底）
    const bed = sf.bed || {
      minX: 0.69, maxX: 2.75, minZ: 0.02, maxZ: 1.58,
      mattress: { minX: 0.72, maxX: 2.72, minZ: 0.05, maxZ: 1.55, length: 2.0, width: 1.5 },
      duvet: { headX: 2.02, footX: 0.72, northZ: 0.05, southZ: 1.55 },
      pillows: [{ x: 2.43, z: 0.46, w: 0.42, d: 0.60 }, { x: 2.42, z: 1.12, w: 0.42, d: 0.60 }],
      accentPillows: [{ x: 1.28, z: 0.22, w: 0.38, d: 0.38 }, { x: 1.66, z: 0.23, w: 0.35, d: 0.35 }],
    };
    const baySoft = sf.bayWindow || {
      cushion: { minX: 0.98, maxX: 2.03, minZ: -0.58, maxZ: -0.04 },
    };
    const rug = sf.rug || { minX: 0.55, maxX: 1.95, minZ: 1.75, maxZ: 3.55 };
    const pendant = sf.pendant || { x: 1.40, z: 2.20, diameter: 0.42 };
    const cork = sf.corkBoard || { wallX: W, minZ: 0.35, maxZ: 1.25, depth: 0.03 };
    const plantL = sf.plants?.large || { x: 2.01, z: 4.04, potRadius: 0.13 };
    const plantPothos = sf.plants?.bayPothos || { x: 0.81, z: -0.37, potRadius: 0.07 };

    const tvUnit = cw.tvUnit || { minX: 0, maxX: 0.32, minZ: 0.12, maxZ: 1.32, label: '电视柜' };
    const tv = cw.tv || { width: 0.96, depth: 0.04, centerZ: 0.72 };
    const bookshelf = cw.bookshelf || { minX: 0, maxX: 0.36, minZ: 1.45, maxZ: 3.70, bays: 3, label: '通顶书架' };
    const desk = cw.desk || { minX: 0, maxX: 1.85, minZ: 3.73, maxZ: 4.35, label: '书桌' };
    const chair = cw.chair || { x: 0.90, z: 3.45, minX: 0.62, maxX: 1.18, minZ: 3.17, maxZ: 3.73, label: '椅' };
    const oshiire = cw.oshiire || { minX: 2.17, maxX: 2.77, minZ: 3.03, maxZ: 4.35, label: '押入れ衣柜' };
    const nightstand = cw.nightstand || { minX: 2.33, maxX: 2.77, minZ: 1.62, maxZ: 2.02, label: '床头柜' };

    // 2x 视口边界（字号全在 19~29 区间，避免任何浏览器最小字号截断）
    const vbMinX = px(-86);
    const vbMinY = px(-184);
    const vbW = u(W) + px(198);
    const vbH = u(D) + px(288);
    svgEl.setAttribute('viewBox', `${vbMinX} ${vbMinY} ${vbW} ${vbH}`);

    // 地板纵向木纹装饰线（每 0.24m 一条细线）
    const plankLines = [];
    for (let x = 0.24; x < W - 0.05; x += 0.24) {
      plankLines.push(`<line x1="${u(x)}" y1="0" x2="${u(x)}" y2="${u(D)}" stroke="${c.floorPlank}" stroke-width="${px(0.7)}" />`);
    }

    // 飘窗三扇玻璃窗框线
    const winPanels = bw.panels || 3;
    const glassZ = bw.glassZ ?? (bwZ1 + 0.02);
    const winSpan = (bwX1 - bwX0) / winPanels;
    const mullionMarks = [];
    for (let i = 1; i < winPanels; i++) {
      const mx = u(bwX0 + i * winSpan);
      mullionMarks.push(`<rect x="${(mx - px(1.8)).toFixed(1)}" y="${u(bwZ1)}" width="${px(3.6)}" height="${u(0.08)}" fill="${c.windowFrame}" />`);
    }

    // 书架分格线
    const shelfDividers = [];
    const bsBays = bookshelf.bays || 3;
    for (let i = 1; i < bsBays; i++) {
      const dz = bookshelf.minZ + ((bookshelf.maxZ - bookshelf.minZ) * i) / bsBays;
      shelfDividers.push(
        `<line x1="${u(bookshelf.minX + 0.02)}" y1="${u(dz)}" x2="${u(bookshelf.maxX - 0.02)}" y2="${u(dz)}" stroke="#EAE4D7" stroke-width="${px(2.2)}" />`
      );
    }

    // 门开启几何（合页在东墙 z=2.95 侧，向房内 -x 开启）
    const hingeX = W;
    const hingeZ = door.hingeZ ?? doorZ1;
    const openRad = ((door.openAngleDeg ?? 35) * Math.PI) / 180;
    const leafTipX = hingeX - doorW * Math.sin(openRad);
    const leafTipZ = hingeZ - doorW * Math.cos(openRad);
    const fullOpenX = hingeX - doorW;
    const fullOpenZ = hingeZ;

    // 绿植叶片放射花瓣路径
    const plantX = u(plantL.x);
    const plantZ = u(plantL.z);
    const pr = u(plantL.potRadius || 0.13);
    const leafPetals = [0, 38, 76, 118, 162, 205, 250, 302]
      .map((deg) => `<ellipse cx="${plantX}" cy="${(plantZ - pr * 0.62).toFixed(1)}" rx="${(pr * 0.34).toFixed(1)}" ry="${(pr * 0.85).toFixed(1)}" fill="${c.plant}" fill-opacity="0.88" stroke="#2D4722" stroke-width="${px(0.6)}" transform="rotate(${deg} ${plantX} ${plantZ})" />`)
      .join('');

    const mattressWmm = mm(bed.mattress?.width ?? 1.50);
    const mattressLmm = mm(bed.mattress?.length ?? 2.00);
    const mattressLabel = `床 ${(mattressWmm / 1000).toFixed(1)}×${(mattressLmm / 1000).toFixed(1)}`;

    const wallOuterW = wt;
    const bayWallT = 0.14;

    svgEl.innerHTML = `
      <defs>
        <pattern id="fp-bed-stripes" width="${px(6)}" height="${px(6)}" patternUnits="userSpaceOnUse" patternTransform="rotate(90)">
          <rect width="${px(6)}" height="${px(6)}" fill="${c.mattress}" />
          <line x1="0" y1="0" x2="0" y2="${px(6)}" stroke="${c.bedding}" stroke-opacity="0.30" stroke-width="${px(2.2)}" />
        </pattern>
        <pattern id="fp-wall-hatch" width="${px(8)}" height="${px(8)}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="${px(8)}" height="${px(8)}" fill="${c.wallFill}" />
          <line x1="0" y1="0" x2="0" y2="${px(8)}" stroke="rgba(255,245,230,0.14)" stroke-width="${px(1.4)}" />
        </pattern>
      </defs>

      <!-- 顶部图名与指北针 -->
      <g class="fp-header">
        <text x="${px(-78)}" y="${px(-162)}" fill="${c.text}" font-size="${px(14)}" font-weight="600" letter-spacing="${px(0.6)}">平面布置图</text>
        <text x="${px(-78)}" y="${px(-146)}" fill="${c.dim}" font-size="${px(10.5)}">净尺寸 ${mm(W)} × ${mm(D)} mm · 墙方案 ${esc(ctx.state.wallScheme || 'A')}</text>
        <g transform="translate(${u(W) + px(68)}, ${px(-156)})">
          <circle cx="0" cy="0" r="${px(12)}" fill="rgba(246,241,231,0.85)" stroke="${c.dim}" stroke-width="${px(0.9)}" />
          <path d="M 0 ${px(-8)} L ${px(3.4)} ${px(4)} L 0 ${px(1.5)} L ${px(-3.4)} ${px(4)} Z" fill="${c.wallFill}" />
          <text x="0" y="${px(21)}" fill="${c.dim}" font-size="${px(9.5)}" font-weight="600" text-anchor="middle">北 · 采光面</text>
        </g>
      </g>

      <!-- 门外客厅柔和示意区（避开 820 尺寸线） -->
      <g class="fp-hall">
        <rect x="${u(W)}" y="${u(doorZ0 - 0.35)}" width="${u(wt + 0.56)}" height="${u(doorW + 0.70)}" rx="${px(4)}" fill="${c.hallFloor}" fill-opacity="0.72" />
        <text x="${u(W + wt + 0.43)}" y="${u((doorZ0 + doorZ1) * 0.5)}" fill="${c.dim}" font-size="${px(10.5)}" font-weight="500" text-anchor="middle" dominant-baseline="central" transform="rotate(90 ${u(W + wt + 0.43)} ${u((doorZ0 + doorZ1) * 0.5)})">客厅方向</text>
      </g>

      <!-- 室内木地板底面 -->
      <rect x="0" y="0" width="${u(W)}" height="${u(D)}" fill="${c.floor}" />
      <g>${plankLines.join('')}</g>

      <!-- 飘窗台面与软装（可点击飞入飘窗机位） -->
      <g class="fp-furniture" data-camera="bayWindow" data-name="飘窗" role="button" tabindex="0">
        <rect class="fp-hit-stroke" x="${u(bwX0)}" y="${u(bwZ1)}" width="${u(bwW)}" height="${u(bwD)}" fill="${c.sillWood}" stroke="${c.wallStroke}" stroke-width="${px(1.2)}" />
        <!-- 木百叶帘示意线 -->
        <line x1="${u(bwX0 + 0.03)}" y1="${u(sf.blinds?.z ?? -0.66)}" x2="${u(bwX1 - 0.03)}" y2="${u(sf.blinds?.z ?? -0.66)}" stroke="${c.blindSlat}" stroke-width="${px(3.2)}" stroke-dasharray="${px(6)} ${px(2.5)}" />
        <!-- 燕麦色亚麻飘窗垫 -->
        <rect x="${u(baySoft.cushion.minX)}" y="${u(baySoft.cushion.minZ)}" width="${u(baySoft.cushion.maxX - baySoft.cushion.minX)}" height="${u(baySoft.cushion.maxZ - baySoft.cushion.minZ)}" rx="${px(4)}" fill="${c.bayCushion}" stroke="rgba(95,57,23,0.38)" stroke-width="${px(1)}" />
        <!-- 飘窗绿萝与陶瓷花瓶 -->
        <circle cx="${u(plantPothos.x)}" cy="${u(plantPothos.z)}" r="${u(0.085)}" fill="${c.plant}" stroke="#2D4722" stroke-width="${px(0.8)}" />
        <circle cx="${u(plantPothos.x)}" cy="${u(plantPothos.z)}" r="${u(0.035)}" fill="${c.pot}" />
        <circle cx="${u(sf.bayWindow?.vase?.x ?? 0.85)}" cy="${u(sf.bayWindow?.vase?.z ?? -0.15)}" r="${px(4.2)}" fill="${c.pot}" stroke="rgba(95,57,23,0.45)" stroke-width="${px(0.8)}" />
        <text x="${u((bwX0 + bwX1) * 0.5 + 0.12)}" y="${u(-0.34)}" fill="${c.text}" font-size="${px(13.5)}" font-weight="600" text-anchor="middle">飘窗</text>
        <text x="${u((bwX0 + bwX1) * 0.5 + 0.12)}" y="${u(-0.18)}" fill="${c.text}" fill-opacity="0.74" font-size="${px(10)}" text-anchor="middle">木百叶 · ${mm(bwW)}×${mm(bwD)}</text>
      </g>

      <!-- 复古波斯地毯（底层软装） -->
      <g class="fp-furniture" data-camera="door" data-name="复古地毯" role="button" tabindex="0">
        <rect class="fp-hit-stroke" x="${u(rug.minX)}" y="${u(rug.minZ)}" width="${u(rug.maxX - rug.minX)}" height="${u(rug.maxZ - rug.minZ)}" rx="${px(3)}" fill="${c.rug}" fill-opacity="0.34" stroke="${c.rugBorder}" stroke-opacity="0.55" stroke-width="${px(1.4)}" />
        <rect x="${u(rug.minX + 0.08)}" y="${u(rug.minZ + 0.08)}" width="${u(rug.maxX - rug.minX - 0.16)}" height="${u(rug.maxZ - rug.minZ - 0.16)}" rx="${px(2)}" fill="none" stroke="${c.rug}" stroke-opacity="0.48" stroke-width="${px(0.9)}" stroke-dasharray="${px(4)} ${px(3)}" />
        <text x="${u((rug.minX + rug.maxX) * 0.5)}" y="${u(rug.maxZ - 0.48)}" fill="${c.text}" fill-opacity="0.70" font-size="${px(11.5)}" font-weight="500" text-anchor="middle">复古地毯</text>
      </g>

      <!-- 床 1.5×2.0（床架 + 条纹床笠 + 橄榄绿翻折被 + 双枕 + 飘窗抱枕） -->
      <g class="fp-furniture" data-camera="bed" data-name="床" role="button" tabindex="0">
        <rect class="fp-hit-stroke" x="${u(bed.minX)}" y="${u(bed.minZ)}" width="${u(bed.maxX - bed.minX)}" height="${u(bed.maxZ - bed.minZ)}" rx="${px(4)}" fill="${c.bedFrame}" stroke="${c.wallStroke}" stroke-width="${px(1.4)}" />
        <rect x="${u(bed.mattress.minX)}" y="${u(bed.mattress.minZ)}" width="${u(bed.mattress.maxX - bed.mattress.minX)}" height="${u(bed.mattress.maxZ - bed.mattress.minZ)}" rx="${px(3.5)}" fill="url(#fp-bed-stripes)" stroke="rgba(95,57,23,0.28)" stroke-width="${px(0.9)}" />
        <rect x="${u(bed.duvet.footX)}" y="${u(bed.duvet.northZ + 0.01)}" width="${u(bed.duvet.headX - bed.duvet.footX)}" height="${u(bed.duvet.southZ - bed.duvet.northZ - 0.02)}" rx="${px(4)}" fill="${c.bedding}" stroke="rgba(40,30,15,0.26)" stroke-width="${px(1)}" />
        <rect x="${u(bed.duvet.headX - 0.14)}" y="${u(bed.duvet.northZ + 0.01)}" width="${u(0.14)}" height="${u(bed.duvet.southZ - bed.duvet.northZ - 0.02)}" rx="${px(2)}" fill="${c.mattress}" fill-opacity="0.88" stroke="rgba(95,57,23,0.24)" stroke-width="${px(0.8)}" />
        <path d="M ${u(bed.duvet.footX + 0.08)} ${u(bed.duvet.northZ + 0.16)} L ${u(bed.duvet.footX + 0.42)} ${u(bed.duvet.northZ + 0.22)} L ${u(bed.duvet.footX + 0.34)} ${u(bed.duvet.southZ - 0.08)} L ${u(bed.duvet.footX + 0.05)} ${u(bed.duvet.southZ - 0.14)} Z" fill="#EFE9DC" fill-opacity="0.82" stroke="rgba(95,57,23,0.25)" stroke-width="${px(0.8)}" />
        ${(bed.pillows || []).map((p) => `
          <rect x="${u(p.x - (p.w || 0.42) * 0.5)}" y="${u(p.z - (p.d || 0.60) * 0.5)}" width="${u(p.w || 0.42)}" height="${u(p.d || 0.60)}" rx="${px(7)}" fill="${c.mattress}" stroke="rgba(95,57,23,0.42)" stroke-width="${px(1)}" />
        `).join('')}
        <rect x="${u(1.12)}" y="${u(0.10)}" width="${px(28)}" height="${px(22)}" rx="${px(5)}" fill="${c.pillowNavy}" stroke="rgba(255,255,255,0.35)" stroke-width="${px(0.8)}" transform="rotate(-8 ${u(1.26)} ${u(0.21)})" />
        <rect x="${u(1.50)}" y="${u(0.18)}" width="${px(26)}" height="${px(21)}" rx="${px(5)}" fill="${c.pillowHoney}" stroke="rgba(95,57,23,0.35)" stroke-width="${px(0.8)}" transform="rotate(9 ${u(1.63)} ${u(0.28)})" />
        <text x="${u(1.42)}" y="${u(0.77)}" fill="${activeOverrides.bedding === 'oat' ? c.text : c.textLight}" font-size="${px(14.5)}" font-weight="600" text-anchor="middle">${esc(mattressLabel)}</text>
        <text x="${u(1.42)}" y="${u(0.95)}" fill="${activeOverrides.bedding === 'oat' ? c.text : c.textLight}" fill-opacity="0.90" font-size="${px(10.5)}" text-anchor="middle">${mattressWmm} × ${mattressLmm}</text>
      </g>

      <!-- 东墙床头上方软木照片墙示意条 -->
      <rect x="${u(W - 0.035)}" y="${u(cork.minZ)}" width="${px(3.5)}" height="${u(cork.maxZ - cork.minZ)}" fill="${c.cork}" stroke="${c.wallStroke}" stroke-width="${px(0.6)}" />

      <!-- 床头柜 + 蘑菇灯 -->
      <g class="fp-furniture" data-camera="nightstand" data-name="床头柜" role="button" tabindex="0">
        <rect class="fp-hit-stroke" x="${u(nightstand.minX)}" y="${u(nightstand.minZ)}" width="${u(nightstand.maxX - nightstand.minX)}" height="${u(nightstand.maxZ - nightstand.minZ)}" rx="${px(2.5)}" fill="${c.nightstand}" stroke="${c.wallStroke}" stroke-width="${px(1.2)}" />
        <circle cx="${u(sf.nightLamp?.x ?? 2.55)}" cy="${u(sf.nightLamp?.z ?? 1.76)}" r="${px(9)}" fill="#F4EDE0" stroke="${c.wallStroke}" stroke-width="${px(0.9)}" />
        <text x="${u((nightstand.minX + nightstand.maxX) * 0.5)}" y="${u(nightstand.maxZ - 0.055)}" fill="${c.textLight}" font-size="${px(9.5)}" font-weight="500" text-anchor="middle">床头柜</text>
      </g>

      <!-- 电视矮柜 + 43" 壁挂电视 -->
      <g class="fp-furniture" data-camera="bedTv" data-name="电视矮柜" role="button" tabindex="0">
        <rect class="fp-hit-stroke" x="${u(tvUnit.minX)}" y="${u(tvUnit.minZ)}" width="${u(tvUnit.maxX - tvUnit.minX)}" height="${u(tvUnit.maxZ - tvUnit.minZ)}" rx="${px(2.5)}" fill="${c.cabinet}" stroke="${c.wallStroke}" stroke-width="${px(1.2)}" />
        <rect x="${u(0.02)}" y="${u((tv.centerZ ?? 0.72) - (tv.width ?? 0.96) * 0.5)}" width="${px(5.5)}" height="${u(tv.width ?? 0.96)}" rx="${px(1.5)}" fill="${c.tv}" />
        <text x="${u((tvUnit.minX + tvUnit.maxX) * 0.5 + 0.04)}" y="${u((tvUnit.minZ + tvUnit.maxZ) * 0.5)}" fill="${c.textLight}" font-size="${px(11.5)}" font-weight="600" text-anchor="middle" transform="rotate(-90 ${u((tvUnit.minX + tvUnit.maxX) * 0.5 + 0.04)} ${u((tvUnit.minZ + tvUnit.maxZ) * 0.5)})">电视柜 ${mm(tvUnit.maxZ - tvUnit.minZ)}</text>
      </g>

      <!-- 西墙通顶书架 -->
      <g class="fp-furniture" data-camera="bookshelf" data-name="通顶书架" role="button" tabindex="0">
        <rect class="fp-hit-stroke" x="${u(bookshelf.minX)}" y="${u(bookshelf.minZ)}" width="${u(bookshelf.maxX - bookshelf.minX)}" height="${u(bookshelf.maxZ - bookshelf.minZ)}" rx="${px(2.5)}" fill="${c.cabinet}" stroke="${c.wallStroke}" stroke-width="${px(1.25)}" />
        ${shelfDividers.join('')}
        <rect x="${u((bookshelf.minX + bookshelf.maxX) * 0.5 - 0.10)}" y="${u((bookshelf.minZ + bookshelf.maxZ) * 0.5 - 0.70)}" width="${px(20)}" height="${px(140)}" rx="${px(3)}" fill="${c.cabinet}" fill-opacity="0.96" />
        <text x="${u((bookshelf.minX + bookshelf.maxX) * 0.5 + 0.04)}" y="${u((bookshelf.minZ + bookshelf.maxZ) * 0.5)}" fill="${c.textLight}" font-size="${px(12)}" font-weight="600" text-anchor="middle" transform="rotate(-90 ${u((bookshelf.minX + bookshelf.maxX) * 0.5 + 0.04)} ${u((bookshelf.minZ + bookshelf.maxZ) * 0.5)})">通顶书架 ${mm(bookshelf.maxZ - bookshelf.minZ)}×${mm(bookshelf.maxX - bookshelf.minX)}</text>
      </g>

      <!-- 书桌椅（镀铬扶手椅） -->
      <g class="fp-furniture" data-camera="desk" data-name="书桌椅" role="button" tabindex="0">
        <rect class="fp-hit-stroke" x="${u(chair.x - 0.24)}" y="${u(chair.z - 0.22)}" width="${px(48)}" height="${px(44)}" rx="${px(10)}" fill="${c.chair}" stroke="${c.wallStroke}" stroke-width="${px(1.15)}" />
        <path d="M ${u(chair.x - 0.23)} ${u(chair.z - 0.12)} Q ${u(chair.x)} ${u(chair.z - 0.25)} ${u(chair.x + 0.23)} ${u(chair.z - 0.12)}" fill="none" stroke="#EAECEF" stroke-width="${px(3)}" stroke-linecap="round" />
        <text x="${u(chair.x)}" y="${u(chair.z + 0.05)}" fill="${c.textLight}" font-size="${px(11.5)}" font-weight="500" text-anchor="middle">椅</text>
      </g>

      <!-- 南墙实木书桌 + 显示器 + 洞洞板位置 -->
      <g class="fp-furniture" data-camera="desk" data-name="书桌" role="button" tabindex="0">
        <rect class="fp-hit-stroke" x="${u(desk.minX)}" y="${u(desk.minZ)}" width="${u(desk.maxX - desk.minX)}" height="${u(desk.maxZ - desk.minZ)}" rx="${px(3)}" fill="${c.desk}" stroke="${c.wallStroke}" stroke-width="${px(1.3)}" />
        <rect x="${u(0.56)}" y="${u(desk.minZ + 0.10)}" width="${px(66)}" height="${px(32)}" rx="${px(2)}" fill="rgba(25,25,25,0.42)" />
        <rect x="${u(0.62)}" y="${u(desk.maxZ - 0.13)}" width="${px(54)}" height="${px(5)}" rx="${px(1.5)}" fill="${c.tv}" />
        <rect x="${u(desk.maxX - 0.34)}" y="${u(desk.maxZ - 0.26)}" width="${px(28)}" height="${px(22)}" rx="${px(2)}" fill="${c.cabinet}" stroke="rgba(40,22,8,0.45)" stroke-width="${px(0.8)}" />
        <rect x="${u(cw.deskWall?.pegboard?.minX ?? 0.45)}" y="${u(D - 0.032)}" width="${u((cw.deskWall?.pegboard?.maxX ?? 1.21) - (cw.deskWall?.pegboard?.minX ?? 0.45))}" height="${px(3.2)}" fill="${c.pegboard}" />
        <text x="${u((desk.minX + desk.maxX) * 0.5 - 0.04)}" y="${u(desk.minZ + 0.29)}" fill="${c.textLight}" font-size="${px(13.5)}" font-weight="600" text-anchor="middle">书桌 ${mm(desk.maxX - desk.minX)}×${mm(desk.maxZ - desk.minZ)}</text>
      </g>

      <!-- 大绿植（书桌与衣柜之间） -->
      <g class="fp-furniture" data-camera="plant_large" data-name="绿植" role="button" tabindex="0">
        <circle class="fp-hit-stroke" cx="${plantX}" cy="${plantZ}" r="${(pr * 1.45).toFixed(1)}" fill="rgba(78, 115, 63, 0.18)" stroke="rgba(63,99,52,0.4)" stroke-width="${px(0.9)}" />
        ${leafPetals}
        <circle cx="${plantX}" cy="${plantZ}" r="${(pr * 0.48).toFixed(1)}" fill="${c.pot}" stroke="${c.wallStroke}" stroke-width="${px(0.8)}" />
        <text x="${plantX}" y="${(plantZ - pr * 1.75).toFixed(1)}" fill="${c.text}" font-size="${px(10.5)}" font-weight="600" text-anchor="middle">绿植</text>
      </g>

      <!-- 押入れ衣柜（日式襖推拉门双轨示意，文字加和纸底衬遮住虚线挂衣杆） -->
      <g class="fp-furniture" data-camera="oshiire" data-name="押入れ衣柜" role="button" tabindex="0">
        <rect class="fp-hit-stroke" x="${u(oshiire.minX)}" y="${u(oshiire.minZ)}" width="${u(oshiire.maxX - oshiire.minX)}" height="${u(oshiire.maxZ - oshiire.minZ)}" rx="${px(2.5)}" fill="${c.wardrobePaper}" stroke="${c.wardrobeFrame}" stroke-width="${px(1.6)}" />
        <line x1="${u((oshiire.minX + oshiire.maxX) * 0.5 + 0.04)}" y1="${u(oshiire.minZ + 0.08)}" x2="${u((oshiire.minX + oshiire.maxX) * 0.5 + 0.04)}" y2="${u(oshiire.maxZ - 0.08)}" stroke="rgba(95,57,23,0.28)" stroke-width="${px(1.2)}" stroke-dasharray="${px(5)} ${px(3)}" />
        <line x1="${u(oshiire.minX + 0.045)}" y1="${u(oshiire.minZ + 0.02)}" x2="${u(oshiire.minX + 0.045)}" y2="${u((oshiire.minZ + oshiire.maxZ) * 0.56)}" stroke="${c.wardrobeFrame}" stroke-width="${px(2.2)}" />
        <line x1="${u(oshiire.minX + 0.08)}" y1="${u((oshiire.minZ + oshiire.maxZ) * 0.44)}" x2="${u(oshiire.minX + 0.08)}" y2="${u(oshiire.maxZ - 0.02)}" stroke="${c.wardrobeFrame}" stroke-width="${px(2.2)}" />
        <rect x="${u((oshiire.minX + oshiire.maxX) * 0.5 - 0.06)}" y="${u((oshiire.minZ + oshiire.maxZ) * 0.5 - 0.52)}" width="${px(22)}" height="${px(104)}" rx="${px(3)}" fill="${c.wardrobePaper}" fill-opacity="0.97" />
        <text x="${u((oshiire.minX + oshiire.maxX) * 0.5 + 0.05)}" y="${u((oshiire.minZ + oshiire.maxZ) * 0.5)}" fill="${c.text}" font-size="${px(12)}" font-weight="600" text-anchor="middle" dominant-baseline="central" transform="rotate(90 ${u((oshiire.minX + oshiire.maxX) * 0.5 + 0.05)} ${u((oshiire.minZ + oshiire.maxZ) * 0.5)})">押入れ衣柜 ${mm(oshiire.maxZ - oshiire.minZ)}</text>
      </g>

      <!-- 头顶藤编吊灯（文字置于灯圈正下方净空区，避开地毯上边线） -->
      <g class="fp-furniture" data-camera="pendant" data-name="藤编吊灯" role="button" tabindex="0">
        <circle class="fp-hit-stroke" cx="${u(pendant.x)}" cy="${u(pendant.z)}" r="${u((pendant.diameter ?? 0.42) * 0.5)}" fill="${c.pendant}" fill-opacity="0.24" stroke="${c.wallFill}" stroke-width="${px(1.2)}" stroke-dasharray="${px(4)} ${px(2.5)}" />
        <circle cx="${u(pendant.x)}" cy="${u(pendant.z)}" r="${px(4.5)}" fill="${c.pendant}" stroke="${c.wallFill}" stroke-width="${px(0.9)}" />
        <text x="${u(pendant.x)}" y="${u(pendant.z + 0.35)}" fill="${c.text}" font-size="${px(11)}" font-weight="500" text-anchor="middle">藤编吊灯</text>
      </g>

      <!-- 东墙日式平开门及开启弧线（合页在 z=2.95，向内开启） -->
      <g class="fp-furniture" data-camera="door" data-name="房门" role="button" tabindex="0">
        <rect x="${u(W)}" y="${u(doorZ0)}" width="${u(wt)}" height="${u(doorW)}" fill="${c.floor}" stroke="rgba(95,57,23,0.3)" stroke-width="${px(0.7)}" />
        <path d="M ${u(W)} ${u(doorZ0)} A ${u(doorW)} ${u(doorW)} 0 0 0 ${u(fullOpenX)} ${u(fullOpenZ)}" fill="rgba(152,93,47,0.06)" stroke="${c.doorArc}" stroke-width="${px(1.15)}" stroke-dasharray="${px(4)} ${px(3)}" />
        <line x1="${u(hingeX)}" y1="${u(hingeZ)}" x2="${u(fullOpenX)}" y2="${u(fullOpenZ)}" stroke="${c.doorArc}" stroke-width="${px(0.9)}" stroke-dasharray="${px(3)} ${px(3)}" />
        <line class="fp-hit-stroke" x1="${u(hingeX)}" y1="${u(hingeZ)}" x2="${u(leafTipX)}" y2="${u(leafTipZ)}" stroke="${c.doorLeaf}" stroke-width="${px(4.8)}" stroke-linecap="round" />
        <line x1="${u(hingeX)}" y1="${u(hingeZ)}" x2="${u(leafTipX)}" y2="${u(leafTipZ)}" stroke="${c.wallStroke}" stroke-width="${px(1.1)}" stroke-linecap="round" />
        <circle cx="${u(hingeX)}" cy="${u(hingeZ)}" r="${px(2.6)}" fill="${c.wallStroke}" />
        <text x="${u(W - 0.44)}" y="${u(doorZ1 - 0.14)}" fill="${c.text}" stroke="rgba(223,201,170,0.9)" stroke-width="${px(3)}" paint-order="stroke" font-size="${px(11.5)}" font-weight="600" text-anchor="middle">门 ${mm(doorW)}</text>
      </g>

      <!-- 加粗建筑墙体轮廓（含飘窗侧墙与玻璃窗框） -->
      <g class="fp-walls" fill="url(#fp-wall-hatch)" stroke="${c.wallStroke}" stroke-width="${px(1.4)}" stroke-linejoin="round">
        <rect x="${u(-wallOuterW)}" y="${u(-wallOuterW)}" width="${u(wallOuterW)}" height="${u(D + wallOuterW * 2)}" />
        <rect x="${u(-wallOuterW)}" y="${u(D)}" width="${u(W + wallOuterW * 2)}" height="${u(wallOuterW)}" />
        <path d="M ${u(-wallOuterW)} ${u(-wallOuterW)} H ${u(bwX0 - bayWallT)} V ${u(bwZ1 - 0.08)} H ${u(bwX0)} V 0 H 0 Z" />
        <path d="M ${u(bwX1)} 0 V ${u(bwZ1 - 0.08)} H ${u(bwX1 + bayWallT)} V ${u(-wallOuterW)} H ${u(W + wallOuterW)} V 0 Z" />
        <rect x="${u(W)}" y="0" width="${u(wallOuterW)}" height="${u(doorZ0)}" />
        <rect x="${u(W)}" y="${u(doorZ1)}" width="${u(wallOuterW)}" height="${u(D - doorZ1 + wallOuterW)}" />
      </g>

      <!-- 北侧飘窗三扇建筑玻璃窗线 -->
      <g class="fp-window-glass">
        <rect x="${u(bwX0)}" y="${u(bwZ1 - 0.08)}" width="${u(bwW)}" height="${u(0.08)}" fill="${c.windowGlass}" stroke="${c.windowFrame}" stroke-width="${px(1.3)}" />
        <line x1="${u(bwX0)}" y1="${u(glassZ - 0.025)}" x2="${u(bwX1)}" y2="${u(glassZ - 0.025)}" stroke="${c.windowFrame}" stroke-width="${px(0.9)}" />
        <line x1="${u(bwX0)}" y1="${u(glassZ - 0.055)}" x2="${u(bwX1)}" y2="${u(glassZ - 0.055)}" stroke="${c.windowFrame}" stroke-width="${px(0.9)}" />
        ${mullionMarks.join('')}
      </g>

      <!-- 全套建筑尺寸标注线（单位 mm，完全动态计算） -->
      <g class="fp-dimensions">
        ${drawDimH(0, bwX0, bwZ1 - 0.25, 0, String(mm(bwX0)), { color: c.dim, fontSize: 10.5 })}
        ${drawDimH(bwX0, bwX1, bwZ1 - 0.25, bwZ1 - 0.08, String(mm(bwW)), { color: c.text, fontSize: 11.5 })}
        ${drawDimH(bwX1, W, bwZ1 - 0.25, 0, String(mm(W - bwX1)), { color: c.dim, fontSize: 10.5 })}
        ${drawDimH(0, W, bwZ1 - 0.48, -wallOuterW, String(mm(W)), { color: c.text, fontSize: 12.5 })}

        ${drawDimV(bwZ1, 0, bwX0 - 0.28, bwX0 - bayWallT, String(mm(bwD)), { color: c.dim, fontSize: 10.5 })}

        ${drawDimV(0, bookshelf.minZ, -0.44, -wallOuterW, String(mm(bookshelf.minZ)), { color: c.dim, fontSize: 10.5 })}
        ${drawDimV(bookshelf.minZ, bookshelf.maxZ, -0.44, -wallOuterW, String(mm(bookshelf.maxZ - bookshelf.minZ)), { color: c.dim, fontSize: 10.5 })}
        ${drawDimV(bookshelf.maxZ, D, -0.44, -wallOuterW, String(mm(D - bookshelf.maxZ)), { color: c.dim, fontSize: 10.5 })}
        ${drawDimV(0, D, -0.68, -wallOuterW, String(mm(D)), { color: c.text, fontSize: 12.5 })}

        ${drawDimV(0, doorZ0, W + wallOuterW + 0.22, W + wallOuterW, String(mm(doorZ0)), { color: c.dim, fontSize: 10.5 })}
        ${drawDimV(doorZ0, doorZ1, W + wallOuterW + 0.22, W + wallOuterW, String(mm(doorW)), { color: c.text, fontSize: 11.5 })}
        ${drawDimV(doorZ1, D, W + wallOuterW + 0.22, W + wallOuterW, String(mm(D - doorZ1)), { color: c.dim, fontSize: 10.5 })}

        ${drawDimH(0, desk.maxX, D + wallOuterW + 0.23, D + wallOuterW, String(mm(desk.maxX)), { color: c.text, fontSize: 11.5 })}
        ${drawDimH(desk.maxX, oshiire.minX, D + wallOuterW + 0.23, D + wallOuterW, String(mm(oshiire.minX - desk.maxX)), { color: c.dim, fontSize: 10.5 })}
        ${drawDimH(oshiire.minX, W, D + wallOuterW + 0.23, D + wallOuterW, String(mm(W - oshiire.minX)), { color: c.text, fontSize: 11.5 })}
      </g>
    `;
  }

  function handleActivate(target) {
    const group = target && target.closest ? target.closest('.fp-furniture') : null;
    if (!group) return;
    const camId = group.getAttribute('data-camera');
    const name = group.getAttribute('data-name') || '';
    if (camId && onSelectFurniture) {
      onSelectFurniture(camId, name);
    }
  }

  svgEl.addEventListener('click', (e) => {
    handleActivate(e.target);
  });

  svgEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleActivate(e.target);
    }
  });

  ctx.on('wallScheme', () => render());
  ctx.on('materialOverride', (payload) => {
    if (payload && payload.group && payload.optionId) {
      activeOverrides[payload.group] = payload.optionId;
      render();
    }
  });

  function setVisible(active) {
    if (active) render();
    wrap.classList.toggle('is-active', Boolean(active));
  }

  function setPanelCollapsed(collapsed) {
    wrap.classList.toggle('is-panel-collapsed', Boolean(collapsed));
  }

  render();

  return {
    el: wrap,
    render,
    setVisible,
    setPanelCollapsed,
  };
}
