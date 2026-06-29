import { env } from '../config/env.js';

type LogLevel = 'error' | 'warn' | 'info' | 'debug';

const LEVEL_WEIGHT: Record<LogLevel, number> = {
  error: 0,
  warn: 1,
  info: 2,
  debug: 3,
};

function shouldLog(level: LogLevel): boolean {
  return LEVEL_WEIGHT[level] <= LEVEL_WEIGHT[env.LOG_LEVEL];
}

function write(level: LogLevel, message: string, context?: unknown): void {
  if (!shouldLog(level)) return;

  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...(context !== undefined ? { context } : {}),
  };

  // eslint-disable-next-line no-console
  console[level](JSON.stringify(entry));
}

export const logger = {
  error: (message: string, context?: unknown): void =>
    write('error', message, context),
  warn: (message: string, context?: unknown): void =>
    write('warn', message, context),
  info: (message: string, context?: unknown): void =>
    write('info', message, context),
  debug: (message: string, context?: unknown): void =>
    write('debug', message, context),
};
