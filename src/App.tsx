import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Activity,
  Archive,
  ArrowDown,
  ArrowUp,
  Bell,
  BellRing,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock3,
  Command,
  Copy,
  FolderKanban,
  Hash,
  LayoutDashboard,
  ListChecks,
  Menu,
  MessageSquare,
  MoreHorizontal,
  Paperclip,
  Plus,
  RotateCcw,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Target,
  Users,
  X,
  Zap,
} from 'lucide-react';

type View = 'Dashboard' | 'My tasks' | 'Projects' | 'Calendar' | 'Inbox' | 'Team' | 'Reports' | 'Settings';
type Status = 'Backlog' | 'In progress' | 'In review' | 'Done';
type Priority = 'Urgent' | 'High' | 'Medium' | 'Low';

type Person = {
  id: string;
  name: string;
  initials: string;
  color: string;
  role: string;
};

type Project = {
  id: string;
  name: string;
  icon: string;
  color: string;
  description: string;
  status: 'On track' | 'At risk' | 'Planning';
};

type Task = {
  id: string;
  title: string;
  projectId: string;
  status: Status;
  priority: Priority;
  assigneeId: string;
  due: string;
  comments: number;
  labels: string[];
  description: string;
  completed: boolean;
};

type Comment = {
  id: string;
  taskId: string;
  authorId: string;
  content: string;
  createdAt: string;
};

const people: Person[] = [
  { id: 'alex', name: 'Alex Morgan', initials: 'AM', color: '#5b5ce2', role: 'Workspace admin' },
  { id: 'sarah', name: 'Sarah Kim', initials: 'SK', color: '#0e9f6e', role: 'Product designer' },
  { id: 'tom', name: 'Tom Benson', initials: 'TB', color: '#d99016', role: 'Frontend engineer' },
  { id: 'lisa', name: 'Lisa Rao', initials: 'LR', color: '#8b5cf6', role: 'QA engineer' },
  { id: 'mike', name: 'Mike Johnson', initials: 'MJ', color: '#d94b58', role: 'Backend engineer' },
];

const projects: Project[] = [
  { id: 'flowtask', name: 'FlowTask App', icon: '⚡', color: '#5b5ce2', description: 'Build a calmer, faster way for teams to deliver great work.', status: 'On track' },
  { id: 'brand', name: 'Brand Refresh', icon: '✦', color: '#1eaa78', description: 'A sharper identity for the next chapter of TaskFlow.', status: 'At risk' },
  { id: 'api', name: 'API Integration', icon: '◈', color: '#e4a629', description: 'Connect the workspace to the tools teams already use.', status: 'On track' },
  { id: 'mobile', name: 'Mobile App', icon: '▣', color: '#8b5cf6', description: 'TaskFlow on the move, built for quick updates and clarity.', status: 'Planning' },
];

const initialTasks: Task[] = [
  { id: 'TF-104', title: 'Redesign onboarding flow', projectId: 'flowtask', status: 'In progress', priority: 'High', assigneeId: 'alex', due: 'Mar 28', comments: 4, labels: ['Design', 'Growth'], description: 'Create a focused first-run experience that gets new teams to their first project quickly.', completed: false },
  { id: 'TF-103', title: 'API documentation update', projectId: 'api', status: 'In review', priority: 'Medium', assigneeId: 'sarah', due: 'Mar 30', comments: 2, labels: ['Docs'], description: 'Bring the public API examples in line with the current authentication flow.', completed: false },
  { id: 'TF-102', title: 'Fix checkout bug #438', projectId: 'flowtask', status: 'In progress', priority: 'Urgent', assigneeId: 'tom', due: 'Mar 27', comments: 7, labels: ['Bug', 'Payments'], description: 'Resolve the duplicate request issue on slow mobile connections.', completed: false },
  { id: 'TF-101', title: 'Mobile responsive testing', projectId: 'mobile', status: 'Backlog', priority: 'Low', assigneeId: 'lisa', due: 'Apr 05', comments: 1, labels: ['QA'], description: 'Run the responsive checklist across the primary TaskFlow surfaces.', completed: false },
  { id: 'TF-100', title: 'User analytics dashboard', projectId: 'flowtask', status: 'Done', priority: 'High', assigneeId: 'alex', due: 'Mar 24', comments: 5, labels: ['Analytics'], description: 'Give teams a simple view of how work moves through the workspace.', completed: true },
  { id: 'TF-099', title: 'Design system color audit', projectId: 'brand', status: 'Backlog', priority: 'Medium', assigneeId: 'sarah', due: 'Apr 08', comments: 3, labels: ['Design system'], description: 'Check contrast and naming across the shared palette.', completed: false },
  { id: 'TF-098', title: 'Prepare launch assets', projectId: 'brand', status: 'In review', priority: 'High', assigneeId: 'mike', due: 'Apr 02', comments: 6, labels: ['Launch'], description: 'Package the campaign assets for review by the launch team.', completed: false },
  { id: 'TF-097', title: 'QA permissions matrix', projectId: 'api', status: 'Done', priority: 'Urgent', assigneeId: 'lisa', due: 'Mar 22', comments: 4, labels: ['Security'], description: 'Verify member, admin, and viewer access across the API surface.', completed: true },
];

const initialComments: Comment[] = [
  { id: 'c1', taskId: 'TF-104', authorId: 'sarah', content: 'The direction feels much clearer. I left two notes on the empty states.', createdAt: '18 min ago' },
  { id: 'c2', taskId: 'TF-104', authorId: 'alex', content: 'Nice, I will fold those into the next pass before standup.', createdAt: '10 min ago' },
  { id: 'c3', taskId: 'TF-102', authorId: 'tom', content: 'I can reproduce this only when the connection drops between requests.', createdAt: '1 hr ago' },
];

const navItems: Array<{ label: View; icon: typeof LayoutDashboard }> = [
  { label: 'Dashboard', icon: LayoutDashboard },
  { label: 'My tasks', icon: ListChecks },
  { label: 'Projects', icon: FolderKanban },
  { label: 'Calendar', icon: CalendarDays },
  { label: 'Inbox', icon: MessageSquare },
  { label: 'Team', icon: Users },
  { label: 'Reports', icon: Activity },
  { label: 'Settings', icon: Settings },
];

const statusOrder: Status[] = ['Backlog', 'In progress', 'In review', 'Done'];
const statusStyles: Record<Status, string> = {
  Backlog: 'bg-slate-100 text-slate-600',
  'In progress': 'bg-indigo-50 text-indigo-600',
  'In review': 'bg-amber-50 text-amber-700',
  Done: 'bg-emerald-50 text-emerald-700',
};
const priorityStyles: Record<Priority, string> = {
  Urgent: 'text-rose-600 bg-rose-50',
  High: 'text-amber-700 bg-amber-50',
  Medium: 'text-indigo-600 bg-indigo-50',
  Low: 'text-emerald-700 bg-emerald-50',
};

function App() {
  const [activeView, setActiveView] = useState<View>('Dashboard');
  const [tasks, setTasks] = useState<Task[]>(() => readStorage('taskflow-tasks', initialTasks));
  const [comments, setComments] = useState<Comment[]>(() => readStorage('taskflow-comments', initialComments));
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [isCreateOpen, setCreateOpen] = useState(false);
  const [isSearchOpen, setSearchOpen] = useState(false);
  const [isMobileNavOpen, setMobileNavOpen] = useState(false);
  const [isDark, setDark] = useState(false);
  const [query, setQuery] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => localStorage.setItem('taskflow-tasks', JSON.stringify(tasks)), [tasks]);
  useEffect(() => localStorage.setItem('taskflow-comments', JSON.stringify(comments)), [comments]);
  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  const selectedTask = tasks.find((task) => task.id === selectedTaskId) ?? null;
  const completedCount = tasks.filter((task) => task.completed).length;
  const inProgressCount = tasks.filter((task) => task.status === 'In progress').length;
  const overdueCount = tasks.filter((task) => ['Mar 22', 'Mar 24', 'Mar 27'].includes(task.due) && !task.completed).length;

  const updateTask = (taskId: string, changes: Partial<Task>) => {
    setTasks((current) => current.map((task) => task.id === taskId ? { ...task, ...changes, completed: changes.status === 'Done' ? true : changes.status ? false : task.completed } : task));
    setToast('Task updated');
  };

  const createTask = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const task: Task = {
      id: `TF-${105 + tasks.length}`,
      title: String(form.get('title') || 'Untitled task'),
      projectId: String(form.get('project') || 'flowtask'),
      status: String(form.get('status') || 'Backlog') as Status,
      priority: String(form.get('priority') || 'Medium') as Priority,
      assigneeId: String(form.get('assignee') || 'alex'),
      due: String(form.get('due') || 'Apr 12'),
      comments: 0,
      labels: ['New'],
      description: String(form.get('description') || 'No description yet.'),
      completed: false,
    };
    setTasks((current) => [task, ...current]);
    setCreateOpen(false);
    setToast(`${task.id} created`);
  };

  const addComment = (taskId: string, content: string) => {
    setComments((current) => [...current, { id: `c${Date.now()}`, taskId, authorId: 'alex', content, createdAt: 'Just now' }]);
    setTasks((current) => current.map((task) => task.id === taskId ? { ...task, comments: task.comments + 1 } : task));
    setToast('Comment added');
  };

  const deleteTask = (taskId: string) => {
    setTasks((current) => current.filter((task) => task.id !== taskId));
    setSelectedTaskId(null);
    setToast('Task archived');
  };

  const goToView = (view: View) => {
    setActiveView(view);
    setMobileNavOpen(false);
  };

  return (
    <div className={isDark ? 'app-shell dark-mode' : 'app-shell'}>
      <aside className={`sidebar ${isMobileNavOpen ? 'sidebar-open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-mark"><Zap size={17} strokeWidth={2.8} /></div>
          <span>TaskFlow</span>
          <button className="icon-button sidebar-close" onClick={() => setMobileNavOpen(false)} aria-label="Close navigation"><X size={17} /></button>
        </div>
        <button className="workspace-switcher"><span className="workspace-logo">F</span><span><strong>FlowTask App</strong><small>Personal workspace</small></span><ChevronDown size={15} /></button>
        <div className="sidebar-section">
          <p className="sidebar-label">Workspace</p>
          <nav className="main-nav">
            {navItems.map(({ label, icon: Icon }) => (
              <button key={label} className={activeView === label ? 'nav-item active' : 'nav-item'} onClick={() => goToView(label)}>
                <Icon size={17} strokeWidth={1.9} /><span>{label}</span>
                {label === 'Inbox' && <em className="nav-count">3</em>}
                {label === 'My tasks' && <em className="nav-count soft">5</em>}
              </button>
            ))}
          </nav>
        </div>
        <div className="sidebar-section projects-section">
          <div className="sidebar-heading"><p className="sidebar-label">Projects</p><button className="tiny-button" onClick={() => goToView('Projects')}><Plus size={14} /></button></div>
          <div className="project-links">
            {projects.map((project) => <button key={project.id} className="project-link" onClick={() => goToView('Projects')}><span style={{ color: project.color }}>{project.icon}</span>{project.name}</button>)}
          </div>
        </div>
        <div className="sidebar-footer">
          <div className="profile-card"><Avatar person={people[0]} size="md" /><div><strong>Alex Morgan</strong><small>Admin</small></div><button className="icon-button"><MoreHorizontal size={17} /></button></div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="topbar-left"><button className="icon-button mobile-menu" onClick={() => setMobileNavOpen(true)}><Menu size={20} /></button><div className="crumbs"><span>Workspace</span><ChevronRight size={14} /><strong>{activeView}</strong></div></div>
          <div className="topbar-actions"><button className="search-trigger" onClick={() => setSearchOpen(true)}><Search size={16} /><span>Search anything</span><kbd><Command size={11} /> K</kbd></button><button className="icon-button" onClick={() => setToast('You are all caught up')} aria-label="Notifications"><Bell size={18} /><i className="notification-dot" /></button><button className="icon-button" onClick={() => setDark((value) => !value)} aria-label="Toggle theme"><Sun size={18} /></button><Avatar person={people[0]} size="sm" /></div>
        </header>

        <div className="page-content">
          {activeView === 'Dashboard' && <Dashboard tasks={tasks} completedCount={completedCount} inProgressCount={inProgressCount} overdueCount={overdueCount} onSelectTask={setSelectedTaskId} onCreate={() => setCreateOpen(true)} />}
          {activeView === 'My tasks' && <MyTasks tasks={tasks} onSelectTask={setSelectedTaskId} onUpdateTask={updateTask} onCreate={() => setCreateOpen(true)} />}
          {activeView === 'Projects' && <ProjectsView tasks={tasks} onCreate={() => setCreateOpen(true)} onSelectTask={setSelectedTaskId} />}
          {activeView === 'Calendar' && <CalendarView tasks={tasks} onSelectTask={setSelectedTaskId} />}
          {activeView === 'Inbox' && <InboxView onSelectTask={setSelectedTaskId} />}
          {activeView === 'Team' && <TeamView tasks={tasks} />}
          {activeView === 'Reports' && <ReportsView tasks={tasks} />}
          {activeView === 'Settings' && <SettingsView dark={isDark} onToggleDark={() => setDark((value) => !value)} />}
        </div>
      </main>

      <div className="demo-badge"><span className="live-dot" /> Demo workspace <button onClick={() => { localStorage.removeItem('taskflow-tasks'); localStorage.removeItem('taskflow-comments'); window.location.reload(); }} title="Reset demo data"><RotateCcw size={12} /></button></div>
      {selectedTask && <TaskDrawer task={selectedTask} comments={comments.filter((comment) => comment.taskId === selectedTask.id)} onClose={() => setSelectedTaskId(null)} onUpdate={(changes) => updateTask(selectedTask.id, changes)} onComment={(content) => addComment(selectedTask.id, content)} onDelete={() => deleteTask(selectedTask.id)} />}
      {isCreateOpen && <CreateTaskModal onClose={() => setCreateOpen(false)} onSubmit={createTask} />}
      {isSearchOpen && <SearchModal query={query} setQuery={setQuery} tasks={tasks} onClose={() => { setSearchOpen(false); setQuery(''); }} onSelect={(taskId) => { setSelectedTaskId(taskId); setSearchOpen(false); setQuery(''); }} />}
      {toast && <div className="toast"><CheckCircle2 size={17} />{toast}<button onClick={() => setToast(null)}><X size={14} /></button></div>}
    </div>
  );
}

function Dashboard({ tasks, completedCount, inProgressCount, overdueCount, onSelectTask, onCreate }: { tasks: Task[]; completedCount: number; inProgressCount: number; overdueCount: number; onSelectTask: (id: string) => void; onCreate: () => void }) {
  const progress = Math.round((completedCount / tasks.length) * 100);
  const weekValues = [42, 54, 38, 71, 58, 47, 64];
  return <>
    <div className="page-heading"><div><p className="eyebrow">Thursday, March 27, 2025</p><h1>Good morning, Alex <span className="wave">✦</span></h1><p className="muted">Here is what is happening across your workspace today.</p></div><button className="primary-button" onClick={onCreate}><Plus size={17} /> New task</button></div>
    <div className="metric-grid">
      <MetricCard label="Total tasks" value={tasks.length} change="+8 this week" icon={ListChecks} tone="indigo" />
      <MetricCard label="Completed" value={completedCount} change={`${progress}% of total`} icon={CheckCircle2} tone="green" />
      <MetricCard label="In progress" value={inProgressCount} change="+3 new" icon={Clock3} tone="amber" />
      <MetricCard label="Overdue" value={overdueCount} change="Needs attention" icon={BellRing} tone="red" />
    </div>
    <div className="content-grid dashboard-grid">
      <section className="panel chart-panel"><div className="panel-heading"><div><h2>Task progress</h2><p>Weekly activity overview</p></div><button className="select-button">This week <ChevronDown size={14} /></button></div><div className="chart-area"><div className="chart-y"><span>80</span><span>60</span><span>40</span><span>20</span><span>0</span></div><div className="chart"><div className="chart-grid-lines"><i /><i /><i /><i /><i /></div><div className="bars">{weekValues.map((value, index) => <div className="bar-group" key={index}><div className="bar-track"><div className="bar-fill" style={{ height: `${value}%` }} /></div><span>{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][index]}</span></div>)}</div></div></div></section>
      <section className="panel status-panel"><div className="panel-heading"><div><h2>By status</h2><p>Task distribution</p></div><MoreHorizontal size={17} className="muted-icon" /></div><div className="donut-wrap"><div className="donut" style={{ background: `conic-gradient(#5b5ce2 0 ${Math.max(8, progress)}%, #1eaa78 ${progress}% 68%, #e4a629 68% 83%, #e5e7eb 83% 100%)` }}><div><strong>{tasks.length}</strong><span>Total</span></div></div></div><div className="status-legend"><Legend color="#1eaa78" label="Completed" value={completedCount} /><Legend color="#5b5ce2" label="In progress" value={inProgressCount} /><Legend color="#e4a629" label="In review" value={tasks.filter((task) => task.status === 'In review').length} /><Legend color="#d5d9e2" label="Backlog" value={tasks.filter((task) => task.status === 'Backlog').length} /></div></section>
    </div>
    <div className="content-grid lower-grid"><section className="panel recent-panel"><div className="panel-heading"><div><h2>Recent tasks</h2><p>Latest activity across your projects</p></div><button className="text-button">View all <ArrowUp size={14} className="rotate-45" /></button></div><div className="task-table"><div className="table-head"><span>Task</span><span>Priority</span><span>Status</span><span>Due</span><span>Assignee</span></div>{tasks.slice(0, 6).map((task) => <TaskRow key={task.id} task={task} onClick={() => onSelectTask(task.id)} />)}</div></section><section className="panel workload-panel"><div className="panel-heading"><div><h2>Team workload</h2><p>Active members · 5 people</p></div><Users size={17} className="muted-icon" /></div><div className="workload-list">{people.slice(1).map((person, index) => <div className="workload-item" key={person.id}><Avatar person={person} size="sm" /><div className="workload-main"><div><strong>{person.name}</strong><span>{[5, 4, 2, 3][index]}/8</span></div><div className="progress-line"><i style={{ width: `${[63, 51, 28, 42][index]}%`, background: person.color }} /></div></div></div>)}</div><div className="sprint-card"><div><span><Target size={13} /> Sprint 14 · Active</span><strong>6/8 tasks done · 2 days left</strong></div><div className="mini-progress"><i /></div></div></section></div>
  </>;
}

function MetricCard({ label, value, change, icon: Icon, tone }: { label: string; value: number; change: string; icon: typeof ListChecks; tone: string }) { return <div className="metric-card"><div className={`metric-icon ${tone}`}><Icon size={18} /></div><div className="metric-content"><span>{label}</span><strong>{value}</strong></div><small className={tone === 'red' ? 'negative' : ''}>{change}</small></div>; }
function Legend({ color, label, value }: { color: string; label: string; value: number }) { return <div className="legend-row"><span><i style={{ background: color }} />{label}</span><strong>{value}</strong></div>; }
function Avatar({ person, size = 'sm' }: { person: Person; size?: 'sm' | 'md' | 'lg' }) { return <span className={`avatar avatar-${size}`} style={{ backgroundColor: person.color }}>{person.initials}</span>; }
function TaskRow({ task, onClick }: { task: Task; onClick: () => void }) { const assignee = people.find((person) => person.id === task.assigneeId) ?? people[0]; return <button className="task-row" onClick={onClick}><span className="task-name"><span className={task.completed ? 'checkbox checked' : 'checkbox'}>{task.completed && <Check size={11} />}</span><span><strong className={task.completed ? 'done-text' : ''}>{task.title}</strong><small>{task.id}</small></span></span><span><em className={`priority-pill ${priorityStyles[task.priority]}`}>{task.priority}</em></span><span><em className={`status-pill ${statusStyles[task.status]}`}>{task.status}</em></span><span className="due-date">{task.due}</span><Avatar person={assignee} size="sm" /></button>; }

function MyTasks({ tasks, onSelectTask, onUpdateTask, onCreate }: { tasks: Task[]; onSelectTask: (id: string) => void; onUpdateTask: (id: string, changes: Partial<Task>) => void; onCreate: () => void }) { const [filter, setFilter] = useState<'All' | 'Today' | 'Upcoming' | 'Completed'>('All'); const visible = tasks.filter((task) => filter === 'All' || (filter === 'Completed' ? task.completed : filter === 'Today' ? task.due === 'Mar 27' : task.due !== 'Mar 27' && !task.completed)); return <><div className="page-heading"><div><p className="eyebrow">Your focus</p><h1>My tasks</h1><p className="muted">Stay close to the work that needs your attention.</p></div><button className="primary-button" onClick={onCreate}><Plus size={17} /> New task</button></div><div className="tabs-row">{['All', 'Today', 'Upcoming', 'Completed'].map((item) => <button className={filter === item ? 'tab active' : 'tab'} onClick={() => setFilter(item as typeof filter)} key={item}>{item}<span>{item === 'All' ? tasks.length : visible.length}</span></button>)}<span className="tabs-spacer" /><button className="filter-button"><SlidersHorizontal size={15} /> Filter</button></div><section className="panel full-panel"><div className="list-toolbar"><div><strong>{visible.length} tasks</strong><span className="muted"> assigned to you</span></div><button className="select-button">Sort: Due date <ChevronDown size={14} /></button></div>{visible.map((task) => <div className="my-task-row" key={task.id}><button className={task.completed ? 'checkbox checked' : 'checkbox'} onClick={() => onUpdateTask(task.id, { status: task.completed ? 'In progress' : 'Done' })}>{task.completed && <Check size={12} />}</button><button className="my-task-main" onClick={() => onSelectTask(task.id)}><span className="task-id">{task.id}</span><strong className={task.completed ? 'done-text' : ''}>{task.title}</strong><small>{projects.find((project) => project.id === task.projectId)?.name}</small></button><em className={`priority-pill ${priorityStyles[task.priority]}`}>{task.priority}</em><em className={`status-pill ${statusStyles[task.status]}`}>{task.status}</em><span className="due-date">{task.due}</span><Avatar person={people.find((person) => person.id === task.assigneeId) ?? people[0]} size="sm" /></div>)}</section></>; }

function ProjectsView({ tasks, onCreate, onSelectTask }: { tasks: Task[]; onCreate: () => void; onSelectTask: (id: string) => void }) { const [selectedProject, setSelectedProject] = useState('flowtask'); const project = projects.find((item) => item.id === selectedProject) ?? projects[0]; const projectTasks = tasks.filter((task) => task.projectId === project.id); return <><div className="page-heading"><div><p className="eyebrow">Workspace directory</p><h1>Projects</h1><p className="muted">Everything your team is moving forward, in one place.</p></div><button className="primary-button" onClick={onCreate}><Plus size={17} /> New project task</button></div><div className="project-toolbar"><div className="view-toggle"><button className="active"><LayoutDashboard size={15} /> Grid</button><button><ListChecks size={15} /> List</button></div><button className="filter-button"><Search size={15} /> Search projects</button><button className="filter-button"><SlidersHorizontal size={15} /> Filter</button></div><div className="project-grid">{projects.map((item) => { const count = tasks.filter((task) => task.projectId === item.id).length; const done = tasks.filter((task) => task.projectId === item.id && task.completed).length; return <button className={selectedProject === item.id ? 'project-card selected' : 'project-card'} key={item.id} onClick={() => setSelectedProject(item.id)}><div className="project-card-top"><span className="project-symbol" style={{ background: `${item.color}14`, color: item.color }}>{item.icon}</span><MoreHorizontal size={18} className="muted-icon" /></div><h3>{item.name}</h3><p>{item.description}</p><div className="project-progress"><div><span>Progress</span><strong>{count ? Math.round((done / count) * 100) : 0}%</strong></div><div className="progress-line"><i style={{ width: `${count ? (done / count) * 100 : 0}%`, background: item.color }} /></div></div><div className="project-card-bottom"><div className="avatar-stack">{people.slice(0, 3).map((person) => <Avatar key={person.id} person={person} size="sm" />)}</div><span className={`project-status ${item.status === 'At risk' ? 'risk' : ''}`}><i />{item.status}</span></div></button>; })}</div><section className="panel project-detail"><div className="project-detail-heading"><div><span className="project-kicker"><span style={{ color: project.color }}>{project.icon}</span> Project overview</span><h2>{project.name}</h2><p>{project.description}</p></div><button className="filter-button"><MoreHorizontal size={17} /> Actions</button></div><div className="project-stat-row"><div><span>Open tasks</span><strong>{projectTasks.filter((task) => !task.completed).length}</strong></div><div><span>Team members</span><strong>8</strong></div><div><span>Target date</span><strong>Apr 12</strong></div><div><span>Health</span><strong className="health-good">On track</strong></div></div><div className="project-task-list"><div className="mini-section-heading"><h3>Recent work</h3><button className="text-button">Open board <ArrowUp size={14} className="rotate-45" /></button></div>{projectTasks.slice(0, 3).map((task) => <TaskRow key={task.id} task={task} onClick={() => onSelectTask(task.id)} />)}</div></section></>; }

function CalendarView({ tasks, onSelectTask }: { tasks: Task[]; onSelectTask: (id: string) => void }) { const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']; const dates = Array.from({ length: 35 }, (_, index) => index - 5); return <><div className="page-heading"><div><p className="eyebrow">Plan the week</p><h1>Calendar</h1><p className="muted">A clear view of deadlines, milestones, and breathing room.</p></div><div className="heading-actions"><button className="filter-button"><ChevronLeft size={15} /> Prev</button><button className="filter-button">Today</button><button className="filter-button">Next <ChevronRight size={15} /></button></div></div><section className="panel calendar-panel"><div className="calendar-toolbar"><div><strong>March 2025</strong><span className="muted"> · Week 13</span></div><div className="view-toggle"><button className="active">Month</button><button>Week</button><button>Agenda</button></div></div><div className="calendar-grid"><div className="calendar-days">{days.map((day) => <span key={day}>{day}</span>)}</div><div className="calendar-cells">{dates.map((date, index) => { const matching = tasks.filter((task) => task.due === `Mar ${date}`); return <div className={date < 1 || date > 31 ? 'calendar-cell muted-cell' : 'calendar-cell'} key={`${date}-${index}`}><span className={date === 27 ? 'today-number' : ''}>{date > 0 && date <= 31 ? date : ''}</span>{matching.map((task) => <button key={task.id} className={`calendar-event ${task.completed ? 'complete-event' : ''}`} onClick={() => onSelectTask(task.id)}><i />{task.title}</button>)}</div>; })}</div></div></section></>; }

function InboxView({ onSelectTask }: { onSelectTask: (id: string) => void }) { const notifications = [{ title: 'Sarah mentioned you in a comment', text: 'The onboarding empty states are ready for review.', time: '18 min ago', icon: MessageSquare, color: 'indigo', task: 'TF-104' }, { title: 'You were assigned a task', text: 'Redesign onboarding flow · FlowTask App', time: '2 hr ago', icon: CheckCircle2, color: 'green', task: 'TF-104' }, { title: 'Deadline tomorrow', text: 'Fix checkout bug #438 needs attention.', time: 'Yesterday', icon: Clock3, color: 'amber', task: 'TF-102' }, { title: 'New project update', text: 'Brand Refresh moved to At risk.', time: 'Yesterday', icon: Activity, color: 'red', task: 'TF-099' }]; return <><div className="page-heading"><div><p className="eyebrow">Stay in the loop</p><h1>Inbox <span className="heading-badge">3 new</span></h1><p className="muted">Mentions, assignments, and updates that need your attention.</p></div><button className="text-button">Mark all as read</button></div><div className="tabs-row"><button className="tab active">All <span>12</span></button><button className="tab">Unread <span>3</span></button><button className="tab">Mentions</button><button className="tab">Assignments</button></div><section className="panel inbox-panel">{notifications.map(({ title, text, time, icon: Icon, color, task }) => <button className="notification-row" key={title} onClick={() => onSelectTask(task)}><span className={`notification-icon ${color}`}><Icon size={17} /></span><span className="notification-copy"><strong>{title}</strong><span>{text}</span><small>{time}</small></span><span className="unread-dot" /></button>)}</section></>; }

function TeamView({ tasks }: { tasks: Task[] }) { return <><div className="page-heading"><div><p className="eyebrow">People and capacity</p><h1>Team</h1><p className="muted">See who is moving work forward and where support is needed.</p></div><button className="primary-button"><Plus size={17} /> Invite member</button></div><div className="team-summary"><div><span>Members</span><strong>12</strong><small>+2 this month</small></div><div><span>Active projects</span><strong>4</strong><small>Across 3 workspaces</small></div><div><span>Tasks in flight</span><strong>{tasks.filter((task) => !task.completed).length}</strong><small>8 due this week</small></div></div><section className="panel team-panel"><div className="list-toolbar"><strong>Workspace members</strong><button className="filter-button"><SlidersHorizontal size={15} /> Filter role</button></div><div className="member-table"><div className="table-head"><span>Member</span><span>Role</span><span>Projects</span><span>Workload</span><span>Status</span></div>{people.map((person, index) => <div className="member-row" key={person.id}><span className="member-info"><Avatar person={person} size="md" /><span><strong>{person.name}</strong><small>{person.name.toLowerCase().replace(' ', '.')}@taskflow.app</small></span></span><span className="role-label">{person.role}</span><span className="project-count">{[4, 3, 4, 2, 5][index]} projects</span><span className="member-workload"><div className="progress-line"><i style={{ width: `${[76, 58, 83, 44, 68][index]}%`, background: person.color }} /></div><small>{[76, 58, 83, 44, 68][index]}%</small></span><span className="online-status"><i />Active</span></div>)}</div></section></>; }

function ReportsView({ tasks }: { tasks: Task[] }) { const statusCounts = statusOrder.map((status) => ({ status, count: tasks.filter((task) => task.status === status).length })); return <><div className="page-heading"><div><p className="eyebrow">Workspace intelligence</p><h1>Reports</h1><p className="muted">Understand your team’s momentum and make better planning decisions.</p></div><button className="filter-button"><ArrowDown size={15} /> Export CSV</button></div><div className="report-metrics"><div className="report-stat"><span>Completion rate</span><strong>{Math.round((tasks.filter((task) => task.completed).length / tasks.length) * 100)}%</strong><small className="positive">↑ 12% vs last week</small></div><div className="report-stat"><span>Avg. cycle time</span><strong>3.4d</strong><small className="positive">↓ 0.8d vs last week</small></div><div className="report-stat"><span>Overdue tasks</span><strong>5</strong><small className="negative">↑ 2 vs last week</small></div><div className="report-stat"><span>Team velocity</span><strong>24</strong><small className="positive">↑ 8% vs last week</small></div></div><div className="content-grid report-grid"><section className="panel report-chart"><div className="panel-heading"><div><h2>Tasks completed</h2><p>Last 6 weeks</p></div><button className="select-button">All projects <ChevronDown size={14} /></button></div><div className="report-bars">{[28, 40, 36, 57, 50, 72].map((value, index) => <div className="report-bar-column" key={index}><div className="report-bar-track"><i style={{ height: `${value}%` }} /></div><span>W{index + 7}</span></div>)}</div></section><section className="panel report-chart"><div className="panel-heading"><div><h2>Tasks by status</h2><p>Current distribution</p></div></div><div className="status-report-list">{statusCounts.map(({ status, count }) => <div key={status}><span><i className={`status-swatch ${status.replace(' ', '-')}`} />{status}</span><strong>{count}</strong><div className="progress-line"><i style={{ width: `${(count / tasks.length) * 100}%` }} /></div></div>)}</div></section></div></>; }

function SettingsView({ dark, onToggleDark }: { dark: boolean; onToggleDark: () => void }) { return <><div className="page-heading"><div><p className="eyebrow">Make TaskFlow yours</p><h1>Settings</h1><p className="muted">Manage your profile, workspace preferences, and notifications.</p></div></div><div className="settings-layout"><nav className="settings-nav"><button className="active"><Users size={16} /> Profile</button><button><Settings size={16} /> Account</button><button><Sun size={16} /> Appearance</button><button><Bell size={16} /> Notifications</button><button><FolderKanban size={16} /> Workspace</button></nav><section className="panel settings-panel"><div className="settings-section"><div className="settings-title"><h2>Profile</h2><p>How you appear to the rest of your workspace.</p></div><div className="settings-form"><div className="profile-edit"><Avatar person={people[0]} size="lg" /><button className="filter-button">Change avatar</button></div><label>Full name<input value="Alex Morgan" readOnly /></label><label>Username<input value="@alexmorgan" readOnly /></label><label>Bio<textarea value="Building thoughtful tools for teams that care about their craft." readOnly /></label><button className="primary-button compact">Save changes</button></div></div><div className="settings-section"><div className="settings-title"><h2>Appearance</h2><p>Choose how TaskFlow looks on this device.</p></div><div className="appearance-option"><div className="appearance-icon"><Sun size={18} /></div><div><strong>Dark mode</strong><span>Use a darker palette for focused work.</span></div><button className={dark ? 'toggle on' : 'toggle'} onClick={onToggleDark}><i /></button></div></div></section></div></>; }

function TaskDrawer({ task, comments, onClose, onUpdate, onComment, onDelete }: { task: Task; comments: Comment[]; onClose: () => void; onUpdate: (changes: Partial<Task>) => void; onComment: (content: string) => void; onDelete: () => void }) { const [comment, setComment] = useState(''); const assignee = people.find((person) => person.id === task.assigneeId) ?? people[0]; const project = projects.find((item) => item.id === task.projectId) ?? projects[0]; const submitComment = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); if (comment.trim()) { onComment(comment.trim()); setComment(''); } }; return <div className="drawer-backdrop" onClick={onClose}><aside className="task-drawer" onClick={(event) => event.stopPropagation()}><div className="drawer-top"><span className="task-id">{task.id}</span><div className="drawer-actions"><button className="icon-button" onClick={() => navigator.clipboard?.writeText(task.id)}><Copy size={16} /></button><button className="icon-button"><MoreHorizontal size={18} /></button><button className="icon-button" onClick={onClose}><X size={19} /></button></div></div><div className="drawer-content"><div className="drawer-main"><div className="project-kicker"><span style={{ color: project.color }}>{project.icon}</span>{project.name}<ChevronRight size={13} /> {task.status}</div><h2>{task.title}</h2><p className="drawer-description">{task.description}</p><div className="drawer-actions-row"><button className={`status-pill button-pill ${statusStyles[task.status]}`} onClick={() => onUpdate({ status: task.status === 'Done' ? 'In progress' : 'Done' })}>{task.status === 'Done' ? <CheckCircle2 size={14} /> : <Circle size={14} />}{task.status === 'Done' ? 'Completed' : 'Mark complete'}</button><button className="filter-button"><Paperclip size={15} /> Attach</button></div><div className="drawer-section"><div className="drawer-section-heading"><h3>Comments <span>{comments.length}</span></h3><button className="text-button">Sort: newest <ChevronDown size={13} /></button></div><form className="comment-form" onSubmit={submitComment}><textarea placeholder="Write a comment or use @ to mention someone" value={comment} onChange={(event) => setComment(event.target.value)} /><div><span><Hash size={14} /> Mention</span><button className="send-button" type="submit">Send <ArrowUp size={14} /></button></div></form><div className="comment-list">{comments.map((item) => { const author = people.find((person) => person.id === item.authorId) ?? people[0]; return <div className="comment" key={item.id}><Avatar person={author} size="sm" /><div><div className="comment-meta"><strong>{author.name}</strong><span>{item.createdAt}</span></div><p>{item.content}</p><button className="reply-button">Reply</button></div></div>; })}{comments.length === 0 && <p className="empty-copy">No comments yet. Start the conversation.</p>}</div></div></div><div className="drawer-side"><div className="detail-block"><span>Assignee</span><button className="assignee-button"><Avatar person={assignee} size="sm" /><strong>{assignee.name}</strong><ChevronDown size={14} /></button></div><div className="detail-block"><span>Priority</span><button className={`priority-pill detail-pill ${priorityStyles[task.priority]}`} onClick={() => onUpdate({ priority: task.priority === 'Urgent' ? 'High' : task.priority === 'High' ? 'Medium' : 'Urgent' })}>{task.priority}<ChevronDown size={13} /></button></div><div className="detail-block"><span>Due date</span><button className="detail-button"><CalendarDays size={15} />{task.due}</button></div><div className="detail-block"><span>Labels</span><div className="label-list">{task.labels.map((label) => <span key={label}>{label}</span>)}<button>+</button></div></div><div className="detail-block"><span>Activity</span><div className="activity-item"><Activity size={15} /><span>Updated status to <strong>{task.status}</strong><small>Today, 9:42 AM</small></span></div><div className="activity-item"><MessageSquare size={15} /><span>{task.comments} comments in this task<small>Last activity 10 min ago</small></span></div></div><button className="danger-button" onClick={onDelete}><Archive size={15} /> Archive task</button></div></div></aside></div>; }

function CreateTaskModal({ onClose, onSubmit }: { onClose: () => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) { return <div className="modal-backdrop" onClick={onClose}><div className="modal" onClick={(event) => event.stopPropagation()}><div className="modal-heading"><div><p className="eyebrow">Quick capture</p><h2>Create a new task</h2></div><button className="icon-button" onClick={onClose}><X size={19} /></button></div><form onSubmit={onSubmit}><label>Task title<input name="title" placeholder="What needs to get done?" autoFocus required /></label><div className="form-grid"><label>Project<select name="project" defaultValue="flowtask">{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label><label>Assignee<select name="assignee" defaultValue="alex">{people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select></label><label>Status<select name="status" defaultValue="Backlog">{statusOrder.map((status) => <option key={status}>{status}</option>)}</select></label><label>Priority<select name="priority" defaultValue="Medium">{(['Urgent', 'High', 'Medium', 'Low'] as Priority[]).map((priority) => <option key={priority}>{priority}</option>)}</select></label></div><label>Due date<input name="due" defaultValue="Apr 12" /></label><label>Description<textarea name="description" placeholder="Add context, links, or acceptance criteria..." /></label><div className="modal-footer"><button type="button" className="filter-button" onClick={onClose}>Cancel</button><button type="submit" className="primary-button">Create task <ArrowUp size={15} /></button></div></form></div></div>; }

function SearchModal({ query, setQuery, tasks, onClose, onSelect }: { query: string; setQuery: (value: string) => void; tasks: Task[]; onClose: () => void; onSelect: (id: string) => void }) { const results = useMemo(() => tasks.filter((task) => `${task.id} ${task.title} ${task.labels.join(' ')}`.toLowerCase().includes(query.toLowerCase())).slice(0, 6), [tasks, query]); return <div className="modal-backdrop search-backdrop" onClick={onClose}><div className="search-modal" onClick={(event) => event.stopPropagation()}><div className="search-input-wrap"><Search size={18} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search tasks, projects, people..." autoFocus /><kbd>ESC</kbd></div><div className="search-results">{query ? results.map((task) => <button key={task.id} onClick={() => onSelect(task.id)}><span className="search-result-icon"><CheckCircle2 size={16} /></span><span><strong>{task.title}</strong><small>{task.id} · {projects.find((project) => project.id === task.projectId)?.name}</small></span><ChevronRight size={15} /></button>) : <div className="search-empty"><Sparkles size={22} /><strong>Search your workspace</strong><span>Find tasks, projects, comments, and teammates instantly.</span></div>}{query && results.length === 0 && <div className="search-empty"><Search size={22} /><strong>No matches found</strong><span>Try a different keyword or task identifier.</span></div>}</div><div className="search-footer"><span><Command size={12} /> K to open</span><span>↑↓ to navigate</span><span>Enter to select</span></div></div></div>; }

function readStorage<T>(key: string, fallback: T): T { try { const value = localStorage.getItem(key); return value ? JSON.parse(value) as T : fallback; } catch { return fallback; } }

export default App;
