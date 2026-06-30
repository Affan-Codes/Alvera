import type { NextFunction, Request, Response } from "express";
import type { ZodTypeAny } from "zod";

export function validateBody<T extends ZodTypeAny>(schema: T) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const parsed = schema.parse(req.body);
      req.body = parsed;
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function validateQuery<T extends ZodTypeAny>(schema: T) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const parsed = schema.parse(req.query);
      // Replace request query with a plain object (safer for newer Express/Node runtimes).
      try {
        Object.defineProperty(req, "query", {
          value: { ...(req.query as Record<string, unknown>), ...parsed },
          writable: true,
          configurable: true,
        });
      } catch {
        // Fallback: attach validated query separately so handlers can use it if needed.
        (req as any).validatedQuery = {
          ...(req.query as Record<string, unknown>),
          ...parsed,
        };
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function validateParams<T extends ZodTypeAny>(schema: T) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const parsed = schema.parse(req.params);
      Object.assign(req.params, parsed);
      next();
    } catch (error) {
      next(error);
    }
  };
}
