<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { api, ApiError } from '../api/client.ts';
import type { DrugListEntry } from '../api/types.ts';
import AppHeader from '../components/AppHeader.vue';
import AppIcon from '../components/AppIcon.vue';

const router = useRouter();

const videoRef = ref<HTMLVideoElement | null>(null);
const cameraOn = ref(false);
const cameraError = ref('');
const manualCode = ref('');
const loading = ref(false);
const error = ref('');
const demoItems = ref<DrugListEntry[]>([]);

const supported = typeof window !== 'undefined' && 'BarcodeDetector' in window;

let stream: MediaStream | null = null;
let frame = 0;
let detector: { detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]> } | null = null;
let lastScan = 0;

async function startCamera(): Promise<void> {
  cameraError.value = '';
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
      audio: false
    });
    if (videoRef.value) {
      videoRef.value.srcObject = stream;
      await videoRef.value.play();
    }
    cameraOn.value = true;

    const Ctor = (window as unknown as { BarcodeDetector?: new (options: { formats: string[] }) => typeof detector }).BarcodeDetector;
    if (Ctor) {
      detector = new Ctor({ formats: ['ean_13', 'code_128', 'qr_code'] });
      frame = requestAnimationFrame(scanLoop);
    }
  } catch {
    cameraError.value = '无法开启摄像头（可能是权限或环境限制），请使用下方手动输入。';
  }
}

async function scanLoop(timestamp: number): Promise<void> {
  if (!cameraOn.value) return;
  if (detector && videoRef.value && timestamp - lastScan > 350) {
    lastScan = timestamp;
    try {
      const codes = await detector.detect(videoRef.value);
      if (codes.length && codes[0]?.rawValue) {
        await lookup(codes[0].rawValue);
        return;
      }
    } catch {
      /* 单帧识别失败不打断循环 */
    }
  }
  frame = requestAnimationFrame(scanLoop);
}

function stopCamera(): void {
  cameraOn.value = false;
  if (frame) cancelAnimationFrame(frame);
  frame = 0;
  if (stream) {
    for (const track of stream.getTracks()) track.stop();
    stream = null;
  }
  if (videoRef.value) videoRef.value.srcObject = null;
}

async function lookup(code: string): Promise<void> {
  const value = code.trim();
  if (!value) return;
  loading.value = true;
  error.value = '';
  try {
    const drug = await api.getByBarcode(value);
    stopCamera();
    await router.push('/drug/' + encodeURIComponent(drug.approvalNo));
  } catch (err) {
    error.value = err instanceof ApiError ? err.message : '查询失败，请稍后重试';
  } finally {
    loading.value = false;
  }
}

function submitManual(): void {
  void lookup(manualCode.value);
}

onMounted(async () => {
  try {
    const res = await api.listDrugs();
    demoItems.value = res.items.slice(0, 4);
  } catch {
    demoItems.value = [];
  }
});

onBeforeUnmount(stopCamera);
</script>

<template>
  <AppHeader back title="扫码识药" />

  <main class="page">
    <div class="scan-stage">
      <video v-show="cameraOn" ref="videoRef" muted playsinline aria-label="摄像头取景" />
      <template v-if="!cameraOn">
        <div class="scan-frame" />
        <div class="scan-line" />
        <p class="scan-hint">将药品包装上的条形码放入框内</p>
      </template>
    </div>

    <p v-if="cameraError" class="scan-error">{{ cameraError }}</p>

    <div class="action-row">
      <button v-if="!cameraOn" class="btn btn--block" type="button" @click="startCamera">开启摄像头扫码</button>
      <button v-else class="btn btn--ghost btn--block" type="button" @click="stopCamera">停止扫码</button>
    </div>

    <p class="scan-tip">
      当前浏览器{{ supported ? '支持' : '不支持' }}自动识别条码，你也可以直接输入包装上的数字。
    </p>

    <section class="section">
      <div class="section-head">
        <span class="section-bar" />
        <h2 class="section-title">手动输入条码</h2>
      </div>
      <form class="card manual-form" @submit.prevent="submitManual">
        <input
          v-model="manualCode"
          type="text"
          inputmode="numeric"
          autocomplete="off"
          placeholder="输入包装上的 13 位条码"
          aria-label="输入药品条形码"
        />
        <button class="btn" type="submit" :disabled="loading || !manualCode.trim()">
          {{ loading ? '查询中…' : '查询' }}
        </button>
      </form>
      <p v-if="error" class="scan-error">{{ error }}</p>
    </section>

    <section v-if="demoItems.length" class="section">
      <div class="section-head">
        <span class="section-bar" />
        <h2 class="section-title">试试演示条码</h2>
        <span class="section-extra">共 {{ demoItems.length }} 个</span>
      </div>
      <div class="card demo-list">
        <button
          v-for="item in demoItems"
          :key="item.approvalNo"
          class="demo-item"
          type="button"
          @click="lookup(item.barcode)"
        >
          <span class="grow">
            <span class="demo-name">{{ item.genericName }}</span>
            <span class="demo-code">{{ item.barcode }}</span>
          </span>
          <AppIcon name="chevron-right" :size="16" class="muted" />
        </button>
      </div>
    </section>

    <p class="foot-note">
      演示条码对应虚构药品，仅用于验证扫码流程。真实药品的条形码由厂商申请，同一药品不同包装可能不同。
    </p>
  </main>
</template>

<style scoped>
.scan-error { margin-top: 0.6rem; font-size: 0.8rem; color: var(--danger); line-height: 1.5; }
.scan-tip { margin-top: 0.6rem; font-size: 0.72rem; color: var(--muted); line-height: 1.55; text-align: center; }

.manual-form { display: flex; gap: 0.6rem; align-items: center; }

.manual-form input {
  flex: 1;
  min-width: 0;
  border: 1px solid var(--line);
  background: var(--surface-2);
  border-radius: 10px;
  padding: 0.6rem 0.75rem;
  font-size: 0.92rem;
  outline: none;
}

.manual-form input:focus { border-color: var(--brand); background: var(--surface); }

.demo-list { padding: 0.2rem 0.85rem; }

.demo-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
  padding: 0.7rem 0;
  border: 0;
  border-top: 1px solid var(--line);
  background: transparent;
  text-align: left;
}

.demo-item:first-child { border-top: 0; }
.demo-name { display: block; font-size: 0.88rem; font-weight: 700; }
.demo-code { display: block; margin-top: 0.1rem; font-size: 0.72rem; color: var(--muted); letter-spacing: 0.04em; }
</style>
