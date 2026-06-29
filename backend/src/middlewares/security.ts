import cors from 'cors';
import helmet from 'helmet';
import mongoSanitize from 'express-mongo-sanitize';
import type { Application, RequestHandler } from 'express';
import { env } from '../config/env.js';
import { getAllowedOrigins, isAllowedOrigin } from '../utils/origins.js';

const allowedOrigins = getAllowedOrigins(
  env.CORS_ORIGIN,
  env.CORS_EXTRA_ORIGINS
);

export function applySecurityMiddleware(app: Application): void {
  app.use(
    helmet({
      contentSecurityPolicy:
        env.NODE_ENV === 'production'
          ? {
              directives: {
                defaultSrc: ["'self'"],
                scriptSrc: ["'self'"],
                styleSrc: ["'self'"],
                imgSrc: ["'self'", 'data:'],
                connectSrc: ["'self'"],
                objectSrc: ["'none'"],
                frameAncestors: ["'none'"],
              },
            }
          : false,
    })
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || isAllowedOrigin(origin, allowedOrigins)) {
          callback(null, true);
          return;
        }

        callback(null, false);
      },
      credentials: true,
      exposedHeaders: ['X-Correlation-ID'],
    })
  );

  app.use(mongoSanitize() as RequestHandler);
}
