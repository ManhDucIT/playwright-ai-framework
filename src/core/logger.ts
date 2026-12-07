import { env } from './env';

const weights = { debug: 10, info: 20, warn: 30, error: 40 } as const;
type Level = keyof typeof weights;

function log(level: Level, args: unknown[]): void {
  if (weights[level] < weights[env.LOG_LEVEL]) return;
  const line = `[${new Date().toISOString()}] ${level.toUpperCase()}`;
  (level === 'error' ? console.error : level === 'warn' ? console.warn : console.log)(line, ...args);
}

export const logger = {
  debug: (...a: unknown[]) => log('debug', a),
  info: (...a: unknown[]) => log('info', a),
  warn: (...a: unknown[]) => log('warn', a),
  error: (...a: unknown[]) => log('error', a),
};
