/**
 * 2D 建筑平面图 V3（SVG 动态生成，2x 高精度 viewBox）
 * - 数据从 ctx.config.room / casework / soft / palette 动态读取，兼容 V3 家具组
 * - 动态联动 blindMount / blindDrop / doorAngle / wallScheme / materialOverride / gamingMode
 * - 点击任意家具 → onSelectFurniture(cameraId, name) 切入 3D 机位
 */

const K = 2;
const S = 100 * K;

const C = {
  bg: '#EFE9DC', wall: '#D8CFBE', wallStroke: '#8C7A62', hatch: '#B9AC96',
  floor: '#F6F1E6', floorLine: '#E4DACA', dim: '#7A6248', ink: '#3E3428',
  sub: '#6E5F4C', wood: '#C9A87C', woodDark: '#A9855A', woodLight: '#E0C9A6',
  fabric: '#8C9A7E', fabricNavy: '#2E3F5C', fabricHoney: '#D9A85C',
  paper: '#F3EBDC', glass: '#BFD6DC', metal: '#4A4A4A', brass: '#C9A227',
  plant: '#6E8C5A', rug: '#B9A98C', rugLine: '#9C8B6E', accent: '#C97B4A',
};

const u = (m) => Number(((m || 0) * S).toFixed(2));
const px = (v) => Number(((v || 0) * K).toFixed(2));
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function rect(x1, z1, x2, z2, attrs = '') {
  const X = u(Math.min(x1, x2)), Z = u(Math.min(z1, z2));
  const W = u(Math.abs(x2 - x1)), H = u(Math.abs(z2 - z1));
  return `<rect x="${X}" y="${Z}" width="${W}" height="${H}" ${attrs}/>`;
}

function line(x1, z1, x2, z2, attrs = '') {
  return `<line x1="${u(x1)}" y1="${u(z1)}" x2="${u(x2)}" y2="${u(z2)}" ${attrs}/>`;
}

function circle(cx, cz, r, attrs = '') {
  return `<circle cx="${u(cx)}" cy="${u(cz)}" r="${u(r)}" ${attrs}/>`;
}

function label(cx, cz, text, { fs = 11, color = C.ink, weight = 500, anchor = 'middle', rot = 0 } = {}) {
  const f = px(fs);
  const t = rot ? ` transform="rotate(${rot} ${u(cx)} ${u(cz)})"` : '';
  return `<text x="${u(cx)}" y="${u(cz)}" fill="${color}" font-size="${f}" font-weight="${weight}" text-anchor="${anchor}" dominant-baseline="middle" text-rendering="geometricPrecision"${t}>${esc(text)}</text>`;
}

function dimH(x1, x2, z, wallZ, text, { fs = 11, color = C.dim } = {}) {
  const X1 = u(x1), X2 = u(x2), Z = u(z), WZ = u(wallZ);
  const f = px(fs), mid = ((X1 + X2) / 2).toFixed(1);
  const dir = Z < WZ ? -1 : 1;
  const e0 = WZ + dir * px(4), e1 = Z + dir * px(5), tk = px(3.6);
  const w = text.length * f * 0.78;
  return `<g stroke="${color}" fill="none">
    <line x1="${X1}" y1="${e0}" x2="${X1}" y2="${e1}" stroke-width="${px(0.7)}" stroke-opacity="0.6"/>
    <line x1="${X2}" y1="${e0}" x2="${X2}" y2="${e1}" stroke-width="${px(0.7)}" stroke-opacity="0.6"/>
    <line x1="${X1}" y1="${Z}" x2="${X2}" y2="${Z}" stroke-width="${px(0.85)}"/>
    <line x1="${(X1 - tk).toFixed(1)}" y1="${(Z + tk).toFixed(1)}" x2="${(X1 + tk).toFixed(1)}" y2="${(Z - tk).toFixed(1)}" stroke-width="${px(1.2)}"/>
    <line x1="${(X2 - tk).toFixed(1)}" y1="${(Z + tk).toFixed(1)}" x2="${(X2 + tk).toFixed(1)}" y2="${(Z - tk).toFixed(1)}" stroke-width="${px(1.2)}"/>
    <rect x="${(Number(mid) - w / 2).toFixed(1)}" y="${(Z - f * 0.68).toFixed(1)}" width="${w.toFixed(1)}" height="${(f * 1.3).toFixed(1)}" fill="${C.bg}" stroke="none" rx="${px(2)}"/>
    <text x="${mid}" y="${(Z + f * 0.34).toFixed(1)}" fill="${color}" stroke="none" font-size="${f}" font-weight="500" text-anchor="middle" text-rendering="geometricPrecision">${esc(text)}</text>
  </g>`;
}

function dimV(z1, z2, x, wallX, text, { fs = 11, color = C.dim } = {}) {
  const Z1 = u(z1), Z2 = u(z2), X = u(x), WX = u(wallX);
  const f = px(fs), mid = ((Z1 + Z2) / 2).toFixed(1);
  const dir = X < WX ? -1 : 1;
  const e0 = WX + dir * px(4), e1 = X + dir * px(5), tk = px(3.6);
  const w = text.length * f * 0.78;
  return `<g stroke="${color}" fill="none">
    <line x1="${e0}" y1="${Z1}" x2="${e1}" y2="${Z1}" stroke-width="${px(0.7)}" stroke-opacity="0.6"/>
    <line x1="${e0}" y1="${Z2}" x2="${e1}" y2="${Z2}" stroke-width="${px(0.7)}" stroke-opacity="0.6"/>
    <line x1="${X}" y1="${Z1}" x2="${X}" y2="${Z2}" stroke-width="${px(0.85)}"/>
    <line x1="${(X - tk).toFixed(1)}" y1="${(Z1 + tk).toFixed(1)}" x2="${(X + tk).toFixed(1)}" y2="${(Z1 - tk).toFixed(1)}" stroke-width="${px(1.2)}"/>
    <line x1="${(X - tk).toFixed(1)}" y1="${(Z2 + tk).toFixed(1)}" x2="${(X + tk).toFixed(1)}" y2="${(Z2 - tk).toFixed(1)}" stroke-width="${px(1.2)}"/>
    <g transform="translate(${X}, ${mid}) rotate(-90)">
      <rect x="${(-w / 2).toFixed(1)}" y="${(-f * 0.68).toFixed(1)}" width="${w.toFixed(1)}" height="${(f * 1.3).toFixed(1)}" fill="${C.bg}" stroke="none" rx="${px(2)}"/>
      <text x="0" y="${(f * 0.34).toFixed(1)}" fill="${color}" stroke="none" font-size="${f}" font-weight="500" text-anchor="middle" text-rendering="geometricPrecision">${esc(text)}</text>
    </g>
  </g>`;
}

function hatchWall(x1, z1, x2, z2, thick = 0.12) {
  const X = u(Math.min(x1, x2)), Z = u(Math.min(z1, z2));
  const W = u(Math.abs(x2 - x1)), H = u(Math.abs(z2 - z1));
  const id = `hw_${Math.round(X)}_${Math.round(Z)}_${Math.round(W)}_${Math.round(H)}`;
  return `<g>
    <rect x="${X}" y="${Z}" width="${W}" height="${H}" fill="${C.wall}" stroke="${C.wallStroke}" stroke-width="${px(0.9)}"/>
    <rect x="${X}" y="${Z}" width="${W}" height="${H}" fill="url(#${id})" opacity="0.55"/>
    <defs><pattern id="${id}" width="${px(6)}" height="${px(6)}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="${px(6)}" stroke="${C.hatch}" stroke-width="${px(0.7)}"/>
    </pattern></defs>
  </g>`;
}

function pickBounds(cw, keys, fallback) {
  for (const k of keys) {
    const o = cw && cw[k];
    if (o && typeof o === 'object' && o.minZ !== undefined) {
      return { ...fallback, ...o, minX: o.planMinX ?? o.minX, maxX: o.planMaxX ?? o.maxX, minZ: o.planMinZ ?? o.minZ, maxZ: o.planMaxZ ?? o.maxZ };
    }
  }
  return fallback;
}

export function createFloorplan(ctx, { uiRoot, onSelectFurniture } = {}) {
  const wrap = document.createElement('div');
  wrap.id = 'ui-floorplan';
  wrap.className = 'ui-floorplan';
  wrap.innerHTML = `
    <div class="ui-floorplan-stage">
      <svg class="ui-floorplan-svg" text-rendering="geometricPrecision" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="房间 2D 建筑平面图"></svg>
    </div>
    <div class="ui-floorplan-caption">点击平面图中的任意家具，即可切入 3D 对应机位鉴赏</div>
  `;
  if (uiRoot) uiRoot.appendChild(wrap);

  const svgEl = wrap.querySelector('.ui-floorplan-svg');
  const room = ctx.config.room || {};
  const W = room.width ?? 2.77;
  const D = room.depth ?? 4.35;
  const cw = ctx.config.casework || {};

  const bed = pickBounds(cw, ['bed'], { minX: 0.72, maxX: 2.75, minZ: 0.02, maxZ: 1.37, label: '床', dimLabel: '1350×2000', camera: 'bay' });
  const nightstand = pickBounds(cw, ['nightstand'], { minX: 2.35, maxX: 2.77, minZ: 1.44, maxZ: 1.84, label: '床头柜', camera: 'bay' });
  const chest = pickBounds(cw, ['chest'], { minX: 0.02, maxX: 0.38, minZ: 1.30, maxZ: 2.14, label: '胡桃矮柜', dimLabel: '840×360', camera: 'westWall' });
  const shelf = pickBounds(cw, ['ladderShelf'], { minX: 0.02, maxX: 0.38, minZ: 2.22, maxZ: 3.20, label: '黑铁展架', dimLabel: '980×360', camera: 'westWall' });
  const desk = pickBounds(cw, ['desk'], { minX: 0.0, maxX: 1.85, minZ: 3.73, maxZ: 4.35, label: '书桌', dimLabel: '1850×620', camera: 'desk' });
  const chair = pickBounds(cw, ['chair'], { minX: 0.62, maxX: 1.18, minZ: 3.17, maxZ: 3.73, label: '椅', camera: 'desk' });
  const wardrobe = pickBounds(cw, ['wardrobe'], { minX: 2.17, maxX: 2.75, minZ: 3.035, maxZ: 4.345, label: '次净衣·和洋衣柜', camera: 'door' });
  const poster = cw.poster || { minZ: 0.44, maxZ: 0.99 };
  const beanbag = cw.beanbag || { hidden: { x: 1.54, z: 1.98 }, gaming: { x: 1.64, z: 2.34 } };
  const cart = cw.tvUnit || { dock: { x: 2.45, z: 3.32 }, gaming: { x: 0.86, z: 1.76 } };

  const state = {
    wallScheme: ctx.state.wallScheme || 'A',
    blindMount: ctx.state.blindMount || 'flush',
    blindDrop: ctx.state.blindDrop ?? 0.55,
    doorAngle: ctx.state.doorAngle ?? 0,
    gamingMode: ctx.state.gamingMode || 'hidden',
  };

  function buildSVG() {
    const padL = 0.62, padR = 0.62, padT = 1.42, padB = 0.56;
    const vbX = -padL * S, vbY = -padT * S;
    const vbW = (W + padL + padR) * S, vbH = (D + padT + padB) * S;
    svgEl.setAttribute('viewBox', `${vbX} ${vbY} ${vbW} ${vbH}`);
    svgEl.setAttribute('preserveAspectRatio', 'xMidYMid meet');

    const parts = [];
    parts.push(`<rect x="${vbX}" y="${vbY}" width="${vbW}" height="${vbH}" fill="${C.bg}"/>`);

    // 地板
    parts.push(rect(0, 0, W, D, `fill="${C.floor}" stroke="none"`));
    for (let z = 0.2; z < D; z += 0.2) {
      parts.push(line(0, z, W, z, `stroke="${C.floorLine}" stroke-width="${px(0.5)}"`));
    }

    // 墙体（斜线填充）
    const t = 0.12;
    parts.push(hatchWall(-t, -t, W + t, 0, t));
    parts.push(hatchWall(-t, D, W + t, D + t, t));
    parts.push(hatchWall(-t, 0, 0, D, t));
    parts.push(hatchWall(W, 0, W + t, D, t));

    // 北向飘窗 1410×800
    const bayX1 = 0.68, bayX2 = 2.09, bayZ = -0.80;
    parts.push(rect(bayX1, bayZ, bayX2, 0, `fill="${C.floor}" stroke="${C.wallStroke}" stroke-width="${px(0.9)}"`));
    parts.push(hatchWall(bayX1 - t, bayZ - t, bayX2 + t, bayZ, t));
    parts.push(hatchWall(bayX1 - t, bayZ, bayX1, 0, t));
    parts.push(hatchWall(bayX2, bayZ, bayX2 + t, 0, t));
    parts.push(label((bayX1 + bayX2) / 2, bayZ * 0.52, '飘窗 1410×800', { fs: 10, color: C.sub }));

    // 百叶虚线
    const blindZ = state.blindMount === 'inset' ? -0.66 : 0.0;
    parts.push(line(bayX1 + 0.05, blindZ, bayX2 - 0.05, blindZ, `stroke="${C.accent}" stroke-width="${px(1.1)}" stroke-dasharray="${px(4)} ${px(3)}"`));
    parts.push(label((bayX1 + bayX2) / 2, blindZ + (blindZ < 0 ? -0.14 : 0.14), `百叶 ${state.blindMount === 'inset' ? '内嵌' : '齐平'}`, { fs: 9, color: C.accent }));

    // 东墙门 820 + 门扇 + 弧
    const doorZ1 = 2.20, doorZ2 = 3.02, doorW = doorZ2 - doorZ1;
    parts.push(rect(W - 0.02, doorZ1, W + 0.02, doorZ2, `fill="${C.bg}" stroke="none"`));
    const ang = (state.doorAngle || 0) * Math.PI / 180;
    const hingeX = W, hingeZ = doorZ1;
    const leafX = hingeX - Math.cos(ang) * doorW;
    const leafZ = hingeZ + Math.sin(ang) * doorW;
    parts.push(line(hingeX, hingeZ, leafX, leafZ, `stroke="${C.ink}" stroke-width="${px(1.6)}"`));
    const arcR = u(doorW);
    parts.push(`<path d="M ${u(hingeX - doorW)} ${u(hingeZ)} A ${arcR} ${arcR} 0 0 1 ${u(hingeX)} ${u(hingeZ + doorW)}" fill="none" stroke="${C.sub}" stroke-width="${px(0.8)}" stroke-dasharray="${px(3)} ${px(3)}"/>`);
    parts.push(label(W + 0.30, (doorZ1 + doorZ2) / 2, '客厅方向', { fs: 9, color: C.sub, rot: 90 }));

    // 地毯
    parts.push(rect(0.55, 1.75, 1.95, 3.55, `fill="${C.rug}" fill-opacity="0.35" stroke="${C.rugLine}" stroke-width="${px(0.8)}" stroke-dasharray="${px(5)} ${px(3)}" rx="${px(3)}"`));

    // 床
    parts.push(rect(bed.minX, bed.minZ, bed.maxX, bed.maxZ, `fill="${C.woodLight}" stroke="${C.woodDark}" stroke-width="${px(1.1)}" rx="${px(3)}"`));
    parts.push(rect(bed.minX + 0.02, bed.minZ + 0.02, bed.maxX - 0.02, bed.maxZ - 0.02, `fill="${C.paper}" stroke="${C.woodDark}" stroke-width="${px(0.6)}" rx="${px(2)}"`));
    // 枕头
    parts.push(rect(bed.minX + 0.10, 0.30, bed.minX + 0.55, 0.46, `fill="${C.paper}" stroke="${C.woodDark}" stroke-width="${px(0.6)}" rx="${px(2)}"`));
    parts.push(rect(bed.minX + 0.10, 0.90, bed.minX + 0.55, 1.06, `fill="${C.paper}" stroke="${C.woodDark}" stroke-width="${px(0.6)}" rx="${px(2)}"`));
    // 抱枕
    parts.push(rect(bed.minX + 0.60, 0.34, bed.minX + 0.86, 0.60, `fill="${C.fabricNavy}" stroke="none" rx="${px(2)}"`));
    parts.push(rect(bed.minX + 0.60, 0.94, bed.minX + 0.86, 1.20, `fill="${C.fabricHoney}" stroke="none" rx="${px(2)}"`));
    // 被子
    parts.push(rect(bed.minX + 0.95, bed.minZ + 0.05, bed.maxX - 0.05, bed.maxZ - 0.05, `fill="${C.fabric}" fill-opacity="0.55" stroke="${C.woodDark}" stroke-width="${px(0.6)}" rx="${px(2)}"`));
    parts.push(label((bed.minX + bed.maxX) / 2, (bed.minZ + bed.maxZ) / 2, '悬浮高箱床 1.35×2.0', { fs: 10.5, color: C.ink, weight: 600 }));
    parts.push(label((bed.minX + bed.maxX) / 2, (bed.minZ + bed.maxZ) / 2 + 0.16, '1350 × 2000', { fs: 9, color: C.sub }));

    // 床头柜
    parts.push(rect(nightstand.minX, nightstand.minZ, nightstand.maxX, nightstand.maxZ, `fill="${C.wood}" stroke="${C.woodDark}" stroke-width="${px(1)}" rx="${px(2)}"`));
    parts.push(label((nightstand.minX + nightstand.maxX) / 2, (nightstand.minZ + nightstand.maxZ) / 2, '床头柜', { fs: 9, color: C.ink }));

    // V3.2 已移除脏衣篓，门北侧清爽留白

    // 床尾西墙：竖版海报（无电视柜）
    parts.push(rect(0.02, poster.minZ, 0.06, poster.maxZ, `fill="${C.woodDark}" stroke="${C.woodDark}" stroke-width="${px(0.6)}"`));
    parts.push(label(0.16, (poster.minZ + poster.maxZ) / 2, '竖版海报', { fs: 9, color: C.sub, rot: 90 }));

    // 西墙：胡桃矮柜
    parts.push(rect(chest.minX, chest.minZ, chest.maxX, chest.maxZ, `fill="${C.wood}" stroke="${C.woodDark}" stroke-width="${px(1.1)}" rx="${px(2)}"`));
    parts.push(line(chest.minX + 0.02, (chest.minZ + chest.maxZ) / 2, chest.maxX - 0.02, (chest.minZ + chest.maxZ) / 2, `stroke="${C.woodDark}" stroke-width="${px(0.6)}"`));
    parts.push(circle(0.19, chest.minZ + 0.16, 0.045, `fill="${C.brass}" stroke="${C.woodDark}" stroke-width="${px(0.5)}"`));
    parts.push(label((chest.minX + chest.maxX) / 2 + 0.01, chest.maxZ - 0.22, '胡桃矮柜', { fs: 8.5, color: C.ink }));
    parts.push(label((chest.minX + chest.maxX) / 2 + 0.01, chest.maxZ - 0.10, '840×360', { fs: 7.5, color: C.sub }));

    // 西墙：黑铁展架
    parts.push(rect(shelf.minX, shelf.minZ, shelf.maxX, shelf.maxZ, `fill="${C.woodLight}" stroke="${C.metal}" stroke-width="${px(1.2)}" rx="${px(2)}"`));
    for (let i = 1; i < 5; i++) {
      const zz = shelf.minZ + (shelf.maxZ - shelf.minZ) * i / 5;
      parts.push(line(shelf.minX + 0.02, zz, shelf.maxX - 0.02, zz, `stroke="${C.metal}" stroke-width="${px(0.5)}" stroke-opacity="0.6"`));
    }
    parts.push(label((shelf.minX + shelf.maxX) / 2, (shelf.minZ + shelf.maxZ) / 2 - 0.08, '黑铁展架', { fs: 8.5, color: C.ink }));
    parts.push(label((shelf.minX + shelf.maxX) / 2, (shelf.minZ + shelf.maxZ) / 2 + 0.06, '980×360', { fs: 7.5, color: C.sub }));

    // 南墙：书桌 + 椅 + 大绿植
    parts.push(rect(desk.minX, desk.minZ, desk.maxX, desk.maxZ, `fill="${C.woodDark}" stroke="${C.woodDark}" stroke-width="${px(1.1)}" rx="${px(2)}"`));
    parts.push(label((desk.minX + desk.maxX) / 2, (desk.minZ + desk.maxZ) / 2, '书桌 1850×620', { fs: 10, color: C.paper, weight: 600 }));
    parts.push(circle((chair.minX + chair.maxX) / 2, (chair.minZ + chair.maxZ) / 2, 0.26, `fill="${C.fabricHoney}" stroke="${C.woodDark}" stroke-width="${px(0.9)}"`));
    parts.push(label((chair.minX + chair.maxX) / 2, (chair.minZ + chair.maxZ) / 2, '椅', { fs: 9, color: C.ink }));
    parts.push(circle(2.01, 4.04, 0.14, `fill="${C.plant}" fill-opacity="0.78" stroke="${C.plant}" stroke-width="${px(0.8)}"`));
    parts.push(label(2.01, 4.04, '绿植', { fs: 7.5, color: C.paper }));

    // 东墙衣柜（分体）
    parts.push(rect(wardrobe.minX, wardrobe.minZ, wardrobe.maxX, wardrobe.maxZ, `fill="${C.paper}" stroke="${C.woodDark}" stroke-width="${px(1.1)}" rx="${px(2)}"`));
    parts.push(line(wardrobe.minX, 3.435, wardrobe.maxX, 3.435, `stroke="${C.woodDark}" stroke-width="${px(0.9)}"`));
    parts.push(label((wardrobe.minX + wardrobe.maxX) / 2, 3.235, '次净衣 400', { fs: 7.5, color: C.ink, rot: 90 }));
    parts.push(label((wardrobe.minX + wardrobe.maxX) / 2, 3.89, '和洋衣柜 910', { fs: 8, color: C.ink, rot: 90 }));
    // V3.2 东墙衣柜不再藏推车，完整解放给 40cm 次净衣 + 91cm 和洋衣柜

    // 吊灯
    parts.push(circle(1.25, 2.65, 0.16, `fill="none" stroke="${C.brass}" stroke-width="${px(1)}" stroke-dasharray="${px(3)} ${px(2)}"`));
    parts.push(label(1.25, 2.65, '藤编吊灯', { fs: 8, color: C.sub }));

    // 懒人沙发（文字保持正向不倒置）
    const bb = (state.gamingMode === 'sofa' || state.gamingMode === 'gaming') ? beanbag.gaming : beanbag.hidden;
    const bbRot = (state.gamingMode === 'sofa' || state.gamingMode === 'gaming') ? -2.45 : -0.72;
    parts.push(`<g transform="translate(${u(bb.x)} ${u(bb.z)}) rotate(${(bbRot * 180 / Math.PI).toFixed(1)})">
      <rect x="${-u(0.38)}" y="${-u(0.41)}" width="${u(0.76)}" height="${u(0.82)}" rx="${u(0.18)}" fill="${C.fabricNavy}" stroke="${C.ink}" stroke-width="${px(0.9)}"/>
    </g>`);
    parts.push(label(bb.x, bb.z, '懒人沙发', { fs: 9, color: C.paper, weight: 600 }));

    // V3.2 包豪斯镀铬移动边几（三态：靠窗边几 / 贴床追剧 / 沙发开玩）
    const cartPosMap = {
      window: { x: 0.27, z: 0.66, rot: 90 },
      bed: { x: 1.24, z: 1.46, rot: 180 },
      sofa: { x: 0.88, z: 1.78, rot: 52 },
    };
    const cp = cartPosMap[state.gamingMode] || cartPosMap.window;
    parts.push(`<g transform="translate(${u(cp.x)} ${u(cp.z)}) rotate(${cp.rot})">
      <rect x="${-u(0.325)}" y="${-u(0.21)}" width="${u(0.65)}" height="${u(0.42)}" rx="${px(3)}" fill="${C.wood}" stroke="${C.woodDark}" stroke-width="${px(1)}"/>
      <rect x="${-u(0.30)}" y="${-u(0.16)}" width="${u(0.60)}" height="${u(0.035)}" fill="${C.metal}" stroke="${C.ink}" stroke-width="${px(0.6)}"/>
    </g>`);
    parts.push(label(cp.x, cp.z + 0.04, '移动边几', { fs: 7.5, color: C.ink, weight: 600 }));

    // 尺寸链
    parts.push(dimH(0, W, -0.96, 0, '2770'));
    parts.push(dimH(0, 1.85, D + 0.28, D, '1850'));
    parts.push(dimV(0, D, -0.44, 0, '4350'));
    parts.push(dimV(0.02, 1.37, -0.22, 0, '1350', { fs: 9 }));
    parts.push(dimV(1.30, 2.14, -0.22, 0, '840', { fs: 9 }));
    parts.push(dimV(2.22, 3.20, -0.22, 0, '980', { fs: 9 }));
    parts.push(dimV(3.035, 4.345, W + 0.28, W, '1310', { fs: 9 }));

    // 标题（位于飘窗上方干净留白区）
    const mountTxt = state.blindMount === 'inset' ? '百叶内嵌' : '百叶齐平';
    const modeTxt = state.gamingMode === 'bed' ? ' · 贴床追剧' : (state.gamingMode === 'sofa' ? ' · 沙发开玩' : '');
    parts.push(label(W / 2, -1.26, '平面布置图', { fs: 14, color: C.ink, weight: 700 }));
    parts.push(label(W / 2, -1.11, `净尺寸 2770×4350 · 方案${state.wallScheme} · ${mountTxt}${modeTxt}`, { fs: 9, color: C.sub }));

    svgEl.innerHTML = parts.join('');
  }

  function bindClicks() {
    const hit = [
      { el: svgEl.querySelectorAll('rect'), cam: null },
    ];
    // 简化：通过 data 属性绑定
    const map = [
      { sel: 'rect', cam: null },
    ];
    // 使用事件委托：点击 SVG 内元素，根据坐标判断
    svgEl.onclick = (ev) => {
      const pt = svgEl.createSVGPoint();
      pt.x = ev.clientX; pt.y = ev.clientY;
      const ctm = svgEl.getScreenCTM();
      if (!ctm) return;
      const p = pt.matrixTransform(ctm.inverse());
      const mx = p.x / S, mz = p.y / S;
      const targets = [
        { b: bed, cam: 'bay', name: '床' },
        { b: nightstand, cam: 'bay', name: '床头柜' },
        { b: chest, cam: 'westWall', name: '胡桃矮柜' },
        { b: shelf, cam: 'westWall', name: '黑铁展架' },
        { b: desk, cam: 'desk', name: '书桌' },
        { b: chair, cam: 'desk', name: '书桌椅' },
        { b: wardrobe, cam: 'door', name: '次净衣·和洋衣柜' },
      ];
      for (const t of targets) {
        if (mx >= t.b.minX && mx <= t.b.maxX && mz >= t.b.minZ && mz <= t.b.maxZ) {
          if (typeof onSelectFurniture === 'function') onSelectFurniture(t.cam, t.name);
          return;
        }
      }
    };
  }

  function render() {
    state.wallScheme = ctx.state.wallScheme || 'A';
    state.blindMount = ctx.state.blindMount || 'flush';
    state.blindDrop = ctx.state.blindDrop ?? 0.55;
    state.doorAngle = ctx.state.doorAngle ?? 0;
    state.gamingMode = ctx.state.gamingMode || 'hidden';
    buildSVG();
  }

  function show() { wrap.classList.add('is-active'); }
  function hide() { wrap.classList.remove('is-active'); }
  function setVisible(v) { wrap.classList.toggle('is-active', Boolean(v)); }
  function setPanelCollapsed(collapsed) {
    wrap.classList.toggle('is-panel-collapsed', Boolean(collapsed));
  }
  function destroy() {
    if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
  }

  const listeners = [
    ['wallScheme', render],
    ['blindMount', render],
    ['blindDrop', render],
    ['doorAngle', render],
    ['materialOverride', render],
    ['gamingMode', render],
  ];
  if (ctx.on) listeners.forEach(([e, fn]) => ctx.on(e, fn));

  render();
  bindClicks();

  return { el: wrap, render, show, hide, setVisible, setPanelCollapsed, destroy };
}
