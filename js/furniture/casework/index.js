// 木作柜体与书桌区总入口 V3：导出 buildCasework(ctx) -> THREE.Group
// V3 生活化男大日杂：胡桃矮边柜 + 黑铁背光展示架（含手办龛）+ 书桌区 + 次净衣/和洋衣柜 + 床头柜
// 动态对象（gaming_rolling_cart / wardrobe_dock_curtain / shelf_led_strip / figure_led_strip / anime_figure_group）排除出静态合批

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { caseworkConfig } from '../../config/casework.js';
import { BookCollector } from './books.js';
import { buildTvUnit } from './tvUnit.js';
import { buildVintageChest, buildLadderShelf, buildCrateStack } from './westWallVintage.js';
import { buildDeskArea } from './deskArea.js';
import { buildWardrobe, buildNightstand } from './closetAndNightstand.js';

// 需要排除出静态合批的节点名（动态移动 / 滑动 / 独立发光 / 彩色手办）
const SKIP_MERGE_NAMES = new Set([
  'gaming_rolling_cart',
  'wardrobe_dock_curtain',
  'shelf_led_strip',
  'figure_led_strip',
  'anime_figure_group',
]);

// 判断节点或其任意祖先是否应跳过合批
function shouldSkipMerge(obj) {
  let cur = obj;
  while (cur) {
    if (cur.name && SKIP_MERGE_NAMES.has(cur.name)) return true;
    if (cur.userData && cur.userData.skipMerge === true) return true;
    cur = cur.parent;
  }
  return false;
}

// 跨子家具按共享材质二次合批静态网格，大幅压缩 draw calls（保持子 Group 结构、发光体、贴图平面与阴影属性不变）
function mergeStaticByMaterial(THREE, root) {
  root.updateMatrixWorld(true);
  const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map();

  root.traverse((obj) => {
    if (!obj.isMesh || obj.isInstancedMesh) return;
    const mat = obj.material;
    if (!mat || Array.isArray(mat) || !mat.isMaterial) return;

    // 动态节点 / 独立发光体 / 文字印章贴图平面 / 玻璃桶：跳过合批
    if (shouldSkipMerge(obj)) return;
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

  // 全局书本收集器（矮边柜 + 展示架 + 书桌 + 床头柜合批为 InstancedMesh）
  const bookCollector = new BookCollector(ctx);

  // 1. 可移动 27 寸带轮实木游戏支架推车（默认藏于东墙衣柜暗格，监听 gamingMode 滑出）
  root.add(buildTvUnit(ctx, caseworkConfig, bookCollector));

  // 2. 西墙中段：胡桃木推拉栅格门矮边柜 + 同木色黑铁细框背光高展示架（含手办龛）
  root.add(buildVintageChest(ctx, caseworkConfig, bookCollector));
  root.add(buildLadderShelf(ctx, caseworkConfig, bookCollector));
  // 3. 旧木箱堆叠已删除（保留空 Group 导出以防旧引用报错），z 3.28..3.73 留出书桌椅活动净空
  root.add(buildCrateStack(ctx, caseworkConfig, bookCollector));

  // 4. 南墙：实木书桌 + 桌面外设 + 墙面洞洞板/层板/万年历/黑框画 + 镀铬扶手椅
  root.add(buildDeskArea(ctx, caseworkConfig, bookCollector));

  // 5. 东墙南段：次净衣外套区 + 布帘推车车库 + 1.80m 和洋折衷衣柜
  root.add(buildWardrobe(ctx, caseworkConfig));

  // 6. 东墙床南侧：床头柜（随 1.35m 床北移）
  root.add(buildNightstand(ctx, caseworkConfig, bookCollector));

  // 提交全部实例化书本
  bookCollector.commit(root);

  // 跨家具二次合批同材质静态网格（动态推车/布帘/灯条/手办/透明玻璃/印章贴图平面保持独立）
  mergeStaticByMaterial(THREE, root);

  // 登记 2D 碰撞盒（矮边柜 / 展示架 / 书桌 / 衣柜 / 床头柜）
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
        id: 'chest',
        text: '胡桃矮边柜',
        position: [0.36, 1.12, 1.80],
      },
      {
        id: 'ladderShelf',
        text: '黑铁展示架 · 手办格',
        position: [0.36, 1.82, 2.79],
      },
      {
        id: 'desk',
        text: '书桌区',
        position: [0.92, 1.38, 4.02],
      },
      {
        id: 'wardrobe',
        text: '次净衣 · 和洋衣柜',
        position: [2.12, 1.52, 3.69],
      },
      {
        id: 'nightstand',
        text: '床头柜',
        position: [2.52, 0.68, 1.64],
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
