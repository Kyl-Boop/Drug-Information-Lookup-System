-- 仅在数据卷首次初始化时执行；重复执行需手动进入容器运行。
-- 与 docs/数据库设计.md 的 PostgreSQL 落地约定保持一致。

CREATE EXTENSION IF NOT EXISTS vector;      -- 说明书段落语义召回
CREATE EXTENSION IF NOT EXISTS pg_trgm;     -- 药名模糊匹配 / 拼写纠错
CREATE EXTENSION IF NOT EXISTS btree_gin;   -- 复合 GIN 索引

SELECT extname, extversion FROM pg_extension ORDER BY extname;
