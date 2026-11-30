# NMPA 批准文号数据

## 目标

把国家基本药物目录的 794 个品种映射到具体批准文号（厂家、剂型、规格）。

## 数据来源与现状

- 官方入口：https://www.nmpa.gov.cn/datasearch/home-index.html
- 2026-11-30 实测：所有自动化请求返回 **412 Precondition Failed**（WAF/JS 挑战），headless 浏览器也拿不到页面内容；官方未提供批量下载接口。
- 国家医保药品分类与代码（https://code.nhsa.gov.cn/）可访问，但需要浏览器会话与页面查询，暂未作为自动采集源。

因此自动采集暂时无法完成，需要以下任一数据来源：

1. 从 NMPA 查询页人工导出（按品种分批）；
2. 授权商业数据库（药智/米内等）；
3. 省药监局公开的批准文号 Excel；
4. 后续接入浏览器自动化 + 人工校验。

## 导入格式

把数据放到 `data/nmpa/approvals.json`，或在导入时用 `NMPA_FILE` 指定路径：

~~~json
{
  "source": "国家药品监督管理局药品查询",
  "url": "https://www.nmpa.gov.cn/datasearch/",
  "records": [
    {
      "approvalNo": "国药准字Hxxxxxxxx",
      "drugName": "阿莫西林胶囊",
      "dosageForm": "胶囊剂",
      "spec": "0.25g",
      "manufacturer": "某某制药有限公司",
      "approvalDate": "2020-01-01",
      "status": "在产"
    }
  ]
}
~~~

## 命令

~~~bash
pnpm db:import-nmpa     # 导入批准文号
pnpm db:map-catalog    # 按通用名精确匹配，写入 catalog_drug_map
~~~

映射规则目前是“去空格、去掉末尾括号剂型后精确匹配”，命中率有限；后续需要按剂型/规格/厂家做模糊匹配与人工复核。
