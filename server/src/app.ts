import cors from 'cors';
import express, { type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { z } from 'zod';
import { requireAuth, type AuthenticatedRequest } from './middleware/auth.js';
import { errorHandler, notFound } from './middleware/errors.js';
import { createUserSupabase } from './lib/supabase.js';

const projectInput = z.object({ workspace_id: z.string().uuid(), name: z.string().trim().min(1).max(120), description: z.string().max(2000).optional(), color: z.string().regex(/^#[0-9a-f]{6}$/i).optional(), icon: z.string().max(4).optional() });
const taskInput = z.object({ project_id: z.string().uuid(), column_id: z.string().uuid(), title: z.string().trim().min(1).max(200), description: z.string().max(10000).optional(), priority: z.enum(['urgent', 'high', 'medium', 'low', 'none']).optional(), due_date: z.string().date().optional() });
const commentInput = z.object({ content: z.string().trim().min(1).max(10000), parent_comment_id: z.string().uuid().nullable().optional() });

function supabaseFor(request: AuthenticatedRequest) { return createUserSupabase(request.accessToken); }
function fail(response: Response, message: string, status = 400) { response.status(status).json({ error: message }); }

export function createApp() {
  const app = express();
  const clientUrl = process.env.CLIENT_URL ?? 'http://localhost:5173';
  app.use(helmet());
  app.use(cors({ origin: clientUrl, credentials: true }));
  app.use(express.json({ limit: '1mb' }));
  app.use(rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: true }));

  app.get('/api/health', (_request, response) => response.json({ status: 'ok', service: 'taskflow-api' }));

  app.use('/api', requireAuth);

  app.get('/api/me', async (request, response, next) => {
    try {
      const authenticatedRequest = request as unknown as AuthenticatedRequest;
      const { data, error } = await supabaseFor(authenticatedRequest).from('profiles').select('*').eq('id', authenticatedRequest.userId).maybeSingle();
      if (error) return fail(response, 'Unable to load profile', 500);
      response.json(data);
    } catch (error) { next(error); }
  });

  app.patch('/api/me', async (request, response, next) => {
    try {
      const authenticatedRequest = request as unknown as AuthenticatedRequest;
      const input = z.object({ full_name: z.string().trim().min(1).max(120), username: z.string().trim().min(2).max(40), bio: z.string().max(500).optional(), timezone: z.string().max(80).optional() }).parse(request.body);
      const { data, error } = await supabaseFor(authenticatedRequest).from('profiles').update(input).eq('id', authenticatedRequest.userId).select().maybeSingle();
      if (error) return fail(response, 'Unable to update profile', 400);
      response.json(data);
    } catch (error) { next(error); }
  });

  app.get('/api/workspaces', async (request, response, next) => {
    try {
      const { data, error } = await supabaseFor(request as unknown as AuthenticatedRequest).from('workspaces').select('*, workspace_members!inner(role)').order('created_at', { ascending: false });
      if (error) return fail(response, 'Unable to load workspaces', 500);
      response.json(data ?? []);
    } catch (error) { next(error); }
  });

  app.get('/api/projects', async (request, response, next) => {
    try {
      const authenticatedRequest = request as unknown as AuthenticatedRequest;
      const workspaceId = typeof request.query.workspace_id === 'string' ? request.query.workspace_id : null;
      let query = supabaseFor(authenticatedRequest).from('projects').select('*, project_members(user_id, role)').order('updated_at', { ascending: false });
      if (workspaceId) query = query.eq('workspace_id', workspaceId);
      const { data, error } = await query;
      if (error) return fail(response, 'Unable to load projects', 500);
      response.json(data ?? []);
    } catch (error) { next(error); }
  });

  app.post('/api/projects', async (request, response, next) => {
    try {
      const authenticatedRequest = request as unknown as AuthenticatedRequest;
      const input = projectInput.parse(request.body);
      const supabase = supabaseFor(authenticatedRequest);
      const { data: project, error } = await supabase.from('projects').insert({ ...input, owner_id: authenticatedRequest.userId, status: 'planning', priority: 'medium' }).select().maybeSingle();
      if (error || !project) return fail(response, 'Unable to create project', 400);
      const columns = ['Backlog', 'To Do', 'In Progress', 'In Review', 'Done'].map((name, position) => ({ project_id: project.id, name, position, is_completed: name === 'Done' }));
      const { error: columnsError } = await supabase.from('board_columns').insert(columns);
      if (columnsError) return fail(response, 'Project created but board setup failed', 500);
      response.status(201).json(project);
    } catch (error) { next(error); }
  });

  app.get('/api/projects/:id', async (request, response, next) => {
    try {
      const { data, error } = await supabaseFor(request as unknown as AuthenticatedRequest).from('projects').select('*, board_columns(*), project_members(*)').eq('id', request.params.id).maybeSingle();
      if (error) return fail(response, 'Unable to load project', 404);
      response.json(data);
    } catch (error) { next(error); }
  });

  app.patch('/api/projects/:id', async (request, response, next) => {
    try {
      const input = projectInput.omit({ workspace_id: true }).partial().parse(request.body);
      const { data, error } = await supabaseFor(request as unknown as AuthenticatedRequest).from('projects').update(input).eq('id', request.params.id).select().maybeSingle();
      if (error) return fail(response, 'Unable to update project', 400);
      response.json(data);
    } catch (error) { next(error); }
  });

  app.delete('/api/projects/:id', async (request, response, next) => {
    try {
      const { error } = await supabaseFor(request as unknown as AuthenticatedRequest).from('projects').update({ archived_at: new Date().toISOString() }).eq('id', request.params.id);
      if (error) return fail(response, 'Unable to archive project', 400);
      response.status(204).send();
    } catch (error) { next(error); }
  });

  app.get('/api/tasks', async (request, response, next) => {
    try {
      const authenticatedRequest = request as unknown as AuthenticatedRequest;
      const projectId = typeof request.query.project_id === 'string' ? request.query.project_id : null;
      let query = supabaseFor(authenticatedRequest).from('tasks').select('*, task_assignees(*), board_columns(name)').is('archived_at', null).order('position');
      if (projectId) query = query.eq('project_id', projectId);
      const { data, error } = await query;
      if (error) return fail(response, 'Unable to load tasks', 500);
      response.json(data ?? []);
    } catch (error) { next(error); }
  });

  app.post('/api/tasks', async (request, response, next) => {
    try {
      const authenticatedRequest = request as unknown as AuthenticatedRequest;
      const input = taskInput.parse(request.body);
      const supabase = supabaseFor(authenticatedRequest);
      const { data: latest } = await supabase.from('tasks').select('task_number').eq('project_id', input.project_id).order('task_number', { ascending: false }).limit(1).maybeSingle();
      const taskNumber = (latest?.task_number ?? 0) + 1;
      const { data, error } = await supabase.from('tasks').insert({ ...input, task_number: taskNumber, created_by: authenticatedRequest.userId, position: Date.now() }).select().maybeSingle();
      if (error) return fail(response, 'Unable to create task', 400);
      response.status(201).json(data);
    } catch (error) { next(error); }
  });

  app.patch('/api/tasks/:id', async (request, response, next) => {
    try {
      const input = z.object({ title: z.string().trim().min(1).max(200).optional(), description: z.string().max(10000).optional(), priority: z.enum(['urgent', 'high', 'medium', 'low', 'none']).optional(), column_id: z.string().uuid().optional(), due_date: z.string().date().nullable().optional(), completed_at: z.string().datetime().nullable().optional() }).parse(request.body);
      const { data, error } = await supabaseFor(request as unknown as AuthenticatedRequest).from('tasks').update(input).eq('id', request.params.id).select().maybeSingle();
      if (error) return fail(response, 'Unable to update task', 400);
      response.json(data);
    } catch (error) { next(error); }
  });

  app.delete('/api/tasks/:id', async (request, response, next) => {
    try {
      const { error } = await supabaseFor(request as unknown as AuthenticatedRequest).from('tasks').update({ archived_at: new Date().toISOString() }).eq('id', request.params.id);
      if (error) return fail(response, 'Unable to archive task', 400);
      response.status(204).send();
    } catch (error) { next(error); }
  });

  app.get('/api/tasks/:id/comments', async (request, response, next) => {
    try {
      const { data, error } = await supabaseFor(request as unknown as AuthenticatedRequest).from('comments').select('*, profiles(full_name, username, avatar_url)').eq('task_id', request.params.id).order('created_at');
      if (error) return fail(response, 'Unable to load comments', 500);
      response.json(data ?? []);
    } catch (error) { next(error); }
  });

  app.post('/api/tasks/:id/comments', async (request, response, next) => {
    try {
      const authenticatedRequest = request as unknown as AuthenticatedRequest;
      const input = commentInput.parse(request.body);
      const { data, error } = await supabaseFor(authenticatedRequest).from('comments').insert({ ...input, task_id: request.params.id, user_id: authenticatedRequest.userId }).select('*, profiles(full_name, username, avatar_url)').maybeSingle();
      if (error) return fail(response, 'Unable to add comment', 400);
      response.status(201).json(data);
    } catch (error) { next(error); }
  });

  app.get('/api/notifications', async (request, response, next) => {
    try {
      const { data, error } = await supabaseFor(request as unknown as AuthenticatedRequest).from('notifications').select('*').order('created_at', { ascending: false }).limit(50);
      if (error) return fail(response, 'Unable to load notifications', 500);
      response.json(data ?? []);
    } catch (error) { next(error); }
  });

  app.patch('/api/notifications/read-all', async (request, response, next) => {
    try {
      const authenticatedRequest = request as unknown as AuthenticatedRequest;
      const { error } = await supabaseFor(authenticatedRequest).from('notifications').update({ is_read: true }).eq('recipient_id', authenticatedRequest.userId).eq('is_read', false);
      if (error) return fail(response, 'Unable to mark notifications read', 400);
      response.status(204).send();
    } catch (error) { next(error); }
  });

  app.get('/api/search', async (request, response, next) => {
    try {
      const authenticatedRequest = request as unknown as AuthenticatedRequest;
      const queryText = typeof request.query.q === 'string' ? request.query.q.trim() : '';
      if (!queryText) return response.json({ projects: [], tasks: [] });
      const supabase = supabaseFor(authenticatedRequest);
      const [{ data: projectData, error: projectError }, { data: taskData, error: taskError }] = await Promise.all([
        supabase.from('projects').select('id, name, description').ilike('name', `%${queryText}%`).limit(10),
        supabase.from('tasks').select('id, task_number, title, project_id').or(`title.ilike.%${queryText}%,description.ilike.%${queryText}%`).limit(10),
      ]);
      if (projectError || taskError) return fail(response, 'Unable to search workspace', 500);
      response.json({ projects: projectData ?? [], tasks: taskData ?? [] });
    } catch (error) { next(error); }
  });

  app.get('/api/dashboard', async (request, response, next) => {
    try {
      const supabase = supabaseFor(request as unknown as AuthenticatedRequest);
      const { data, error } = await supabase.from('tasks').select('id, status, priority, due_date, completed_at, project_id').is('archived_at', null);
      if (error) return fail(response, 'Unable to load dashboard', 500);
      const tasks = data ?? [];
      response.json({ total: tasks.length, completed: tasks.filter((task) => task.completed_at).length, in_progress: tasks.filter((task) => task.status === 'in_progress').length, overdue: tasks.filter((task) => task.due_date && task.due_date < new Date().toISOString().slice(0, 10) && !task.completed_at).length });
    } catch (error) { next(error); }
  });

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
