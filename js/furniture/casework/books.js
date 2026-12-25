// 书本 InstancedMesh 收集器：书脊 + 封面外壳（顶点色+实例色）+ 米白书页块，全屋书本仅 2 draw calls

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRoundedBox, applyBoxUV } from './helpers.js';

// 日杂复古书脊色板（暖旧质感、低饱和，避免荧光塑料感）
const VINTAGE_BOOK_PALETTE = [
  0xDDD3BF, // 旧米白
  0xC9B99B, // 牛皮米褐
  0x7A815A, // 橄榄绿
  0x59654B, // 深苔绿
  0x2B3A55, // 复古深海蓝
  0x4A5E73, // 灰雾蓝
  0x9C4F38, // 铁锈砖红
  0xB87344, // 焦糖陶土
  0xC99852, // 复古芥末黄
  0x4A433C, // 炭棕黑
  0x6D5A4B, // 胡桃褐
  0xA39E93, // 暖灰布面
  0x8C6B53, // 浅驼布面
  0x363A3D, // 深岩灰
  0xE3DAC8, // 宣纸白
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
  const coverThick = 0.14; // 占总厚度比例
  const spineThick = 0.09; // 占总进深比例

  const parts = [];
  // 书脊（+Z 面）
  const spine = createRoundedBox(1.0, 1.0, spineThick, 0.03, 1);
  spine.translate(0, 0, 0.5 - spineThick / 2);
  parts.push(spine);

  // 左封面（-X）
  const leftCover = createRoundedBox(coverThick, 1.0, 1.0, 0.025, 1);
  leftCover.translate(-0.5 + coverThick / 2, 0, 0);
  parts.push(leftCover);

  // 右封面（+X）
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

  // 在西墙书架层板上排一整排竖放书（书脊朝 +X 房间方向，偶有倾斜与横叠）
  addWestShelfRow({
    xBack = 0.03,
    xFront = 0.31,
    yBottom,
    zStart,
    zEnd,
    maxHeight = 0.28,
    minHeight = 0.18,
    rng,
    allowStack = true,
    allowLean = true,
  }) {
    let cursorZ = zStart + 0.008;
    const limitZ = zEnd - 0.012;
    let count = 0;

    while (cursorZ < limitZ - 0.025) {
      // 偶尔插入一小叠横放书（参考 5.png / 6.png）
      if (allowStack && count > 3 && cursorZ + 0.20 < limitZ && rng() < 0.14) {
        const stackW = 0.16 + rng() * 0.04;
        const stackCount = 3 + Math.floor(rng() * 3);
        let sy = yBottom;
        const stackCenterZ = cursorZ + stackW * 0.5 + 0.006;
        for (let k = 0; k < stackCount; k++) {
          const thick = 0.018 + rng() * 0.014;
          const bh = stackW - k * 0.006;
          const bd = 0.17 + rng() * 0.05;
          const xCenter = xFront - bd * 0.5 - rng() * 0.015;
          // 平躺：绕 X/Z 翻转，使厚度沿 Y、书脊朝 +X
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
        cursorZ += stackW + 0.018;
        count += stackCount;
        continue;
      }

      const w = 0.014 + rng() * 0.026; // 书厚 14-40mm
      if (cursorZ + w > limitZ) break;
      const h = minHeight + rng() * (maxHeight - minHeight);
      const d = Math.min(xFront - xBack - 0.01, 0.15 + rng() * 0.075);
      // 书脊略参差对齐在靠前位置
      const spineX = xFront - 0.008 - rng() * 0.026;
      const xCenter = spineX - d * 0.5;

      // 末尾留空时最后一本书稍微斜靠
      const remaining = limitZ - (cursorZ + w);
      if (allowLean && remaining < 0.065 && remaining > 0.032 && rng() < 0.7) {
        const tilt = 0.20 + rng() * 0.09; // 绕 X 轴倾倒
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
        break;
      }

      this.addBook({
        x: xCenter,
        y: yBottom + h * 0.5,
        z: cursorZ + w * 0.5,
        w,
        h,
        d,
        rotX: (rng() - 0.5) * 0.015,
        rotY: Math.PI * 0.5 + (rng() - 0.5) * 0.03,
        rotZ: 0,
        rng,
      });

      cursorZ += w + 0.0015 + rng() * 0.002;
      count++;
    }
  }

  // 在平面上添加一叠平放的书（用于书桌、床头柜等）
  addHorizontalStack({ x, yBottom, z, count = 3, baseLength = 0.24, baseDepth = 0.18, yaw = 0, rng }) {
    let sy = yBottom;
    for (let i = 0; i < count; i++) {
      const thick = 0.016 + rng() * 0.014;
      const len = baseLength * (1 - i * 0.06 - rng() * 0.04);
      const dep = baseDepth * (1 - i * 0.05 - rng() * 0.03);
      this.addBook({
        x: x + (rng() - 0.5) * 0.012,
        y: sy + thick * 0.5,
        z: z + (rng() - 0.5) * 0.012,
        w: thick,
        h: len,
        d: dep,
        rotX: 0,
        rotY: yaw + (rng() - 0.5) * 0.12,
        rotZ: Math.PI * 0.5,
        rng,
      });
      sy += thick + 0.0005;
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
