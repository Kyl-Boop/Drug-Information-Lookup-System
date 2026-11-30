-- 0001_init.sql
-- P0 数据模型：17 张业务表 + 迁移记录表
-- 约定：
--   * 主键统一 bigint GENERATED ALWAYS AS IDENTITY
--   * 枚举用 smallint + CHECK，取值见列注释，便于后续扩展
--   * 时间统一 timestamptz
--   * 说明书只追加不覆盖；安全信息必须能挂到 leaflet_section

CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS btree_gin;

-- ---------------------------------------------------------------
-- 字典
-- ---------------------------------------------------------------

CREATE TABLE dosage_form (
  id           smallint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code         text NOT NULL UNIQUE,
  name         text NOT NULL UNIQUE,
  is_injection boolean NOT NULL DEFAULT false,
  sort_no      integer NOT NULL DEFAULT 0
);
COMMENT ON TABLE dosage_form IS '剂型字典';

CREATE TABLE section_dict (
  code        text PRIMARY KEY,
  name        text NOT NULL,
  is_required boolean NOT NULL DEFAULT false,
  sort_no     integer NOT NULL DEFAULT 0,
  description text
);
COMMENT ON TABLE section_dict IS '说明书章节字典（约 25 类）';

-- ---------------------------------------------------------------
-- 来源与主数据
-- ---------------------------------------------------------------

CREATE TABLE data_source (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name         text NOT NULL,
  source_type  smallint NOT NULL CHECK (source_type IN (1,2,3,4)), -- 1 官方 2 授权 3 人工 4 衍生
  url          text,
  license_note text,
  fetched_at   timestamptz,
  checksum     text,
  snapshot_path text,
  created_at   timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE data_source IS '数据来源登记：URL、授权说明、抓取时间、快照哈希';

CREATE TABLE manufacturer (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name        text NOT NULL,
  short_name  text,
  credit_code text UNIQUE,
  license_no  text,
  province    text,
  city        text,
  address     text,
  status      smallint NOT NULL DEFAULT 1 CHECK (status IN (1,2)), -- 1 在业 2 注销
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_manufacturer_name_trgm ON manufacturer USING gin (name gin_trgm_ops);
COMMENT ON TABLE manufacturer IS '生产企业';

CREATE TABLE ingredient (
  id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  inn_cn            text NOT NULL,
  inn_en            text,
  cas_no            text UNIQUE,
  molecular_formula text,
  atc_code          text,
  is_herbal         boolean NOT NULL DEFAULT false,
  status            smallint NOT NULL DEFAULT 1 CHECK (status IN (1,2)),
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_ingredient_inn_cn ON ingredient (lower(inn_cn));
COMMENT ON TABLE ingredient IS '成分（INN）归一表，相互作用与重复用药的基础';

CREATE TABLE drug_generic (
  id                    bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  generic_name          text NOT NULL,
  generic_name_en       text,
  atc_code              text,
  dosage_form_id        smallint REFERENCES dosage_form(id),
  therapeutic_class_id  bigint, -- 预留：therapeutic_class（P1）
  ingredient_signature  text,   -- 成分组合哈希，用于同成分聚合
  is_compound           boolean NOT NULL DEFAULT false,
  status                smallint NOT NULL DEFAULT 1 CHECK (status IN (1,2)),
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_drug_generic_name_form UNIQUE (generic_name, dosage_form_id)
);
COMMENT ON TABLE drug_generic IS '通用名 + 剂型聚合层，用于同成分不同厂家';

CREATE TABLE drug_product (
  id                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  approval_no        text NOT NULL UNIQUE,
  generic_id         bigint NOT NULL REFERENCES drug_generic(id),
  trade_name         text,
  dosage_form_id     smallint REFERENCES dosage_form(id),
  spec               text,
  manufacturer_id    bigint REFERENCES manufacturer(id),
  drug_class         smallint NOT NULL DEFAULT 1 CHECK (drug_class IN (1,2,3)), -- 1 化学药 2 中药 3 生物制品
  rx_type            smallint NOT NULL DEFAULT 1 CHECK (rx_type IN (1,2,3)),    -- 1 处方药 2 OTC甲 3 OTC乙
  special_management smallint[] NOT NULL DEFAULT '{}', -- 1 麻醉 2 精神 3 毒性 4 放射 5 兴奋剂 6 易制毒
  is_essential       boolean NOT NULL DEFAULT false,
  insurance_level    smallint CHECK (insurance_level IN (1,2,3,4)), -- 1 甲 2 乙 3 丙 4 自费
  insurance_code     text,
  shelf_life_months  integer,
  storage            text,
  approval_date      date,
  first_marketed_on  date,
  status             smallint NOT NULL DEFAULT 1 CHECK (status IN (1,2,3,4)), -- 1 在产 2 停产 3 注销 4 撤销
  source_id          bigint REFERENCES data_source(id),
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_drug_product_generic ON drug_product (generic_id);
CREATE INDEX idx_drug_product_manufacturer ON drug_product (manufacturer_id);
CREATE INDEX idx_drug_product_status_rx ON drug_product (status, rx_type);
CREATE INDEX idx_drug_product_trade_trgm ON drug_product USING gin (trade_name gin_trgm_ops);
COMMENT ON TABLE drug_product IS '批准文号级最小销售单元（业务主表）';

CREATE TABLE drug_generic_ingredient (
  generic_id    bigint NOT NULL REFERENCES drug_generic(id) ON DELETE CASCADE,
  ingredient_id bigint NOT NULL REFERENCES ingredient(id),
  strength      numeric(12,4),
  unit          text,
  is_active     boolean NOT NULL DEFAULT true,
  PRIMARY KEY (generic_id, ingredient_id)
);
COMMENT ON TABLE drug_generic_ingredient IS '通用名与成分的多对多关系（复方制剂）';

CREATE TABLE drug_alias (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  drug_id    bigint NOT NULL REFERENCES drug_product(id) ON DELETE CASCADE,
  alias      text NOT NULL,
  alias_type smallint NOT NULL DEFAULT 1 CHECK (alias_type IN (1,2,3,4,5,6)), -- 1 通用名 2 商品名 3 俗称 4 英文 5 错拼 6 关键词
  pinyin     text,
  initials   text,
  weight     integer NOT NULL DEFAULT 100,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_drug_alias UNIQUE (drug_id, alias, alias_type)
);
CREATE INDEX idx_drug_alias_lower ON drug_alias (lower(alias));
CREATE INDEX idx_drug_alias_pinyin ON drug_alias (pinyin);
CREATE INDEX idx_drug_alias_initials ON drug_alias (initials);
CREATE INDEX idx_drug_alias_trgm ON drug_alias USING gin (alias gin_trgm_ops);
COMMENT ON TABLE drug_alias IS '商品名/俗称/英文/错拼，搜索召回的关键';

CREATE TABLE drug_package (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  drug_id      bigint NOT NULL REFERENCES drug_product(id) ON DELETE CASCADE,
  package_spec text,
  barcode      text,
  unit         text,
  is_current   boolean NOT NULL DEFAULT true,
  source_id    bigint REFERENCES data_source(id),
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_drug_package_barcode ON drug_package (barcode);
CREATE INDEX idx_drug_package_drug ON drug_package (drug_id);
COMMENT ON TABLE drug_package IS '包装规格与条码：一药多包装，条码挂这里';

-- ---------------------------------------------------------------
-- 说明书
-- ---------------------------------------------------------------

CREATE TABLE leaflet (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  drug_id        bigint NOT NULL REFERENCES drug_product(id) ON DELETE CASCADE,
  version_no     text NOT NULL,
  approved_on    date,
  source_id      bigint REFERENCES data_source(id),
  source_url     text,
  pdf_asset_id   bigint,
  checksum       char(64),
  status         smallint NOT NULL DEFAULT 1 CHECK (status IN (1,2,3,4)), -- 1 草稿 2 审核中 3 已发布 4 已归档
  effective_from date,
  superseded_by  bigint REFERENCES leaflet(id),
  created_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_leaflet_version UNIQUE (drug_id, version_no)
);
CREATE INDEX idx_leaflet_drug_status ON leaflet (drug_id, status);
CREATE UNIQUE INDEX uq_leaflet_published ON leaflet (drug_id) WHERE status = 3;
COMMENT ON TABLE leaflet IS '说明书版本：只追加不覆盖，旧版用 superseded_by 串起';

CREATE TABLE leaflet_section (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  leaflet_id   bigint NOT NULL REFERENCES leaflet(id) ON DELETE CASCADE,
  section_code text NOT NULL REFERENCES section_dict(code),
  title        text NOT NULL,
  raw_text     text NOT NULL,
  plain_text   text,
  plain_status smallint NOT NULL DEFAULT 0 CHECK (plain_status IN (0,1,2,3)), -- 0 未生成 1 待审 2 已审 3 不适用
  sort_no      integer NOT NULL DEFAULT 0,
  CONSTRAINT uq_leaflet_section UNIQUE (leaflet_id, section_code)
);
CREATE INDEX idx_leaflet_section_leaflet ON leaflet_section (leaflet_id);
COMMENT ON TABLE leaflet_section IS '说明书章节：raw_text 原文不改一字，plain_text 为通俗化文案';

-- ---------------------------------------------------------------
-- 用药安全
-- ---------------------------------------------------------------

CREATE TABLE contraindication (
  id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  drug_id           bigint REFERENCES drug_product(id) ON DELETE CASCADE,
  scope             smallint NOT NULL DEFAULT 1 CHECK (scope IN (1,2)), -- 1 药品 2 成分
  ingredient_id     bigint REFERENCES ingredient(id),
  type              smallint NOT NULL DEFAULT 1 CHECK (type IN (1,2,3,4,5,6,7)), -- 1 疾病 2 人群 3 过敏 4 成分 5 药物 6 食物 7 检查指标
  condition_code    text,
  condition_text    text NOT NULL,
  level             smallint NOT NULL DEFAULT 1 CHECK (level IN (1,2)), -- 1 绝对禁忌 2 相对禁忌
  text              text,
  source_section_id bigint REFERENCES leaflet_section(id),
  review_status     smallint NOT NULL DEFAULT 0 CHECK (review_status IN (0,1,2,3)),
  sort_no           integer NOT NULL DEFAULT 0,
  CONSTRAINT chk_contraindication_owner CHECK (
    (scope = 1 AND drug_id IS NOT NULL) OR (scope = 2 AND ingredient_id IS NOT NULL)
  )
);
CREATE INDEX idx_contraindication_drug ON contraindication (drug_id);
CREATE INDEX idx_contraindication_ingredient ON contraindication (ingredient_id);
COMMENT ON TABLE contraindication IS '禁忌：必须挂药品或成分，并尽量溯源到说明书章节';

CREATE TABLE warning (
  id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  drug_id           bigint NOT NULL REFERENCES drug_product(id) ON DELETE CASCADE,
  warning_type      smallint NOT NULL DEFAULT 2 CHECK (warning_type IN (1,2,3,4,5,6,7)), -- 1 黑框 2 一般 3 驾驶 4 酒精 5 儿童 6 老年 7 妊娠
  level             smallint NOT NULL DEFAULT 2 CHECK (level IN (1,2,3)), -- 1 危险 2 警告 3 提示
  title             text NOT NULL,
  text              text NOT NULL,
  source_section_id bigint REFERENCES leaflet_section(id),
  published_at      timestamptz,
  review_status     smallint NOT NULL DEFAULT 0 CHECK (review_status IN (0,1,2,3)),
  sort_no           integer NOT NULL DEFAULT 0
);
CREATE INDEX idx_warning_drug ON warning (drug_id);
COMMENT ON TABLE warning IS '警告：黑框、驾驶、酒精、儿童、老年、妊娠';

CREATE TABLE population_advice (
  id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  drug_id           bigint NOT NULL REFERENCES drug_product(id) ON DELETE CASCADE,
  population        smallint NOT NULL CHECK (population IN (1,2,3,4,5,6,7,8,9)), -- 1 孕妇 2 哺乳 3 儿童 4 婴幼儿 5 老年 6 肝 7 肾 8 G6PD 9 过敏
  level             smallint NOT NULL DEFAULT 3 CHECK (level IN (1,2,3,4)), -- 1 禁用 2 慎用 3 遵医嘱 4 可用
  text              text NOT NULL,
  dosage_note       text,
  source_section_id bigint REFERENCES leaflet_section(id),
  review_status     smallint NOT NULL DEFAULT 0 CHECK (review_status IN (0,1,2,3)),
  CONSTRAINT uq_population_advice UNIQUE (drug_id, population)
);
CREATE INDEX idx_population_advice_drug ON population_advice (drug_id);
COMMENT ON TABLE population_advice IS '特殊人群建议：8 类人群，前端按 level 渲染';

CREATE TABLE interaction (
  id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  subject_type      smallint NOT NULL DEFAULT 1 CHECK (subject_type IN (1,2,3,4,5)), -- 1 成分对 2 药品对 3 食物 4 酒精 5 保健品
  ingredient_a_id   bigint REFERENCES ingredient(id),
  ingredient_b_id   bigint REFERENCES ingredient(id),
  drug_a_id         bigint REFERENCES drug_product(id),
  drug_b_id         bigint REFERENCES drug_product(id),
  severity          smallint NOT NULL CHECK (severity IN (1,2,3,4,9)), -- 1 禁忌 2 严重 3 谨慎 4 轻微 9 未知
  mechanism         text,
  effect            text,
  management        text,
  evidence_level    smallint NOT NULL DEFAULT 1 CHECK (evidence_level IN (1,2,3,4)), -- 1 说明书 2 数据库 3 文献 4 共识
  source_id         bigint REFERENCES data_source(id),
  reviewed_by       text,
  reviewed_at       timestamptz,
  review_status     smallint NOT NULL DEFAULT 0 CHECK (review_status IN (0,1,2,3)),
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_interaction_pair CHECK (
    (subject_type = 1 AND ingredient_a_id IS NOT NULL AND ingredient_b_id IS NOT NULL AND ingredient_a_id <> ingredient_b_id)
    OR (subject_type = 2 AND drug_a_id IS NOT NULL AND drug_b_id IS NOT NULL AND drug_a_id <> drug_b_id)
    OR (subject_type IN (3,4,5) AND ingredient_a_id IS NOT NULL)
  )
);
CREATE UNIQUE INDEX uq_interaction_ingredient_pair
  ON interaction (least(ingredient_a_id, ingredient_b_id), greatest(ingredient_a_id, ingredient_b_id))
  WHERE subject_type = 1;
CREATE UNIQUE INDEX uq_interaction_drug_pair
  ON interaction (least(drug_a_id, drug_b_id), greatest(drug_a_id, drug_b_id))
  WHERE subject_type = 2;
CREATE INDEX idx_interaction_severity ON interaction (severity);
COMMENT ON TABLE interaction IS '相互作用：以成分对为主，药品对只做例外覆盖';

-- ---------------------------------------------------------------
-- 审核留痕
-- ---------------------------------------------------------------

CREATE TABLE content_review (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  target_type smallint NOT NULL CHECK (target_type IN (1,2,3,4,5,6,7,8)), -- 1 说明书章节 2 禁忌 3 警告 4 人群 5 相互作用 6 说明书 7 药品 8 别名
  target_id   bigint NOT NULL,
  action      smallint NOT NULL CHECK (action IN (1,2,3,4,5)), -- 1 创建 2 修改 3 通过 4 驳回 5 发布
  status      smallint NOT NULL DEFAULT 1 CHECK (status IN (1,2,3)), -- 1 待处理 2 通过 3 驳回
  reviewer    text,
  comment     text,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_content_review_target ON content_review (target_type, target_id);
COMMENT ON TABLE content_review IS '审核留痕：谁在何时对哪条数据做了什么';

-- ---------------------------------------------------------------
-- updated_at 触发器
-- ---------------------------------------------------------------

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_manufacturer_updated BEFORE UPDATE ON manufacturer
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_ingredient_updated BEFORE UPDATE ON ingredient
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_drug_generic_updated BEFORE UPDATE ON drug_generic
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_drug_product_updated BEFORE UPDATE ON drug_product
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
