import type { NextFunction, Request, Response } from 'express';
import { createUserSupabase } from '../lib/supabase.js';

export type AuthenticatedRequest = Request & { accessToken: string; userId: string };

export async function requireAuth(request: Request, response: Response, next: NextFunction) {
  const header = request.header('authorization');
  const accessToken = header?.startsWith('Bearer ') ? header.slice(7) : null;
  if (!accessToken) {
    response.status(401).json({ error: 'Authentication required' });
    return;
  }

  try {
    const supabase = createUserSupabase(accessToken);
    const { data, error } = await supabase.auth.getUser(accessToken);
    if (error || !data.user) {
      response.status(401).json({ error: 'Invalid or expired session' });
      return;
    }
    const authenticatedRequest = request as AuthenticatedRequest;
    authenticatedRequest.accessToken = accessToken;
    authenticatedRequest.userId = data.user.id;
    next();
  } catch (error) {
    next(error);
  }
}
