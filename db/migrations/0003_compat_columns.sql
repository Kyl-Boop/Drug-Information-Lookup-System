-- 0003_compat_columns.sql
-- 兼容层需要的补充列：热度、L1 摘要、驾驶员人群

ALTER TABLE drug_product ADD COLUMN popularity integer NOT NULL DEFAULT 0;

ALTER TABLE leaflet ADD COLUMN summary_text text;
ALTER TABLE leaflet ADD COLUMN summary_status smallint NOT NULL DEFAULT 0
  CHECK (summary_status IN (0,1,2,3));

ALTER TABLE population_advice DROP CONSTRAINT population_advice_population_check;
ALTER TABLE population_advice ADD CONSTRAINT population_advice_population_check
  CHECK (population IN (1,2,3,4,5,6,7,8,9,10));

INSERT INTO section_dict (code, name, is_required, sort_no, description) VALUES
  ('population', '特殊人群用药', false, 95, '演示用通用人群段落')
ON CONFLICT (code) DO NOTHING;
