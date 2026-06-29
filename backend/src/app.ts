import compression from 'compression';
import cookieParser from 'cookie-parser';
import express from 'express';
import type { Request } from 'express';
import { env } from './config/env.js';
import { applySecurityMiddleware } from './middlewares/security.js';
import { requestContext } from './middlewares/requestContext.js';
import { requestLogger } from './middlewares/requestLogger.js';
import { responseLogger } from './middlewares/responseLogger.js';
import routes from './routes/index.routes.js';
import healthRoutes from './routes/health.routes.js';
import { notFoundHandler } from './middlewares/notFound.js';
import { errorHandler } from './middlewares/errorHandler.js';

const app = express();

app.set('trust proxy', env.TRUST_PROXY_HOPS);

app.use(requestContext);

app.use(
  express.json({
    limit: '1mb',
    verify: (req, _res, buffer) => {
      (req as Request).rawBody = buffer.toString('utf8');
    },
  })
);
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(cookieParser(env.COOKIE_SECRET));
app.use(compression());
applySecurityMiddleware(app);

app.use(requestLogger);
app.use(responseLogger);

app.use('/health', healthRoutes);
app.use(`/api/${env.API_VERSION}`, routes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
