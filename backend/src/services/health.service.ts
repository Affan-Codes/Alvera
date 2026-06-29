import mongoose from 'mongoose';
import { WebhookEventModel } from '../models/webhookEvent.model.js';

export async function liveness(): Promise<{ alive: boolean; uptime: number }> {
  return {
    alive: true,
    uptime: process.uptime(),
  };
}

export async function readiness(): Promise<{
  ready: boolean;
  database: 'up' | 'down';
  deadLetterWebhooks: number;
}> {
  let database: 'up' | 'down' = 'up';
  try {
    await mongoose.connection.db?.admin().ping();
  } catch {
    database = 'down';
  }

  const deadLetterWebhooks = await WebhookEventModel.countDocuments({
    status: 'DEAD_LETTER',
  });

  return {
    ready: database === 'up',
    database,
    deadLetterWebhooks,
  };
}
