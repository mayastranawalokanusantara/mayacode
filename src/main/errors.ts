import type { AppError, AppErrorCode } from '@shared/contracts/common.contract';

export class ServiceError extends Error {
  readonly code: AppErrorCode;
  readonly detail?: string;

  constructor(code: AppErrorCode, message: string, detail?: string) {
    super(message);
    this.name = 'ServiceError';
    this.code = code;
    if (detail !== undefined) {
      this.detail = detail;
    }
  }
}

export function toAppError(error: unknown): AppError {
  if (error instanceof ServiceError) {
    return {
      code: error.code,
      message: error.message,
      ...(error.detail ? { detail: error.detail } : {}),
    };
  }
  if (error instanceof Error) {
    return { code: 'INTERNAL', message: error.message };
  }
  return { code: 'INTERNAL', message: 'Unexpected failure' };
}
