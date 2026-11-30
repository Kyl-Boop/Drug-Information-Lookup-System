import { DISCLAIMER } from '../config.ts';

export function ok<T>(data: T, meta: Record<string, unknown> = {}) {
  return {
    code: 0,
    data,
    meta: {
      demo: true,
      disclaimer: DISCLAIMER,
      serverTime: new Date().toISOString(),
      ...meta
    }
  };
}

export class HttpError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
  }
}
