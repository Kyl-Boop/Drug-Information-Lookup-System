# 药明白 · 药物信息查询系统（MVP 演示）

[![CI](https://github.com/Kyl-Boop/Drug-Information-Lookup-System/actions/workflows/ci.yml/badge.svg)](https://github.com/Kyl-Boop/Drug-Information-Lookup-System/actions/workflows/ci.yml)

面向普通百姓的药品信息查询 H5 原型：搜索药品、查看“说人话”的说明书、扫码识药、药物相互作用自查。

> **项目进度**：功能清单与实现状态见 [docs/功能清单.md](docs/功能清单.md)（单一事实源，每次实现新功能同步更新）。

> **重要：本项目所有药品数据均为虚构占位内容。**
> 批准文号统一以 `DEMO-` 开头，说明书正文以 `【占位】` 标注，不对应任何真实药品、企业或批准文号，
> 不构成任何用药建议。

![首页](docs/screenshots/home.png)

## 功能范围（MVP）

- **搜索**：通用名 / 商品名 / 别名 / 症状关键词 / 全拼 / 拼音首字母，支持相关性排序与“匹配原因”提示
- **药品详情**：一句话说明、用法用量、禁忌、注意事项、不良反应、特殊人群、说明书原文（未改写）
- **扫码识药**：摄像头识别（支持 BarcodeDetector 的浏览器）+ 手动输入条码 + 演示条码一键体验
- **相互作用自查**：把当前药品与家庭常备药一起检查，按禁忌 / 严重 / 谨慎分级展示
- **基药目录**：2026 版 794 种，按化学药 / 中成药浏览、搜索，支持跳转官方原文
- **适老化**：字号三档（标准 / 大 / 特大）、高对比度模式，设置本地持久化
- **合规展示**：全链路免责声明、数据来源与版本、AI/演示数据标识位

## 技术栈

| 层 | 选型 | 说明 |
|---|---|---|
| H5 | Vue 3 + Vite + TypeScript | 移动优先，单列 34rem 容器，桌面端居中 |
| API | Fastify 5 + Node.js 原生 TypeScript | Node 24 直接运行 `.ts`，无需构建步骤 |
| 数据 | PostgreSQL 16 + pgvector | API 主库；SQLite 仅保留旧演示种子脚本 |
| 检索 | 内存索引 + 规则排序 | 数据量小；接真实数据后替换为 Elasticsearch |

## 目录结构

~~~
药物信息查询系统/
├── apps/
│   ├── api/                    # Fastify 接口服务
│   │   ├── data/               # 占位种子数据 + SQLite 文件
│   │   ├── scripts/seed.ts     # 重建数据库
│   │   └── src/
│   │       ├── db/             # schema.sql + 建库/播种
│   │       ├── domain/         # 类型、仓储、搜索排序
│   │       ├── routes/         # meta / drugs / interactions
│   │       └── server.ts
│   └── h5/                     # Vue 3 前端
│       └── src/
│           ├── api/            # 请求封装与 DTO
│           ├── components/     # 头部、搜索框、药品卡、相互作用自查、弹层
│           ├── composables/    # 字号 / 对比度偏好
│           ├── styles/         # 设计变量与全局样式
│           └── views/          # 首页 / 搜索 / 详情 / 扫码 / 关于
├── db/init/                    # PostgreSQL 初始化脚本（扩展）
├── db/migrations/              # 建表与字典迁移（schema_migrations）
├── data/                       # （预留）采集与清洗流水线
├── docs/
│   ├── 架构设计.md
│   ├── 数据库设计.md
│   ├── 开发环境.md
│   ├── 功能清单.md
│   └── screenshots/
├── compose.yaml                # PostgreSQL 16 + pgvector 本地环境
└── pnpm-workspace.yaml
~~~

## 快速开始

要求：Node.js ≥ 22.6（推荐 24）与 pnpm。

~~~bash
pnpm install
# 先在 WSL 里启动数据库（见下方“数据库”一节）
pnpm seed        # 迁移 + 演示数据 + 基药目录
pnpm dev         # 同时启动 API(8787) 与 H5(5173)
~~~

打开 <http://127.0.0.1:5173>。Vite 已把 `/api` 代理到 8787。

生产方式：

~~~bash
pnpm build       # 构建 H5 到 apps/h5/dist
pnpm start       # API 同时托管静态页面，访问 http://127.0.0.1:8787
~~~

### 数据库（PostgreSQL 16 + pgvector）

API 已切换到 PostgreSQL（`drugs` 兼容视图 + 仓储层）。环境写在 `compose.yaml`，SQLite 仅保留为旧演示脚本（`pnpm seed:sqlite`）。
需先在 WSL2 中安装 Docker Engine，完整步骤见 [docs/开发环境.md](docs/开发环境.md)。

~~~bash
cp .env.example .env
pnpm db:up       # 等价于 docker compose up -d db
pnpm db:migrate  # 建表 + 字典（可重复执行）
pnpm db:import-demo  # 导入 12 条演示数据
pnpm db:import-catalog  # 导入 2026 版基药目录 794 条
pnpm db:psql     # 进入 psql
~~~

常用命令：

| 命令 | 作用 |
|---|---|
| `pnpm dev` | 并行启动前后端开发服务 |
| `pnpm dev:api` | 只启动 API（`node --watch`） |
| `pnpm dev:h5` | 只启动 Vite |
| `pnpm seed` | 迁移 PostgreSQL 并导入演示数据 |
| `pnpm build` | 构建 H5 静态资源 |
| `pnpm start` | 生产模式启动（API + 静态站点） |
| `pnpm typecheck` | API 用 tsc、H5 用 vue-tsc 做类型检查 |
| `pnpm smoke` | 对已启动的 API 跑接口冒烟测试 |
| `pnpm db:up` | 启动 PostgreSQL 容器（需 Docker） |
| `pnpm db:down` | 停止数据库（保留数据卷） |
| `pnpm db:reset` | 删除数据卷并重建（会清空数据） |
| `pnpm db:psql` | 进入数据库容器执行 psql |
| `pnpm db:migrate` | 执行 db/migrations 下未应用的迁移 |
| `pnpm db:import-demo` | 把演示数据导入规范化表（可重复执行） |
| `pnpm db:import-catalog` | 导入国家基本药物目录（2026 版，794 条） |
| `pnpm db:import-nmpa` | 导入 NMPA 批准文号（需先准备 approvals.json） |
| `pnpm db:map-catalog` | 目录品种按通用名匹配到批准文号 |

## 持续集成

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) 在 push / PR 到 `main` 时运行两个 job：

| Job | 内容 |
|---|---|
| **Typecheck & Build** | `pnpm install --frozen-lockfile` → `pnpm typecheck` → `pnpm build`，并上传 `h5-dist` 产物 |
| **API Smoke** | 建库播种 → 启动 Fastify → 执行 `scripts/smoke.mjs` 的 9 项接口断言（健康检查、搜索、拼音、404、详情、条码、相互作用） |

本地复跑冒烟测试：

```bash
pnpm seed
pnpm dev:api      # 另开一个终端
pnpm smoke
```

## API 一览

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/meta` | 演示开关、热门关键词、统计、免责声明 |
| GET | `/api/drugs/search?q=&type=all\|otc\|rx&limit=` | 多路召回 + 排序 |
| GET | `/api/drugs` | 药品列表（扫码页演示用） |
| GET | `/api/drugs/:approvalNo` | 药品详情 |
| GET | `/api/drugs/by-barcode/:code` | 条码查询 |
| POST | `/api/interactions/check` | 相互作用检查，body：`{ "approvalNos": ["DEMO-OTC-0001", "DEMO-OTC-0003"] }` |

统一响应结构：

~~~json
{
  "code": 0,
  "data": {},
  "meta": {
    "demo": true,
    "disclaimer": "本系统为演示版本……",
    "serverTime": "2026-11-27T02:19:20.081Z"
  }
}
~~~

## 替换成真实数据要改什么

当前占位数据集中在 `apps/api/data/drugs.seed.json`，字段与 `apps/api/src/domain/types.ts` 一致。

1. **字段扩展**：真实说明书章节更多（药理毒理、药代动力学、执行标准、上市许可持有人等），
   在 `apps/api/src/db/schema.sql` 的 `original_sections` JSON 中直接扩展即可，无需改表结构。
2. **主键**：业务主键保持“批准文号”，不要用自增 ID 代替，否则同成分多厂家无法聚合。
3. **检索**：数据量超过约 10 万条后，把 `domain/search.ts` 换成 Elasticsearch/OpenSearch 实现，
   保留 `searchDrugs(q, options)` 的入参出参即可，路由层不用改。
4. **数据库**：把 `db/index.ts` 的 `DatabaseSync` 换成 PostgreSQL 连接池，仓储层接口不变。
5. **合规**：上线前必须办理《互联网药品信息服务资格证书》，并接入国家药监局核准的说明书数据。

## 演示数据长什么样

- 12 种虚构药品，覆盖 OTC 甲/乙、处方药、儿童剂型、外用剂型
- 每条包含 10 节说明书原文、6 类特殊人群、1~2 条安全提示
- 3 条相互作用规则，按成分（`示例成分A`~`H`）建立，用于演示“按成分而非商品名判断”的设计
- 条码为合法 EAN-13 校验位，可直接在扫码页手动输入

## 设计取舍

| 决策 | 原因 |
|---|---|
| H5 而非小程序 | MVP 验证成本最低，一套代码可被公众号/浏览器/WebView 复用，后续再包小程序 |
| SQLite 而非 PostgreSQL | 零运维、零原生依赖，单机即可跑通；数据访问已收敛在仓储层 |
| 内存检索而非 Elasticsearch | 演示数据只有 12 条，先把排序策略和召回通道跑通，再换引擎 |
| 模块化单体而非微服务 | 药品主数据强关联，拆服务会引入不必要的分布式复杂度 |
| 不接 AI 问答 | MVP 先保证“查得到、看得懂”，AI 的幻觉风险与审核成本留到 V2 |

## 已知限制 / 下一步

- [ ] 真实数据接入与说明书版本管理（`leaflet` 版本表、变更留痕）
- [ ] 登录、收藏、家庭药箱与用药提醒
- [ ] Elasticsearch 检索与同义词词典运营后台
- [ ] 相互作用数据按成分对批量导入，补充“未收录 ≠ 安全”的风险文案策略
- [ ] 生成式 AI 问答（RAG + 引用校验 + 硬编码拒答清单）
- [ ] 等保三级、隐私政策、账号注销与数据删除

更多设计说明见 [docs/架构设计.md](docs/架构设计.md)。

## 免责声明

本项目仅用于技术演示与产品原型验证，不是医疗器械，不提供诊断、处方或个体化用药建议。
如遇急症，请立即拨打 120。
