// 木作柜体与书桌区总入口 V2：导出 buildCasework(ctx) -> THREE.Group
// 已整体移除西墙通顶白书架（bookshelf）及 shelfPuck_*，改为 V2 昭和日杂错落成品组合与 1.80m 和洋衣柜

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { caseworkConfig } from '../../config/casework.js';
import { BookCollector } from './books.js';
import { buildTvUnit } from './tvUnit.js';
import { buildVintageChest, buildLadderShelf, buildCrateStack } from './westWallVintage.js';
import { buildDeskArea } from './deskArea.js';
import { buildWardrobe, buildNightstand } from './closetAndNightstand.js';

// 跨子家具按共享材质二次合批静态网格，大幅压缩 draw calls（保持子 Group 结构、发光体、贴图平面与阴影属性不变）
function mergeStaticByMaterial(THREE, root) {
  root.updateMatrixWorld(true);
  const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map();

  root.traverse((obj) => {
    if (!obj.isMesh || obj.isInstancedMesh) return;
    const mat = obj.material;
    if (!mat || Array.isArray(mat) || !mat.isMaterial) return;
    // 跳过独立发光体、文字印章贴图平面；玻璃按透明桶分开合并同样安全（保持 castShadow=false）
    if (
      obj.name === 'tv43_screen' ||
      obj.name === 'desk_lamp_strip' ||
      obj.name === 'crate_aomori_stamp' ||
      obj.name === 'crate_aomori_stamp_inner' ||
      obj.name.endsWith('_glass_fluted')
    ) {
      return;
    }

    const matKey = mat.uuid;
    if (!buckets.has(matKey)) {
      buckets.set(matKey, {
        mat,
        name: mat.name || matKey.slice(0, 8),
        castShadow: obj.castShadow,
        receiveShadow: obj.receiveShadow,
        geos: [],
        sources: [],
      });
    }
    const bucket = buckets.get(matKey);
    bucket.castShadow = bucket.castShadow || obj.castShadow;
    bucket.receiveShadow = bucket.receiveShadow || obj.receiveShadow;

    const g = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
    const relM = new THREE.Matrix4().multiplyMatrices(rootInv, obj.matrixWorld);
    g.applyMatrix4(relM);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      const count = g.attributes.position.count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    for (const attr of Object.keys(g.attributes)) {
      if (attr !== 'position' && attr !== 'normal' && attr !== 'uv') {
        g.deleteAttribute(attr);
      }
    }
    g.clearGroups();
    bucket.geos.push(g);
    bucket.sources.push(obj);
  });

  // 先挂载合并后的网格，再只移除实际成功合批的源网格
  const mergedGroup = new THREE.Group();
  mergedGroup.name = 'casework_merged_static';
  for (const bucket of buckets.values()) {
    if (bucket.geos.length <= 1) {
      for (const g of bucket.geos) g.dispose();
      continue;
    }
    const merged = mergeGeometries(bucket.geos, false);
    for (const g of bucket.geos) g.dispose();
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, bucket.mat);
    mesh.name = `casework_batch_${bucket.name}`;
    mesh.castShadow = bucket.castShadow;
    mesh.receiveShadow = bucket.receiveShadow;
    mergedGroup.add(mesh);
    for (const obj of bucket.sources) {
      if (obj.parent) obj.parent.remove(obj);
      if (obj.geometry) obj.geometry.dispose();
    }
  }

  root.add(mergedGroup);
}

export function buildCasework(ctx) {
  const THREE = ctx.THREE;
  const root = new THREE.Group();
  root.name = 'casework_root';

  // 将配置挂到 ctx.config.casework 供 ui（2D 平面图等）使用
  if (ctx.config) {
    ctx.config.casework = caseworkConfig;
  }

  // 全局书本收集器（斗柜 + 梯形层架 + 木箱 + 书桌 + 电视柜 + 床头柜合批为 2 个 InstancedMesh）
  const bookCollector = new BookCollector(ctx);

  // 1. 西墙北段：电视矮柜 + 43 寸电视 + 透明音箱/主机/手柄（保留 V1）
  root.add(buildTvUnit(ctx, caseworkConfig, bookCollector));

  // 2. 西墙中段：V2 三件高低错落日式成品家具（长押以下生活，长押以上留白）
  root.add(buildVintageChest(ctx, caseworkConfig, bookCollector));
  root.add(buildLadderShelf(ctx, caseworkConfig, bookCollector));
  root.add(buildCrateStack(ctx, caseworkConfig, bookCollector));

  // 3. 南墙：实木书桌 + 桌面外设 + 墙面洞洞板/层板/万年历/黑框画 + 镀铬扶手椅（保留 V1）
  root.add(buildDeskArea(ctx, caseworkConfig, bookCollector));

  // 4. 东墙南段：V2 1.80m 和洋折衷衣柜（下 2 抽屉 + 上 2 扇和纸襖，南扇半开露内）
  root.add(buildWardrobe(ctx, caseworkConfig));

  // 5. 东墙床南侧：床头柜（保留 V1）
  root.add(buildNightstand(ctx, caseworkConfig, bookCollector));

  // 提交全部实例化书本
  bookCollector.commit(root);

  // 跨家具二次合批同材质静态网格（保持透明玻璃/发光体/印章贴图平面独立）
  mergeStaticByMaterial(THREE, root);

  // 登记 2D 碰撞盒（已删除 bookshelf，新增斗柜 / 梯形层架 / 木箱，更新衣柜）
  if (typeof ctx.addCollider === 'function') {
    for (const item of caseworkConfig.items) {
      if (!item.collider) continue;
      ctx.addCollider({
        minX: item.minX,
        maxX: item.maxX,
        minZ: item.minZ,
        maxZ: item.maxZ,
        name: item.name,
      });
    }
  }

  // 登记主要家具 3D 标注
  if (typeof ctx.addLabel === 'function') {
    const labels = [
      {
        id: 'tvUnit',
        text: '电视矮柜 · 43" TV',
        position: [0.22, 1.62, 0.72],
      },
      {
        id: 'chest',
        text: '中古斗柜',
        position: [0.36, 1.12, 1.83],
      },
      {
        id: 'ladderShelf',
        text: '梯形细柱层架',
        position: [0.36, 1.82, 2.62],
      },
      {
        id: 'crateStack',
        text: '木箱 · 真空管收音机',
        position: [0.36, 0.88, 3.36],
      },
      {
        id: 'desk',
        text: '实木书桌区',
        position: [0.92, 1.38, 4.02],
      },
      {
        id: 'wardrobe',
        text: '和洋折衷衣柜',
        position: [2.12, 1.52, 3.69],
      },
      {
        id: 'nightstand',
        text: '床头柜',
        position: [2.52, 0.68, 1.82],
      },
    ];
    for (const lb of labels) {
      ctx.addLabel(lb);
    }
  }

  if (ctx.scene) {
    ctx.scene.add(root);
  }

  return root;
}

export { caseworkConfig };
export default buildCasework;
