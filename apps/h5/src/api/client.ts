import type {
  ApiEnvelope, CatalogResult, DrugDetail, DrugListEntry, InteractionResult, Meta, SearchResult
} from './types.ts';

const BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? '/api';

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code = 'UNKNOWN') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(BASE + path, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) }
    });
  } catch {
    throw new ApiError('网络连接失败，请检查网络后重试', 0, 'NETWORK_ERROR');
  }

  const payload = (await response.json().catch(() => null)) as
    | ApiEnvelope<T>
    | { code: string; message: string }
    | null;

  if (!response.ok) {
    const message = payload && 'message' in payload ? payload.message : '请求失败，请稍后再试';
    const code = payload && 'code' in payload ? String(payload.code) : 'HTTP_' + response.status;
    throw new ApiError(message, response.status, code);
  }

  return (payload as ApiEnvelope<T>).data;
}

export const api = {
  meta(): Promise<Meta> {
    return request<Meta>('/meta');
  },

  search(q: string, type: 'all' | 'otc' | 'rx' = 'all', limit = 20): Promise<SearchResult> {
    const params = new URLSearchParams({ q, type, limit: String(limit) });
    return request<SearchResult>('/drugs/search?' + params.toString());
  },

  listDrugs(): Promise<{ total: number; items: DrugListEntry[] }> {
    return request<{ total: number; items: DrugListEntry[] }>('/drugs');
  },

  catalog(params: { part?: number; q?: string; page?: number; size?: number } = {}): Promise<CatalogResult> {
    const search = new URLSearchParams();
    if (params.part) search.set('part', String(params.part));
    if (params.q) search.set('q', params.q);
    if (params.page) search.set('page', String(params.page));
    if (params.size) search.set('size', String(params.size));
    return request<CatalogResult>('/catalog?' + search.toString());
  },

  getDrug(approvalNo: string): Promise<DrugDetail> {
    return request<DrugDetail>('/drugs/' + encodeURIComponent(approvalNo));
  },

  getByBarcode(code: string): Promise<DrugDetail> {
    return request<DrugDetail>('/drugs/by-barcode/' + encodeURIComponent(code));
  },

  checkInteractions(approvalNos: string[]): Promise<InteractionResult> {
    return request<InteractionResult>('/interactions/check', {
      method: 'POST',
      body: JSON.stringify({ approvalNos })
    });
  }
};