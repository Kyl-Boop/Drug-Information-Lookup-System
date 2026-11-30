#!/usr/bin/env node
/**
 * 接口冒烟测试：不依赖测试框架，本地与 CI 共用。
 * 用法：先启动 API，再执行 node scripts/smoke.mjs
 */

const BASE = process.env.SMOKE_BASE ?? 'http://127.0.0.1:8787';

function assert(condition, message) {
  if (!condition) throw new Error('断言失败：' + message);
}

async function waitForServer(timeoutMs = 30000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(BASE + '/api/health');
      if (response.ok) return;
    } catch {
      /* 服务未就绪，继续等待 */
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error('API 在 ' + timeoutMs + 'ms 内未就绪：' + BASE);
}

async function getJson(path) {
  const response = await fetch(BASE + path);
  const body = await response.json();
  return { status: response.status, body };
}

const steps = [];
function ok(name) {
  steps.push(name);
  console.log('  ✓ ' + name);
}

await waitForServer();
console.log('smoke: ' + BASE);

const health = await getJson('/api/health');
assert(health.status === 200 && health.body.code === 0, 'GET /api/health');
ok('health');

const meta = await getJson('/api/meta');
assert(meta.body.data.demoMode === true, 'meta.demoMode');
assert(meta.body.data.stats.drugs === 12, 'meta.stats.drugs 应为 12');
assert(meta.body.data.stats.interactions === 3, 'meta.stats.interactions 应为 3');
ok('meta');

const search = await getJson('/api/drugs/search?q=' + encodeURIComponent('感冒'));
assert(search.body.data.total > 0, '中文搜索应有结果');
assert(search.body.data.items.some((item) => item.approvalNo === 'DEMO-OTC-0001'), '搜索应命中示例感冒颗粒');
ok('search: 感冒');

const pinyin = await getJson('/api/drugs/search?q=ganmao');
assert(pinyin.body.data.total > 0, '拼音搜索应有结果');
ok('search: 拼音');

const missing = await getJson('/api/drugs/NOT-EXIST');
assert(missing.status === 404, '不存在的药品应返回 404');
ok('404');

const detail = await getJson('/api/drugs/DEMO-OTC-0001');
assert(detail.body.data.originalSections.length === 10, '说明书应有 10 节');
assert(detail.body.data.specialPopulations.length >= 6, '特殊人群应有 6 类');
assert(detail.body.data.barcode, '详情应包含条码');
ok('detail');

const byBarcode = await getJson('/api/drugs/by-barcode/' + detail.body.data.barcode);
assert(byBarcode.body.data.approvalNo === 'DEMO-OTC-0001', '条码应反查到同一药品');
ok('barcode');

const interactionResponse = await fetch(BASE + '/api/interactions/check', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ approvalNos: ['DEMO-OTC-0001', 'DEMO-OTC-0003'] })
});
const interaction = await interactionResponse.json();
assert(interactionResponse.status === 200, '相互作用接口应返回 200');
assert(interaction.data.level === 'moderate', '感冒颗粒 + 止咳糖浆 应为 moderate');
assert(interaction.data.hits.length >= 1, '应至少命中一条规则');
ok('interactions');

const single = await fetch(BASE + '/api/interactions/check', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ approvalNos: ['DEMO-OTC-0001'] })
});
assert(single.status === 400, '只传一种药品应返回 400');
ok('interactions: 参数校验');

console.log('smoke passed: ' + steps.length + ' 项检查');
