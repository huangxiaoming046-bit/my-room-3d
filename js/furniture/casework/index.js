// 木作柜体与书桌区总入口：导出 buildCasework(ctx) -> THREE.Group

import { caseworkConfig } from '../../config/casework.js';
import { BookCollector } from './books.js';
import { buildTvUnit } from './tvUnit.js';
import { buildBookshelf } from './bookshelf.js';
import { buildDeskArea } from './deskArea.js';
import { buildOshiire, buildNightstand } from './closetAndNightstand.js';

export function buildCasework(ctx) {
  const THREE = ctx.THREE;
  const root = new THREE.Group();
  root.name = 'casework_root';

  // 将配置挂到 ctx.config.casework 供 ui（2D 平面图等）使用
  if (ctx.config) {
    ctx.config.casework = caseworkConfig;
  }

  // 全局书本收集器（通顶书架 + 书桌 + 电视柜 + 床头柜合批为 2 个 InstancedMesh）
  const bookCollector = new BookCollector(ctx);

  // 1. 电视矮柜 + 43 寸电视 + 透明音箱/主机/手柄
  root.add(buildTvUnit(ctx, caseworkConfig, bookCollector));

  // 2. 西墙通顶书架 + 射灯锚点 + 书架杂货内容
  root.add(buildBookshelf(ctx, caseworkConfig, bookCollector));

  // 3. 实木书桌 + 桌面外设 + 墙面洞洞板/层板/万年历/黑框画 + 镀铬扶手椅
  root.add(buildDeskArea(ctx, caseworkConfig, bookCollector));

  // 4. 日式押入れ衣柜（半开露内部挂衣与收纳）
  root.add(buildOshiire(ctx, caseworkConfig));

  // 5. 床头柜
  root.add(buildNightstand(ctx, caseworkConfig, bookCollector));

  // 提交全部实例化书本
  bookCollector.commit(root);

  // 登记 2D 碰撞盒（防止漫游模式穿柜/穿桌/穿椅）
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
        id: 'bookshelf',
        text: '通顶书架',
        position: [0.42, 1.85, 2.58],
      },
      {
        id: 'desk',
        text: '实木书桌区',
        position: [0.92, 1.38, 4.02],
      },
      {
        id: 'oshiire',
        text: '日式押入れ衣柜',
        position: [2.12, 1.65, 3.69],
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
