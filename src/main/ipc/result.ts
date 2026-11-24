import type { IpcResult } from '@shared/contracts/common.contract';
import type { z } from 'zod';
import { ServiceError, toAppError } from '../errors';
import { logger } from '../logging/logger';

export function ok<T>(data: T): IpcResult<T> {
  return { ok: true, data };
}

export async function asIpc<T>(operation: () => T | Promise<T>): Promise<IpcResult<T>> {
  try {
    return ok(await operation());
  } catch (error) {
    const appError = toAppError(error);
    if (appError.code === 'INTERNAL') {
      logger.error(`${appError.message}`);
    }
    return { ok: false, error: appError };
  }
}

export function parseInput<S extends z.ZodType>(schema: S, value: unknown): z.infer<S> {
  const result = schema.safeParse(value);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new ServiceError('INVALID_INPUT', issue?.message ?? 'Invalid input', issue?.path.join('.'));
  }
  return result.data;
}
