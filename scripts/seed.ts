import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

const target = process.env.SEED_TARGET;
if (target !== 'demo') {
  throw new Error('Seeding is disabled by default. Set SEED_TARGET=demo to seed a designated demo database.');
}

const url = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceRoleKey) throw new Error('Supabase server configuration is missing');

const supabase = createClient(url, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });
const seedEmail = 'demo.owner@taskflow.app';
const { data: existing } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
let user = existing.users.find((candidate) => candidate.email === seedEmail);
if (!user) {
  const result = await supabase.auth.admin.createUser({ email: seedEmail, password: crypto.randomUUID(), email_confirm: true, user_metadata: { full_name: 'Alex Morgan', username: 'alexmorgan' } });
  if (result.error || !result.data.user) throw result.error ?? new Error('Unable to create demo user');
  user = result.data.user;
}
const workspace = await supabase.from('workspaces').upsert({ name: 'FlowTask App', slug: 'flowtask-demo', description: 'A focused workspace for the TaskFlow demo.', owner_id: user.id }, { onConflict: 'slug' }).select().maybeSingle();
if (workspace.error || !workspace.data) throw workspace.error ?? new Error('Unable to create demo workspace');
await supabase.from('workspace_members').upsert({ workspace_id: workspace.data.id, user_id: user.id, role: 'owner' }, { onConflict: 'workspace_id,user_id' });
console.log(`Seeded demo workspace ${workspace.data.id}. Add related projects and tasks through the authenticated API.`);
