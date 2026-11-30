-- 0006_catalog.sql
-- 国家基本药物目录：品种级目录 + 到药品的映射表

CREATE TABLE catalog_entry (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  catalog_type  smallint NOT NULL DEFAULT 1 CHECK (catalog_type IN (1,2,3)), -- 1 基药 2 医保 3 其他
  catalog_year  smallint NOT NULL,
  part          smallint NOT NULL CHECK (part IN (1,2,3)), -- 1 化学药和生物制品 2 中成药 3 中药饮片
  item_no       integer,
  name_cn       text NOT NULL,
  name_en       text,
  function_name text,
  dosage_text   text,
  remark        text,
  category_path text,
  source_id     bigint REFERENCES data_source(id),
  created_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_catalog_item UNIQUE (catalog_type, catalog_year, part, item_no)
);
CREATE INDEX idx_catalog_entry_part ON catalog_entry (catalog_type, catalog_year, part);
CREATE INDEX idx_catalog_entry_name_trgm ON catalog_entry USING gin (name_cn gin_trgm_ops);
COMMENT ON TABLE catalog_entry IS '目录品种级清单（基药/医保），不含厂家与批准文号';

CREATE TABLE catalog_drug_map (
  id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  catalog_entry_id  bigint NOT NULL REFERENCES catalog_entry(id) ON DELETE CASCADE,
  drug_generic_id   bigint REFERENCES drug_generic(id),
  drug_product_id   bigint REFERENCES drug_product(id),
  confidence        numeric(4,3) CHECK (confidence >= 0 AND confidence <= 1),
  mapped_by         text,
  mapped_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_catalog_map_target CHECK (drug_generic_id IS NOT NULL OR drug_product_id IS NOT NULL)
);
CREATE UNIQUE INDEX uq_catalog_map_product ON catalog_drug_map (catalog_entry_id, drug_product_id)
  WHERE drug_product_id IS NOT NULL;
CREATE INDEX idx_catalog_map_entry ON catalog_drug_map (catalog_entry_id);
COMMENT ON TABLE catalog_drug_map IS '目录品种到通用名/批准文号的映射，供检索与覆盖统计';
