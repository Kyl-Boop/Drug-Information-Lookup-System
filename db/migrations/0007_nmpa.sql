-- 0007_nmpa.sql
-- NMPA 批准文号数据与目录映射

CREATE TABLE nmpa_drug (
  approval_no   text PRIMARY KEY,
  drug_name     text NOT NULL,
  dosage_form   text,
  spec          text,
  manufacturer  text,
  approval_date date,
  status        text,
  source_id     bigint REFERENCES data_source(id),
  fetched_at    timestamptz NOT NULL DEFAULT now(),
  raw           jsonb
);
CREATE INDEX idx_nmpa_drug_name_trgm ON nmpa_drug USING gin (drug_name gin_trgm_ops);
CREATE INDEX idx_nmpa_drug_manufacturer ON nmpa_drug (manufacturer);
COMMENT ON TABLE nmpa_drug IS 'NMPA 批准文号数据（采集/导入），一条批准文号一行';

ALTER TABLE catalog_drug_map ADD COLUMN nmpa_approval_no text REFERENCES nmpa_drug(approval_no);
ALTER TABLE catalog_drug_map DROP CONSTRAINT chk_catalog_map_target;
ALTER TABLE catalog_drug_map ADD CONSTRAINT chk_catalog_map_target
  CHECK (drug_generic_id IS NOT NULL OR drug_product_id IS NOT NULL OR nmpa_approval_no IS NOT NULL);
CREATE UNIQUE INDEX uq_catalog_map_nmpa ON catalog_drug_map (catalog_entry_id, nmpa_approval_no)
  WHERE nmpa_approval_no IS NOT NULL;
CREATE INDEX idx_catalog_map_nmpa ON catalog_drug_map (nmpa_approval_no);
