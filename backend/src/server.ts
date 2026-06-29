import app from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { logger } from './utils/logger.js';
import { startSchedulers, stopSchedulers } from './services/scheduler.service.js';

async function start(): Promise<void> {
  await connectDatabase();

  const server = app.listen(env.PORT, () => {
    logger.info('AayeshaCollection backend started', {
      port: env.PORT,
      apiBase: `/api/${env.API_VERSION}`,
      health: '/health',
      readiness: '/health/ready',
    });
  });

  startSchedulers();

  async function shutdown(signal: string): Promise<void> {
    logger.warn('Shutdown initiated', { signal });
    server.close(async () => {
      stopSchedulers();
      await disconnectDatabase();
      process.exit(0);
    });
  }

  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });
  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
}

start().catch((error: unknown) => {
  logger.error('Server startup failed', {
    error: error instanceof Error ? error.message : 'Unknown error',
  });
  process.exit(1);
});
