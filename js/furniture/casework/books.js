// 书本 InstancedMesh 收集器：书脊 + 封面外壳（顶点色+实例色）+ 暖旧书页块，全屋书本仅 2 draw calls

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRoundedBox, applyBoxUV } from './helpers.js';

// V2 昭和旧书脊色板（严格按 §4.3：赭、墨绿、藏青、旧米、砖红及低饱和老布面；无纯白与高饱和）
const VINTAGE_BOOK_PALETTE = [
  0x9A6A3A, // 赭褐
  0x3E4A3A, // 墨绿
  0x2B3448, // 藏青
  0xD9CCB0, // 旧米宣纸
  0x8E3E2C, // 褪色砖红
  0xB69E7C, // 旧牛皮米
  0x5C644D, // 古苔橄榄
  0x4A5463, // 蓝染灰
  0x7A573B, // 胡桃旧布
  0x665B50, // 暗亚麻灰
  0xB5884E, // 复古芥末赭
  0x3D3732, // 炭墨褐
  0xC4B395, // 泛黄纸封
];

function ensureWhiteVertexColors(THREE, geo) {
  const count = geo.attributes.position.count;
  const colors = new Float32Array(count * 3);
  colors.fill(1.0);
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

// 构造单位尺寸 1×1×1 的书壳几何（书脊在 +Z，左右封面夹住中间书页槽）
function createUnitBookCoverGeometry(ctx) {
  const THREE = ctx.THREE;
  const coverThick = 0.14;
  const spineThick = 0.09;

  const parts = [];
  const spine = createRoundedBox(1.0, 1.0, spineThick, 0.03, 1);
  spine.translate(0, 0, 0.5 - spineThick / 2);
  parts.push(spine);

  const leftCover = createRoundedBox(coverThick, 1.0, 1.0, 0.025, 1);
  leftCover.translate(-0.5 + coverThick / 2, 0, 0);
  parts.push(leftCover);

  const rightCover = createRoundedBox(coverThick, 1.0, 1.0, 0.025, 1);
  rightCover.translate(0.5 - coverThick / 2, 0, 0);
  parts.push(rightCover);

  const normalized = parts.map((g) => {
    const ng = g.index ? g.toNonIndexed() : g;
    if (!ng.attributes.normal) ng.computeVertexNormals();
    if (!ng.attributes.uv) {
      applyBoxUV(ctx, ng, { grain: 'y', scale: 0.25 });
    }
    return ng;
  });

  const merged = mergeGeometries(normalized, false);
  for (const g of normalized) g.dispose();
  ensureWhiteVertexColors(THREE, merged);
  return merged;
}

// 单位尺寸内缩书页块（略小于书壳，露出书壳上下前缘倒角）
function createUnitBookPagesGeometry(ctx) {
  const pages = createRoundedBox(0.74, 0.94, 0.91, 0.015, 1);
  pages.translate(0, 0, -0.025);
  const ng = pages.index ? pages.toNonIndexed() : pages;
  pages.dispose();
  if (!ng.attributes.normal) ng.computeVertexNormals();
  applyBoxUV(ctx, ng, { grain: 'y', scale: 0.25 });
  return ng;
}

export class BookCollector {
  constructor(ctx) {
    this.ctx = ctx;
    this.THREE = ctx.THREE;
    this.entries = [];
  }

  // 添加单本书（本地坐标：w=厚度, h=书高, d=书深, 书脊默认朝 +Z；rotY=PI/2 时书脊朝 +X）
  addBook({ x, y, z, w, h, d, rotX = 0, rotY = 0, rotZ = 0, color = null, rng = null }) {
    const col = color !== null
      ? color
      : VINTAGE_BOOK_PALETTE[Math.floor((rng ? rng() : Math.random()) * VINTAGE_BOOK_PALETTE.length)];
    this.entries.push({ x, y, z, w, h, d, rotX, rotY, rotZ, color: col });
  }

  // 在西墙层板上排一排竖放旧书（书脊朝 +X 房间方向）
  addWestShelfRow({
    xBack = 0.04,
    xFront = 0.31,
    yBottom,
    zStart,
    zEnd,
    maxHeight = 0.26,
    minHeight = 0.17,
    rng,
    allowStack = false,
    allowLean = true,
    maxCount = 999,
  }) {
    let cursorZ = zStart + 0.006;
    const limitZ = zEnd - 0.008;
    let count = 0;

    while (cursorZ < limitZ - 0.020 && count < maxCount) {
      if (allowStack && count > 3 && cursorZ + 0.20 < limitZ && rng() < 0.14) {
        const stackW = 0.16 + rng() * 0.04;
        const stackCount = 3 + Math.floor(rng() * 2);
        let sy = yBottom;
        const stackCenterZ = cursorZ + stackW * 0.5 + 0.006;
        for (let k = 0; k < stackCount; k++) {
          const thick = 0.017 + rng() * 0.012;
          const bh = stackW - k * 0.006;
          const bd = Math.min(xFront - xBack - 0.02, 0.16 + rng() * 0.04);
          const xCenter = xFront - bd * 0.5 - rng() * 0.012;
          this.addBook({
            x: xCenter,
            y: sy + thick * 0.5,
            z: stackCenterZ + (rng() - 0.5) * 0.008,
            w: thick,
            h: bh,
            d: bd,
            rotX: 0,
            rotY: Math.PI * 0.5 + (rng() - 0.5) * 0.06,
            rotZ: Math.PI * 0.5,
            rng,
          });
          sy += thick + 0.0005;
        }
        cursorZ += stackW + 0.016;
        count += stackCount;
        continue;
      }

      const w = 0.013 + rng() * 0.021; // 13-34mm，确保一排可放 ~22 本
      if (cursorZ + w > limitZ) break;
      const h = minHeight + rng() * (maxHeight - minHeight);
      const d = Math.min(xFront - xBack - 0.015, 0.145 + rng() * 0.055);
      const spineX = xFront - 0.012 - rng() * 0.022;
      const xCenter = spineX - d * 0.5;

      const remaining = limitZ - (cursorZ + w);
      if (allowLean && remaining < 0.055 && remaining > 0.028 && rng() < 0.65) {
        const tilt = 0.18 + rng() * 0.08;
        this.addBook({
          x: xCenter,
          y: yBottom + (h * 0.5) * Math.cos(tilt) + (w * 0.5) * Math.sin(tilt),
          z: cursorZ + w * 0.5 + (h * 0.5) * Math.sin(tilt),
          w,
          h,
          d,
          rotX: tilt,
          rotY: Math.PI * 0.5,
          rotZ: 0,
          rng,
        });
        count++;
        break;
      }

      this.addBook({
        x: xCenter,
        y: yBottom + h * 0.5,
        z: cursorZ + w * 0.5,
        w,
        h,
        d,
        rotX: (rng() - 0.5) * 0.014,
        rotY: Math.PI * 0.5 + (rng() - 0.5) * 0.03,
        rotZ: 0,
        rng,
      });

      cursorZ += w + 0.0012 + rng() * 0.0018;
      count++;
    }
    return cursorZ;
  }

  // 在平面上添加一叠平放的书（返回叠顶精确 Y）
  addHorizontalStack({
    x,
    yBottom,
    z,
    count = 3,
    baseLength = 0.24,
    baseDepth = 0.18,
    yaw = 0,
    rng,
    exactTotalHeight = null,
  }) {
    let sy = yBottom;
    for (let i = 0; i < count; i++) {
      const thick = exactTotalHeight !== null
        ? exactTotalHeight / count
        : 0.016 + rng() * 0.014;
      const len = baseLength * (1 - i * 0.06 - (rng ? rng() * 0.03 : 0));
      const dep = baseDepth * (1 - i * 0.05 - (rng ? rng() * 0.02 : 0));
      this.addBook({
        x: x + (rng ? (rng() - 0.5) * 0.008 : 0),
        y: sy + thick * 0.5,
        z: z + (rng ? (rng() - 0.5) * 0.008 : 0),
        w: thick,
        h: len,
        d: dep,
        rotX: 0,
        rotY: yaw + (rng ? (rng() - 0.5) * 0.09 : 0),
        rotZ: Math.PI * 0.5,
        rng,
      });
      sy += thick + 0.0002;
    }
    return sy;
  }

  // 提交为 2 个 InstancedMesh（封面 + 书页）
  commit(parentGroup) {
    const count = this.entries.length;
    if (!count) return [];

    const THREE = this.THREE;
    const coverGeo = createUnitBookCoverGeometry(this.ctx);
    const pagesGeo = createUnitBookPagesGeometry(this.ctx);

    const coverMat = this.ctx.mat('book_cover');
    const pagesMat = this.ctx.mat('washi_paper');

    const coversMesh = new THREE.InstancedMesh(coverGeo, coverMat, count);
    const pagesMesh = new THREE.InstancedMesh(pagesGeo, pagesMat, count);
    coversMesh.name = 'casework_books_covers';
    pagesMesh.name = 'casework_books_pages';

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const b = this.entries[i];
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(b.rotX, b.rotY, b.rotZ);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.updateMatrix();
      coversMesh.setMatrixAt(i, dummy.matrix);
      pagesMesh.setMatrixAt(i, dummy.matrix);

      color.setHex(b.color);
      coversMesh.setColorAt(i, color);
    }

    coversMesh.instanceMatrix.needsUpdate = true;
    pagesMesh.instanceMatrix.needsUpdate = true;
    if (coversMesh.instanceColor) coversMesh.instanceColor.needsUpdate = true;

    if (typeof this.ctx.shadow === 'function') {
      this.ctx.shadow(coversMesh);
      this.ctx.shadow(pagesMesh);
    } else {
      coversMesh.castShadow = true;
      coversMesh.receiveShadow = true;
      pagesMesh.castShadow = true;
      pagesMesh.receiveShadow = true;
    }

    parentGroup.add(coversMesh);
    parentGroup.add(pagesMesh);
    return [coversMesh, pagesMesh];
  }
}
