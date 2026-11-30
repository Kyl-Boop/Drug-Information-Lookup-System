PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS drugs (
  approval_no         TEXT PRIMARY KEY,
  generic_name        TEXT NOT NULL,
  trade_name          TEXT NOT NULL DEFAULT '',
  dosage_form         TEXT NOT NULL DEFAULT '',
  spec                TEXT NOT NULL DEFAULT '',
  manufacturer        TEXT NOT NULL DEFAULT '',
  drug_type           TEXT NOT NULL DEFAULT '',
  is_otc              INTEGER NOT NULL DEFAULT 0,
  barcode             TEXT NOT NULL DEFAULT '',
  l1_summary          TEXT NOT NULL DEFAULT '',
  indications         TEXT NOT NULL DEFAULT '',
  usage_dosage        TEXT NOT NULL DEFAULT '',
  adverse_reactions   TEXT NOT NULL DEFAULT '',
  contraindications   TEXT NOT NULL DEFAULT '',
  precautions         TEXT NOT NULL DEFAULT '[]',
  special_populations TEXT NOT NULL DEFAULT '[]',
  warnings            TEXT NOT NULL DEFAULT '[]',
  ingredients         TEXT NOT NULL DEFAULT '[]',
  original_sections   TEXT NOT NULL DEFAULT '[]',
  keywords            TEXT NOT NULL DEFAULT '[]',
  storage             TEXT NOT NULL DEFAULT '',
  shelf_life          TEXT NOT NULL DEFAULT '',
  source_name         TEXT NOT NULL DEFAULT '',
  source_version      TEXT NOT NULL DEFAULT '',
  source_updated_at   TEXT NOT NULL DEFAULT '',
  popularity          INTEGER NOT NULL DEFAULT 0,
  status              TEXT NOT NULL DEFAULT 'active'
);

CREATE TABLE IF NOT EXISTS drug_aliases (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  approval_no TEXT NOT NULL,
  alias       TEXT NOT NULL,
  kind        TEXT NOT NULL DEFAULT 'name',
  pinyin      TEXT NOT NULL DEFAULT '',
  initials    TEXT NOT NULL DEFAULT '',
  FOREIGN KEY (approval_no) REFERENCES drugs(approval_no) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_alias_drug ON drug_aliases(approval_no);
CREATE INDEX IF NOT EXISTS idx_alias_text ON drug_aliases(alias);
CREATE INDEX IF NOT EXISTS idx_drug_barcode ON drugs(barcode);

CREATE TABLE IF NOT EXISTS interactions (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  ingredient_a TEXT NOT NULL,
  ingredient_b TEXT NOT NULL,
  severity     TEXT NOT NULL,
  title        TEXT NOT NULL,
  advice       TEXT NOT NULL,
  source       TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
