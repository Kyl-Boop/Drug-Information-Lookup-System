-- 0002_seed_dictionary.sql
-- 基础字典：剂型、说明书章节

INSERT INTO dosage_form (code, name, is_injection, sort_no) VALUES
  ('tablet', '片剂', false, 10),
  ('capsule', '胶囊剂', false, 20),
  ('granule', '颗粒剂', false, 30),
  ('powder', '散剂', false, 40),
  ('syrup', '糖浆剂', false, 50),
  ('oral_solution', '口服溶液剂', false, 60),
  ('drops', '滴剂', false, 70),
  ('suspension', '混悬剂', false, 80),
  ('cream', '乳膏剂', false, 90),
  ('ointment', '软膏剂', false, 100),
  ('gel', '凝胶剂', false, 110),
  ('eye_drops', '滴眼剂', false, 120),
  ('injection', '注射剂', true, 130),
  ('suppository', '栓剂', false, 140),
  ('aerosol', '气雾剂', false, 150),
  ('spray', '喷雾剂', false, 160),
  ('patch', '贴剂', false, 170),
  ('pill', '丸剂', false, 180),
  ('decoction_pieces', '中药饮片', false, 190),
  ('other', '其他', false, 999)
ON CONFLICT (code) DO NOTHING;

INSERT INTO section_dict (code, name, is_required, sort_no, description) VALUES
  ('ingredients', '成份', true, 10, '主要成份与辅料'),
  ('description', '性状', false, 20, '外观、气味等'),
  ('indications', '适应症', true, 30, '用于什么疾病或症状'),
  ('specification', '规格', true, 40, '最小制剂单位含量'),
  ('dosage', '用法用量', true, 50, '给药途径、剂量、频次'),
  ('adverse_reactions', '不良反应', true, 60, '常见与严重不良反应'),
  ('contraindications', '禁忌', true, 70, '禁止使用的情形'),
  ('precautions', '注意事项', true, 80, '慎用与警示'),
  ('pregnancy_lactation', '孕妇及哺乳期妇女用药', false, 90, ''),
  ('pediatric', '儿童用药', false, 100, ''),
  ('geriatric', '老年用药', false, 110, ''),
  ('interactions', '药物相互作用', false, 120, ''),
  ('overdose', '药物过量', false, 130, ''),
  ('pharmacology', '药理毒理', false, 140, ''),
  ('pharmacokinetics', '药代动力学', false, 150, ''),
  ('clinical_trials', '临床试验', false, 160, ''),
  ('storage', '贮藏', false, 170, ''),
  ('packaging', '包装', false, 180, ''),
  ('shelf_life', '有效期', false, 190, ''),
  ('standard', '执行标准', false, 200, ''),
  ('approval_no', '批准文号', false, 210, ''),
  ('mah', '上市许可持有人', false, 220, ''),
  ('manufacturer', '生产企业', false, 230, ''),
  ('warnings', '警示语', false, 240, ''),
  ('revision_date', '说明书修订日期', false, 250, '')
ON CONFLICT (code) DO NOTHING;
