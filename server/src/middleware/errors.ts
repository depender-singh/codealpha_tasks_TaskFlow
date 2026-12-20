import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';

export function notFound(_request: Request, response: Response) {
  response.status(404).json({ error: 'Route not found' });
}

export function errorHandler(error: unknown, _request: Request, response: Response, _next: NextFunction) {
  void _next;
  if (error instanceof ZodError) {
    response.status(400).json({ error: 'Invalid request', details: error.flatten().fieldErrors });
    return;
  }
  console.error(error instanceof Error ? error.message : 'Unexpected server error');
  response.status(500).json({ error: 'Something went wrong' });
}
