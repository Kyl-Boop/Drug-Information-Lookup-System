-- 0005_interaction_title.sql
-- 相互作用需要可展示的标题（API 的 title 字段）

ALTER TABLE interaction ADD COLUMN title text;
