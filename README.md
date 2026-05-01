# TaskTeam — Team Task Manager

A full-stack Team Task Manager built on **React + Vite + Tailwind** with a managed backend (Postgres + Auth + RLS) provided by **Lovable Cloud**. Includes JWT-based authentication, role-based access control, projects, tasks, and a live dashboard.

## Features
- Email/password authentication
- Role-based access control (`admin` / `member`) via a dedicated `user_roles` table
- Project CRUD (admin only) with team member management
- Task CRUD with status, due date, and assignee
- Members can change status only on tasks assigned to them (enforced by RLS)
- Dashboard with totals, completed, pending, and overdue counters + filters
- Sidebar navigation, responsive mobile bottom nav, status badges, loading & error states

## Tech Stack
- React 18 + Vite + TypeScript
- Tailwind CSS + shadcn/ui
- React Router
- Lovable Cloud (managed Postgres, Auth, Edge Functions)
- `@supabase/supabase-js` for typed data access
- Zod for input validation

## Project Structure
```
src/
  components/        UI building blocks (layout, status badge, protected route)
  hooks/useAuth.tsx  Auth context with role lookup
  integrations/      Auto-generated Supabase client + types
  pages/             Auth, Dashboard, Projects, Tasks, NotFound
supabase/            Migrations, config
```

## Environment Variables
These are auto-managed by Lovable Cloud:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`
- `VITE_SUPABASE_PROJECT_ID`

## Database Schema
- `profiles(id, full_name, email)` — auto-populated on signup
- `user_roles(user_id, role)` — `admin` | `member`
- `projects(id, name, description, created_by, created_at)`
- `project_members(project_id, user_id)`
- `tasks(id, project_id, title, description, status, due_date, assigned_to, created_by)`

RLS policies enforce: admins manage projects/tasks/members; members read only what they belong to and can update only the status of tasks assigned to them.

## Promoting the First Admin
All new signups default to `member`. To promote yourself:
1. Sign up an account in the app.
2. Open **Cloud → Database → user_roles** in Lovable.
3. Insert a row with your `user_id` and `role = 'admin'` (or change your existing row).
4. Refresh the app — admin controls appear immediately.

## Local Development
```bash
bun install
bun run dev
```

## Deployment
Click **Publish** in the Lovable editor. Backend (database, auth, functions) deploys automatically. For custom domains, see Project Settings → Domains.

## API (via Supabase client)
All data access goes through the typed Supabase client with Row Level Security:
- `auth`: `supabase.auth.signUp`, `signInWithPassword`, `signOut`
- `projects`: `supabase.from('projects').select/insert/update/delete`
- `tasks`: `supabase.from('tasks').select/insert/update/delete`
- `project_members`: `supabase.from('project_members').select/insert/delete`
- `profiles` / `user_roles`: read for assignment + role checks