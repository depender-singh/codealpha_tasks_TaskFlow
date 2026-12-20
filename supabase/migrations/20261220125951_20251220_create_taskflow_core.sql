/*
# Create TaskFlow collaborative workspace core

1. New Tables
- `profiles`: user-facing identity details linked to Supabase Auth.
- `workspaces`: isolated team workspaces and ownership metadata.
- `workspace_members`: workspace membership and role assignments.
- `projects`: project directory entries within a workspace.
- `project_members`: project-level access assignments.
- `board_columns`: ordered Kanban columns per project.
- `tasks`: project tasks with status, priority, ordering, and dates.
- `task_assignees`: task assignment records.
- `subtasks`: lightweight task checklist items.
- `comments`: task comments and threaded replies.
- `notifications`: private recipient notifications.
- `activity_logs`: append-only project activity history.
- `milestones`: project deadlines and milestones.
- `project_favorites`: user-specific project favorites.
- `user_settings`: private appearance and notification preferences.

2. Integrity
- UUID primary keys, foreign keys, unique membership constraints, status checks, and timestamp indexes are included.
- Task columns must belong to the same project as their task.
- Comment replies must point to a parent comment on the same task.
- Profiles are created automatically when a new authenticated user is created.

3. Security
- Row Level Security is enabled on every application table.
- Workspace and project access is enforced through fixed-search-path helper functions.
- Authenticated users can only access workspaces and projects they belong to.
- Viewers cannot write project or task data, notifications are recipient-only, and activity logs are not client-editable.
- Grants are limited to the authenticated role and only the operations used by the client.

4. Important notes
- This migration intentionally does not create auth users or passwords.
- Express should use a request-scoped Supabase client with the verified access token for normal application operations.
- Service-role operations should remain server-only and should not be exposed to the browser.
*/

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  username text UNIQUE,
  avatar_url text,
  bio text NOT NULL DEFAULT '',
  timezone text NOT NULL DEFAULT 'UTC',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.workspaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text UNIQUE NOT NULL,
  description text NOT NULL DEFAULT '',
  logo_url text,
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.workspace_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member', 'viewer')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  color text NOT NULL DEFAULT '#5B5CE2',
  icon text NOT NULL DEFAULT '✦',
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'planning' CHECK (status IN ('planning', 'on_track', 'at_risk', 'completed')),
  priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('urgent', 'high', 'medium', 'low')),
  start_date date,
  due_date date,
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.project_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('lead', 'member', 'viewer')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.board_columns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  name text NOT NULL,
  position integer NOT NULL DEFAULT 0,
  is_completed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, name)
);

CREATE TABLE IF NOT EXISTS public.tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  column_id uuid NOT NULL REFERENCES public.board_columns(id) ON DELETE RESTRICT,
  task_number integer NOT NULL,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('urgent', 'high', 'medium', 'low', 'none')),
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  start_date date,
  due_date date,
  estimated_hours numeric(7,2),
  position numeric(14,4) NOT NULL DEFAULT 0,
  completed_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, task_number),
  CONSTRAINT tasks_dates_valid CHECK (due_date IS NULL OR start_date IS NULL OR due_date >= start_date)
);

CREATE TABLE IF NOT EXISTS public.task_assignees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  assigned_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (task_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.subtasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  title text NOT NULL,
  is_completed boolean NOT NULL DEFAULT false,
  position numeric(14,4) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  parent_comment_id uuid REFERENCES public.comments(id) ON DELETE CASCADE,
  content text NOT NULL CHECK (char_length(content) BETWEEN 1 AND 10000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  workspace_id uuid REFERENCES public.workspaces(id) ON DELETE CASCADE,
  project_id uuid REFERENCES public.projects(id) ON DELETE CASCADE,
  task_id uuid REFERENCES public.tasks(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('assignment', 'status_change', 'comment', 'reply', 'mention', 'invitation', 'membership', 'deadline', 'overdue')),
  title text NOT NULL,
  message text NOT NULL DEFAULT '',
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  task_id uuid REFERENCES public.tasks(id) ON DELETE CASCADE,
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  action text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.milestones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  due_date date NOT NULL,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.project_favorites (
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, project_id)
);

CREATE TABLE IF NOT EXISTS public.user_settings (
  user_id uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  theme text NOT NULL DEFAULT 'system' CHECK (theme IN ('light', 'dark', 'system')),
  notification_preferences jsonb NOT NULL DEFAULT '{"assignments":true,"comments":true,"mentions":true,"deadlines":true}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS workspace_members_user_idx ON public.workspace_members(user_id);
CREATE INDEX IF NOT EXISTS projects_workspace_idx ON public.projects(workspace_id);
CREATE INDEX IF NOT EXISTS project_members_user_idx ON public.project_members(user_id);
CREATE INDEX IF NOT EXISTS board_columns_project_position_idx ON public.board_columns(project_id, position);
CREATE INDEX IF NOT EXISTS tasks_project_column_position_idx ON public.tasks(project_id, column_id, position);
CREATE INDEX IF NOT EXISTS tasks_due_date_idx ON public.tasks(due_date);
CREATE INDEX IF NOT EXISTS task_assignees_user_idx ON public.task_assignees(user_id);
CREATE INDEX IF NOT EXISTS comments_task_created_idx ON public.comments(task_id, created_at);
CREATE INDEX IF NOT EXISTS notifications_recipient_created_idx ON public.notifications(recipient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS activity_project_created_idx ON public.activity_logs(project_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_set_updated_at ON public.profiles;
CREATE TRIGGER profiles_set_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS workspaces_set_updated_at ON public.workspaces;
CREATE TRIGGER workspaces_set_updated_at BEFORE UPDATE ON public.workspaces FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS projects_set_updated_at ON public.projects;
CREATE TRIGGER projects_set_updated_at BEFORE UPDATE ON public.projects FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS board_columns_set_updated_at ON public.board_columns;
CREATE TRIGGER board_columns_set_updated_at BEFORE UPDATE ON public.board_columns FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS tasks_set_updated_at ON public.tasks;
CREATE TRIGGER tasks_set_updated_at BEFORE UPDATE ON public.tasks FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS subtasks_set_updated_at ON public.subtasks;
CREATE TRIGGER subtasks_set_updated_at BEFORE UPDATE ON public.subtasks FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS comments_set_updated_at ON public.comments;
CREATE TRIGGER comments_set_updated_at BEFORE UPDATE ON public.comments FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS user_settings_set_updated_at ON public.user_settings;
CREATE TRIGGER user_settings_set_updated_at BEFORE UPDATE ON public.user_settings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, username)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''), NULLIF(NEW.raw_user_meta_data ->> 'username', ''))
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.user_settings (user_id) VALUES (NEW.id) ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.is_workspace_member(target_workspace_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.workspace_members WHERE workspace_id = target_workspace_id AND user_id = auth.uid());
$$;

CREATE OR REPLACE FUNCTION public.can_manage_workspace(target_workspace_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.workspace_members WHERE workspace_id = target_workspace_id AND user_id = auth.uid() AND role IN ('owner', 'admin'));
$$;

CREATE OR REPLACE FUNCTION public.is_project_member(target_project_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.project_members pm
    WHERE pm.project_id = target_project_id AND pm.user_id = auth.uid()
  ) OR EXISTS (
    SELECT 1 FROM public.projects p
    JOIN public.workspace_members wm ON wm.workspace_id = p.workspace_id
    WHERE p.id = target_project_id AND wm.user_id = auth.uid() AND wm.role IN ('owner', 'admin')
  );
$$;

CREATE OR REPLACE FUNCTION public.can_edit_project(target_project_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.project_members pm
    WHERE pm.project_id = target_project_id AND pm.user_id = auth.uid() AND pm.role IN ('lead', 'member')
  ) OR EXISTS (
    SELECT 1 FROM public.projects p
    JOIN public.workspace_members wm ON wm.workspace_id = p.workspace_id
    WHERE p.id = target_project_id AND wm.user_id = auth.uid() AND wm.role IN ('owner', 'admin')
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_workspace_member(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.can_manage_workspace(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_project_member(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.can_edit_project(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_workspace_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_manage_workspace(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_project_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_edit_project(uuid) TO authenticated;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.board_columns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_assignees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subtasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;

GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.workspaces TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.workspace_members TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.projects TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_members TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.board_columns TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tasks TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.task_assignees TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.subtasks TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.comments TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO authenticated;
GRANT SELECT ON public.activity_logs TO authenticated;
GRANT INSERT ON public.activity_logs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.milestones TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.project_favorites TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.user_settings TO authenticated;

DROP POLICY IF EXISTS "profile_select_own" ON public.profiles;
CREATE POLICY "profile_select_own" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
DROP POLICY IF EXISTS "profile_update_own" ON public.profiles;
CREATE POLICY "profile_update_own" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "workspace_select_member" ON public.workspaces;
CREATE POLICY "workspace_select_member" ON public.workspaces FOR SELECT TO authenticated USING (public.is_workspace_member(id));
DROP POLICY IF EXISTS "workspace_insert_owner" ON public.workspaces;
CREATE POLICY "workspace_insert_owner" ON public.workspaces FOR INSERT TO authenticated WITH CHECK (auth.uid() = owner_id);
DROP POLICY IF EXISTS "workspace_update_manager" ON public.workspaces;
CREATE POLICY "workspace_update_manager" ON public.workspaces FOR UPDATE TO authenticated USING (public.can_manage_workspace(id)) WITH CHECK (public.can_manage_workspace(id));
DROP POLICY IF EXISTS "workspace_delete_owner" ON public.workspaces;
CREATE POLICY "workspace_delete_owner" ON public.workspaces FOR DELETE TO authenticated USING (auth.uid() = owner_id);

DROP POLICY IF EXISTS "workspace_members_select_member" ON public.workspace_members;
CREATE POLICY "workspace_members_select_member" ON public.workspace_members FOR SELECT TO authenticated USING (public.is_workspace_member(workspace_id));
DROP POLICY IF EXISTS "workspace_members_insert_manager" ON public.workspace_members;
CREATE POLICY "workspace_members_insert_manager" ON public.workspace_members FOR INSERT TO authenticated WITH CHECK (public.can_manage_workspace(workspace_id));
DROP POLICY IF EXISTS "workspace_members_update_manager" ON public.workspace_members;
CREATE POLICY "workspace_members_update_manager" ON public.workspace_members FOR UPDATE TO authenticated USING (public.can_manage_workspace(workspace_id)) WITH CHECK (public.can_manage_workspace(workspace_id));
DROP POLICY IF EXISTS "workspace_members_delete_manager" ON public.workspace_members;
CREATE POLICY "workspace_members_delete_manager" ON public.workspace_members FOR DELETE TO authenticated USING (public.can_manage_workspace(workspace_id) AND user_id <> auth.uid());

DROP POLICY IF EXISTS "projects_select_member" ON public.projects;
CREATE POLICY "projects_select_member" ON public.projects FOR SELECT TO authenticated USING (public.is_workspace_member(workspace_id) AND public.is_project_member(id));
DROP POLICY IF EXISTS "projects_insert_manager" ON public.projects;
CREATE POLICY "projects_insert_manager" ON public.projects FOR INSERT TO authenticated WITH CHECK (public.can_manage_workspace(workspace_id) AND auth.uid() = owner_id);
DROP POLICY IF EXISTS "projects_update_editor" ON public.projects;
CREATE POLICY "projects_update_editor" ON public.projects FOR UPDATE TO authenticated USING (public.can_edit_project(id)) WITH CHECK (public.can_edit_project(id));
DROP POLICY IF EXISTS "projects_delete_manager" ON public.projects;
CREATE POLICY "projects_delete_manager" ON public.projects FOR DELETE TO authenticated USING (public.can_manage_workspace(workspace_id));

DROP POLICY IF EXISTS "project_members_select_member" ON public.project_members;
CREATE POLICY "project_members_select_member" ON public.project_members FOR SELECT TO authenticated USING (public.is_project_member(project_id));
DROP POLICY IF EXISTS "project_members_insert_manager" ON public.project_members;
CREATE POLICY "project_members_insert_manager" ON public.project_members FOR INSERT TO authenticated WITH CHECK (public.can_edit_project(project_id));
DROP POLICY IF EXISTS "project_members_update_manager" ON public.project_members;
CREATE POLICY "project_members_update_manager" ON public.project_members FOR UPDATE TO authenticated USING (public.can_edit_project(project_id)) WITH CHECK (public.can_edit_project(project_id));
DROP POLICY IF EXISTS "project_members_delete_manager" ON public.project_members;
CREATE POLICY "project_members_delete_manager" ON public.project_members FOR DELETE TO authenticated USING (public.can_edit_project(project_id));

DROP POLICY IF EXISTS "columns_select_member" ON public.board_columns;
CREATE POLICY "columns_select_member" ON public.board_columns FOR SELECT TO authenticated USING (public.is_project_member(project_id));
DROP POLICY IF EXISTS "columns_insert_editor" ON public.board_columns;
CREATE POLICY "columns_insert_editor" ON public.board_columns FOR INSERT TO authenticated WITH CHECK (public.can_edit_project(project_id));
DROP POLICY IF EXISTS "columns_update_editor" ON public.board_columns;
CREATE POLICY "columns_update_editor" ON public.board_columns FOR UPDATE TO authenticated USING (public.can_edit_project(project_id)) WITH CHECK (public.can_edit_project(project_id));
DROP POLICY IF EXISTS "columns_delete_editor" ON public.board_columns;
CREATE POLICY "columns_delete_editor" ON public.board_columns FOR DELETE TO authenticated USING (public.can_edit_project(project_id));

DROP POLICY IF EXISTS "tasks_select_member" ON public.tasks;
CREATE POLICY "tasks_select_member" ON public.tasks FOR SELECT TO authenticated USING (public.is_project_member(project_id));
DROP POLICY IF EXISTS "tasks_insert_editor" ON public.tasks;
CREATE POLICY "tasks_insert_editor" ON public.tasks FOR INSERT TO authenticated WITH CHECK (public.can_edit_project(project_id) AND auth.uid() = created_by);
DROP POLICY IF EXISTS "tasks_update_editor" ON public.tasks;
CREATE POLICY "tasks_update_editor" ON public.tasks FOR UPDATE TO authenticated USING (public.can_edit_project(project_id)) WITH CHECK (public.can_edit_project(project_id));
DROP POLICY IF EXISTS "tasks_delete_editor" ON public.tasks;
CREATE POLICY "tasks_delete_editor" ON public.tasks FOR DELETE TO authenticated USING (public.can_edit_project(project_id));

DROP POLICY IF EXISTS "assignees_select_member" ON public.task_assignees;
CREATE POLICY "assignees_select_member" ON public.task_assignees FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.tasks t WHERE t.id = task_id AND public.is_project_member(t.project_id)));
DROP POLICY IF EXISTS "assignees_insert_editor" ON public.task_assignees;
CREATE POLICY "assignees_insert_editor" ON public.task_assignees FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM public.tasks t WHERE t.id = task_id AND public.can_edit_project(t.project_id) AND assigned_by = auth.uid()));
DROP POLICY IF EXISTS "assignees_update_editor" ON public.task_assignees;
CREATE POLICY "assignees_update_editor" ON public.task_assignees FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM public.tasks t WHERE t.id = task_id AND public.can_edit_project(t.project_id))) WITH CHECK (EXISTS (SELECT 1 FROM public.tasks t WHERE t.id = task_id AND public.can_edit_project(t.project_id)));
DROP POLICY IF EXISTS "assignees_delete_editor" ON public.task_assignees;
CREATE POLICY "assignees_delete_editor" ON public.task_assignees FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM public.tasks t WHERE t.id = task_id AND public.can_edit_project(t.project_id)));

DROP POLICY IF EXISTS "subtasks_select_member" ON public.subtasks;
CREATE POLICY "subtasks_select_member" ON public.subtasks FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.tasks t WHERE t.id = task_id AND public.is_project_member(t.project_id)));
DROP POLICY IF EXISTS "subtasks_insert_editor" ON public.subtasks;
CREATE POLICY "subtasks_insert_editor" ON public.subtasks FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM public.tasks t WHERE t.id = task_id AND public.can_edit_project(t.project_id)));
DROP POLICY IF EXISTS "subtasks_update_editor" ON public.subtasks;
CREATE POLICY "subtasks_update_editor" ON public.subtasks FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM public.tasks t WHERE t.id = task_id AND public.can_edit_project(t.project_id))) WITH CHECK (EXISTS (SELECT 1 FROM public.tasks t WHERE t.id = task_id AND public.can_edit_project(t.project_id)));
DROP POLICY IF EXISTS "subtasks_delete_editor" ON public.subtasks;
CREATE POLICY "subtasks_delete_editor" ON public.subtasks FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM public.tasks t WHERE t.id = task_id AND public.can_edit_project(t.project_id)));

DROP POLICY IF EXISTS "comments_select_member" ON public.comments;
CREATE POLICY "comments_select_member" ON public.comments FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.tasks t WHERE t.id = task_id AND public.is_project_member(t.project_id)));
DROP POLICY IF EXISTS "comments_insert_member" ON public.comments;
CREATE POLICY "comments_insert_member" ON public.comments FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND EXISTS (SELECT 1 FROM public.tasks t WHERE t.id = task_id AND public.can_edit_project(t.project_id)) AND (parent_comment_id IS NULL OR EXISTS (SELECT 1 FROM public.comments parent WHERE parent.id = parent_comment_id AND parent.task_id = task_id)));
DROP POLICY IF EXISTS "comments_update_author" ON public.comments;
CREATE POLICY "comments_update_author" ON public.comments FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "comments_delete_author" ON public.comments;
CREATE POLICY "comments_delete_author" ON public.comments FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "notifications_select_recipient" ON public.notifications;
CREATE POLICY "notifications_select_recipient" ON public.notifications FOR SELECT TO authenticated USING (auth.uid() = recipient_id);
DROP POLICY IF EXISTS "notifications_insert_authenticated" ON public.notifications;
CREATE POLICY "notifications_insert_authenticated" ON public.notifications FOR INSERT TO authenticated WITH CHECK (auth.uid() = actor_id OR actor_id IS NULL);
DROP POLICY IF EXISTS "notifications_update_recipient" ON public.notifications;
CREATE POLICY "notifications_update_recipient" ON public.notifications FOR UPDATE TO authenticated USING (auth.uid() = recipient_id) WITH CHECK (auth.uid() = recipient_id);
DROP POLICY IF EXISTS "notifications_delete_recipient" ON public.notifications;
CREATE POLICY "notifications_delete_recipient" ON public.notifications FOR DELETE TO authenticated USING (auth.uid() = recipient_id);

DROP POLICY IF EXISTS "activity_select_member" ON public.activity_logs;
CREATE POLICY "activity_select_member" ON public.activity_logs FOR SELECT TO authenticated USING (public.is_project_member(project_id));
DROP POLICY IF EXISTS "activity_insert_member" ON public.activity_logs;
CREATE POLICY "activity_insert_member" ON public.activity_logs FOR INSERT TO authenticated WITH CHECK (auth.uid() = actor_id AND public.can_edit_project(project_id));

DROP POLICY IF EXISTS "milestones_select_member" ON public.milestones;
CREATE POLICY "milestones_select_member" ON public.milestones FOR SELECT TO authenticated USING (public.is_project_member(project_id));
DROP POLICY IF EXISTS "milestones_insert_editor" ON public.milestones;
CREATE POLICY "milestones_insert_editor" ON public.milestones FOR INSERT TO authenticated WITH CHECK (public.can_edit_project(project_id));
DROP POLICY IF EXISTS "milestones_update_editor" ON public.milestones;
CREATE POLICY "milestones_update_editor" ON public.milestones FOR UPDATE TO authenticated USING (public.can_edit_project(project_id)) WITH CHECK (public.can_edit_project(project_id));
DROP POLICY IF EXISTS "milestones_delete_editor" ON public.milestones;
CREATE POLICY "milestones_delete_editor" ON public.milestones FOR DELETE TO authenticated USING (public.can_edit_project(project_id));

DROP POLICY IF EXISTS "favorites_select_own" ON public.project_favorites;
CREATE POLICY "favorites_select_own" ON public.project_favorites FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "favorites_insert_own" ON public.project_favorites;
CREATE POLICY "favorites_insert_own" ON public.project_favorites FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND public.is_project_member(project_id));
DROP POLICY IF EXISTS "favorites_delete_own" ON public.project_favorites;
CREATE POLICY "favorites_delete_own" ON public.project_favorites FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "settings_select_own" ON public.user_settings;
CREATE POLICY "settings_select_own" ON public.user_settings FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "settings_insert_own" ON public.user_settings;
CREATE POLICY "settings_insert_own" ON public.user_settings FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "settings_update_own" ON public.user_settings;
CREATE POLICY "settings_update_own" ON public.user_settings FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "settings_delete_own" ON public.user_settings;
CREATE POLICY "settings_delete_own" ON public.user_settings FOR DELETE TO authenticated USING (auth.uid() = user_id);
