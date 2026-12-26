import { INestApplication, ValidationPipe } from '@nestjs/common';
import { json } from 'express';
import type { NextFunction, Request, Response } from 'express';

export function configureApp(app: INestApplication) {
  const importParser = json({ limit: '2mb' });
  // Keep Nest's default JSON parser active for routes outside the import API.
  app.use(
    '/finance/imports',
    (request: Request, response: Response, next: NextFunction) => {
      importParser(request, response, next);
    },
  );
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
}
