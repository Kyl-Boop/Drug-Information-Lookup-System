import { ref, watch } from 'vue';

export type FontScale = 'normal' | 'large' | 'xlarge';

const STORAGE_KEY = 'drug-info-prefs-v1';

interface Prefs {
  font: FontScale;
  contrast: boolean;
}

function read(): Prefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Prefs>;
      const font: FontScale =
        parsed.font === 'large' || parsed.font === 'xlarge' ? parsed.font : 'normal';
      return { font, contrast: Boolean(parsed.contrast) };
    }
  } catch {
    /* localStorage 不可用时使用默认值 */
  }
  return { font: 'normal', contrast: false };
}

const initial = read();

export const fontScale = ref<FontScale>(initial.font);
export const highContrast = ref<boolean>(initial.contrast);

function apply(): void {
  const root = document.documentElement;
  root.dataset.font = fontScale.value;
  root.dataset.contrast = highContrast.value ? 'high' : 'normal';
}

apply();

watch([fontScale, highContrast], () => {
  apply();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ font: fontScale.value, contrast: highContrast.value }));
  } catch {
    /* 忽略写入失败 */
  }
});

export const FONT_OPTIONS: { value: FontScale; label: string }[] = [
  { value: 'normal', label: '标准' },
  { value: 'large', label: '大' },
  { value: 'xlarge', label: '特大' }
];

export function usePrefs() {
  return {
    fontScale,
    highContrast,
    fontOptions: FONT_OPTIONS,
    setFont(value: FontScale) {
      fontScale.value = value;
    },
    toggleContrast() {
      highContrast.value = !highContrast.value;
    }
  };
}
