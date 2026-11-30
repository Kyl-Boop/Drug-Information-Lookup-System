-- 0004_compat_view.sql
-- 兼容视图：把规范化表拼回现有 API 的扁平结构
-- 说明：这是迁移期的桥接层，API 切到新仓储后可删除

CREATE OR REPLACE VIEW drugs AS
SELECT
  dp.approval_no,
  dg.generic_name,
  COALESCE(dp.trade_name, '') AS trade_name,
  COALESCE(df.name, '') AS dosage_form,
  COALESCE(dp.spec, '') AS spec,
  COALESCE(m.name, '') AS manufacturer,
  CASE dp.rx_type WHEN 1 THEN 'Rx' WHEN 2 THEN 'OTC甲' WHEN 3 THEN 'OTC乙' ELSE '其他' END AS drug_type,
  (dp.rx_type IN (2,3)) AS is_otc,
  COALESCE(pkg.barcode, '') AS barcode,
  COALESCE(l.summary_text, '') AS l1_summary,
  COALESCE(ind.raw_text, '') AS indications,
  COALESCE(usg.raw_text, '') AS usage_dosage,
  COALESCE(adv.raw_text, '') AS adverse_reactions,
  COALESCE(ctr.raw_text, '') AS contraindications,
  COALESCE(pre.precautions, '[]'::jsonb) AS precautions,
  COALESCE(pop.populations, '[]'::jsonb) AS special_populations,
  COALESCE(wrn.warnings, '[]'::jsonb) AS warnings,
  COALESCE(ing.ingredients, '[]'::jsonb) AS ingredients,
  COALESCE(sec.sections, '[]'::jsonb) AS original_sections,
  COALESCE(kw.keywords, '[]'::jsonb) AS keywords,
  COALESCE(stg.raw_text, '') AS storage,
  COALESCE(shl.raw_text, '') AS shelf_life,
  COALESCE(ds.name, '') AS source_name,
  COALESCE(l.version_no, '') AS source_version,
  COALESCE(to_char(l.created_at, 'YYYY-MM-DD'), '') AS source_updated_at,
  dp.popularity,
  CASE dp.status WHEN 1 THEN 'active' ELSE 'inactive' END AS status
FROM drug_product dp
JOIN drug_generic dg ON dg.id = dp.generic_id
LEFT JOIN dosage_form df ON df.id = dp.dosage_form_id
LEFT JOIN manufacturer m ON m.id = dp.manufacturer_id
LEFT JOIN data_source ds ON ds.id = dp.source_id
LEFT JOIN leaflet l ON l.drug_id = dp.id AND l.status = 3
LEFT JOIN LATERAL (
  SELECT p.barcode FROM drug_package p
  WHERE p.drug_id = dp.id AND p.is_current
  ORDER BY p.id LIMIT 1
) pkg ON true
LEFT JOIN LATERAL (
  SELECT s.raw_text FROM leaflet_section s
  WHERE s.leaflet_id = l.id AND s.section_code = 'indications' LIMIT 1
) ind ON true
LEFT JOIN LATERAL (
  SELECT s.raw_text FROM leaflet_section s
  WHERE s.leaflet_id = l.id AND s.section_code = 'dosage' LIMIT 1
) usg ON true
LEFT JOIN LATERAL (
  SELECT s.raw_text FROM leaflet_section s
  WHERE s.leaflet_id = l.id AND s.section_code = 'adverse_reactions' LIMIT 1
) adv ON true
LEFT JOIN LATERAL (
  SELECT s.raw_text FROM leaflet_section s
  WHERE s.leaflet_id = l.id AND s.section_code = 'contraindications' LIMIT 1
) ctr ON true
LEFT JOIN LATERAL (
  SELECT to_jsonb(string_to_array(s.raw_text, E'\n')) AS precautions
  FROM leaflet_section s
  WHERE s.leaflet_id = l.id AND s.section_code = 'precautions' LIMIT 1
) pre ON true
LEFT JOIN LATERAL (
  SELECT s.raw_text FROM leaflet_section s
  WHERE s.leaflet_id = l.id AND s.section_code = 'storage' LIMIT 1
) stg ON true
LEFT JOIN LATERAL (
  SELECT s.raw_text FROM leaflet_section s
  WHERE s.leaflet_id = l.id AND s.section_code = 'shelf_life' LIMIT 1
) shl ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(
    jsonb_build_object(
      'group', CASE pa.population
        WHEN 1 THEN '孕妇及哺乳期妇女' WHEN 2 THEN '哺乳期妇女' WHEN 3 THEN '儿童'
        WHEN 4 THEN '婴幼儿' WHEN 5 THEN '老年人' WHEN 6 THEN '肝功能不全'
        WHEN 7 THEN '肾功能不全' WHEN 8 THEN 'G6PD缺乏症' WHEN 9 THEN '过敏体质'
        WHEN 10 THEN '驾驶员及机械操作者' ELSE '其他' END,
      'level', CASE pa.level WHEN 1 THEN '禁用' WHEN 2 THEN '慎用' WHEN 3 THEN '遵医嘱' ELSE '可用' END,
      'text', pa.text
    ) ORDER BY pa.population
  ) AS populations
  FROM population_advice pa
  WHERE pa.drug_id = dp.id AND pa.review_status = 2
) pop ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(
    jsonb_build_object(
      'level', CASE w.level WHEN 1 THEN 'danger' WHEN 2 THEN 'warning' ELSE 'info' END,
      'title', w.title, 'text', w.text
    ) ORDER BY w.sort_no, w.id
  ) AS warnings
  FROM warning w
  WHERE w.drug_id = dp.id AND w.review_status = 2
) wrn ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(i.inn_cn ORDER BY i.id) AS ingredients
  FROM drug_generic_ingredient gi
  JOIN ingredient i ON i.id = gi.ingredient_id
  WHERE gi.generic_id = dp.generic_id
) ing ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(
    jsonb_build_object('code', s.section_code, 'title', s.title, 'text', s.raw_text)
    ORDER BY s.sort_no, s.id
  ) AS sections
  FROM leaflet_section s
  WHERE s.leaflet_id = l.id
) sec ON true
LEFT JOIN LATERAL (
  SELECT jsonb_agg(a.alias ORDER BY a.id) AS keywords
  FROM drug_alias a
  WHERE a.drug_id = dp.id AND a.alias_type = 6
) kw ON true;

COMMENT ON VIEW drugs IS '迁移期兼容视图：把规范化表拼回现有 API 的扁平结构';
