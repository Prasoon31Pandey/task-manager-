import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Plus, Trash2, Edit, Loader2, CalendarIcon } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { format } from "date-fns";
import { StatusBadge, TaskStatus } from "@/components/StatusBadge";

interface Task {
  id: string;
  project_id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  due_date: string | null;
  assigned_to: string | null;
  created_by: string;
}
interface Project { id: string; name: string }
interface Profile { id: string; full_name: string | null; email: string | null }
interface Member { project_id: string; user_id: string }

const schema = z.object({
  title: z.string().trim().min(2).max(150),
  description: z.string().trim().max(2000).optional(),
  project_id: z.string().uuid(),
  status: z.enum(["todo", "in_progress", "done"]),
  due_date: z.string().optional(),
  assigned_to: z.string().uuid().optional(),
});

const UNASSIGNED = "__unassigned__";

export default function Tasks() {
  const { isAdmin, user } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [confirmDel, setConfirmDel] = useState<Task | null>(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [projectFilter, setProjectFilter] = useState("all");

  async function load() {
    setLoading(true);
    const [{ data: t }, { data: p }, { data: pr }, { data: m }] = await Promise.all([
      supabase.from("tasks").select("*").order("created_at", { ascending: false }),
      supabase.from("projects").select("id,name").order("name"),
      supabase.from("profiles").select("id,full_name,email"),
      supabase.from("project_members").select("project_id,user_id"),
    ]);
    setTasks((t ?? []) as Task[]);
    setProjects((p ?? []) as Project[]);
    setProfiles((pr ?? []) as Profile[]);
    setMembers((m ?? []) as Member[]);
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  const profileLookup = useMemo(() => Object.fromEntries(profiles.map((p) => [p.id, p])), [profiles]);
  const projectLookup = useMemo(() => Object.fromEntries(projects.map((p) => [p.id, p])), [projects]);

  const filtered = useMemo(() => tasks.filter((t) => {
    if (statusFilter !== "all" && t.status !== statusFilter) return false;
    if (projectFilter !== "all" && t.project_id !== projectFilter) return false;
    return true;
  }), [tasks, statusFilter, projectFilter]);

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const assignedRaw = String(fd.get("assigned_to") ?? "");
    const dueRaw = String(fd.get("due_date") ?? "");
    const parsed = schema.safeParse({
      title: fd.get("title"),
      description: fd.get("description") || undefined,
      project_id: fd.get("project_id"),
      status: fd.get("status"),
      due_date: dueRaw || undefined,
      assigned_to: assignedRaw && assignedRaw !== UNASSIGNED ? assignedRaw : undefined,
    });
    if (!parsed.success) { toast.error(parsed.error.issues[0].message); return; }

    const payload = {
      title: parsed.data.title,
      project_id: parsed.data.project_id,
      status: parsed.data.status,
      assigned_to: parsed.data.assigned_to ?? null,
      due_date: parsed.data.due_date ?? null,
      description: parsed.data.description ?? null,
    };
    if (editing) {
      const { error } = await supabase.from("tasks").update(payload).eq("id", editing.id);
      if (error) return toast.error(error.message);
      toast.success("Task updated");
    } else {
      const { error } = await supabase.from("tasks").insert([{ ...payload, created_by: user!.id }]);
      if (error) return toast.error(error.message);
      toast.success("Task created");
    }
    setOpen(false); setEditing(null); load();
  }

  async function handleDelete() {
    if (!confirmDel) return;
    const { error } = await supabase.from("tasks").delete().eq("id", confirmDel.id);
    if (error) return toast.error(error.message);
    toast.success("Task deleted");
    setConfirmDel(null); load();
  }

  async function changeStatus(t: Task, status: TaskStatus) {
    const { error } = await supabase.from("tasks").update({ status }).eq("id", t.id);
    if (error) return toast.error(error.message);
    setTasks((prev) => prev.map((x) => (x.id === t.id ? { ...x, status } : x)));
  }

  function canEditFull(t: Task) { return isAdmin; }
  function canChangeStatus(t: Task) { return isAdmin || t.assigned_to === user?.id; }

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;

  // Members eligible for selected project
  const formProjectId = (editing?.project_id ?? projects[0]?.id) ?? "";
  const eligibleAssignees = (projId: string) => {
    const ids = new Set(members.filter((m) => m.project_id === projId).map((m) => m.user_id));
    // include creator/admins as always eligible
    return profiles.filter((p) => ids.has(p.id));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="todo">To Do</SelectItem>
              <SelectItem value="in_progress">In Progress</SelectItem>
              <SelectItem value="done">Done</SelectItem>
            </SelectContent>
          </Select>
          <Select value={projectFilter} onValueChange={setProjectFilter}>
            <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All projects</SelectItem>
              {projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        {isAdmin && projects.length > 0 && (
          <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setEditing(null); }}>
            <DialogTrigger asChild>
              <Button><Plus className="h-4 w-4 mr-2" /> New task</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>{editing ? "Edit task" : "New task"}</DialogTitle></DialogHeader>
              <TaskForm
                key={editing?.id ?? "new"}
                editing={editing}
                projects={projects}
                eligibleAssignees={eligibleAssignees}
                onSubmit={handleSave}
                defaultProjectId={editing?.project_id ?? formProjectId}
              />
            </DialogContent>
          </Dialog>
        )}
      </div>

      {filtered.length === 0 ? (
        <Card className="p-10 text-center text-muted-foreground">
          {tasks.length === 0
            ? (isAdmin ? "No tasks yet. Create one to get started." : "No tasks assigned yet.")
            : "No tasks match the current filters."}
        </Card>
      ) : (
        <Card className="divide-y divide-border shadow-[var(--shadow-card)]">
          {filtered.map((t) => {
            const assignee = t.assigned_to ? profileLookup[t.assigned_to] : null;
            return (
              <div key={t.id} className="p-4 flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex-1 min-w-0">
                  <div className="font-medium">{t.title}</div>
                  {t.description && <div className="text-sm text-muted-foreground line-clamp-1">{t.description}</div>}
                  <div className="text-xs text-muted-foreground mt-1 flex flex-wrap gap-x-3 gap-y-1">
                    <span>{projectLookup[t.project_id]?.name ?? "—"}</span>
                    {t.due_date && <span className="flex items-center gap-1"><CalendarIcon className="h-3 w-3" />{format(new Date(t.due_date), "MMM d, yyyy")}</span>}
                    <span>{assignee ? `Assigned to ${assignee.full_name || assignee.email}` : "Unassigned"}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {canChangeStatus(t) ? (
                    <Select value={t.status} onValueChange={(v) => changeStatus(t, v as TaskStatus)}>
                      <SelectTrigger className="w-36 h-8"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="todo">To Do</SelectItem>
                        <SelectItem value="in_progress">In Progress</SelectItem>
                        <SelectItem value="done">Done</SelectItem>
                      </SelectContent>
                    </Select>
                  ) : (
                    <StatusBadge status={t.status} />
                  )}
                  {canEditFull(t) && (
                    <>
                      <Button size="icon" variant="ghost" onClick={() => { setEditing(t); setOpen(true); }}><Edit className="h-4 w-4" /></Button>
                      <Button size="icon" variant="ghost" onClick={() => setConfirmDel(t)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </Card>
      )}

      <AlertDialog open={!!confirmDel} onOpenChange={(o) => !o && setConfirmDel(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete task?</AlertDialogTitle>
            <AlertDialogDescription>“{confirmDel?.title}” will be permanently deleted.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function TaskForm({
  editing, projects, eligibleAssignees, onSubmit, defaultProjectId,
}: {
  editing: Task | null;
  projects: Project[];
  eligibleAssignees: (projId: string) => Profile[];
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  defaultProjectId: string;
}) {
  const [projectId, setProjectId] = useState(editing?.project_id ?? defaultProjectId);
  const [status, setStatus] = useState<TaskStatus>(editing?.status ?? "todo");
  const [assigned, setAssigned] = useState<string>(editing?.assigned_to ?? UNASSIGNED);
  const eligible = eligibleAssignees(projectId);

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="title">Title</Label>
        <Input id="title" name="title" defaultValue={editing?.title ?? ""} required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="description">Description</Label>
        <Textarea id="description" name="description" rows={3} defaultValue={editing?.description ?? ""} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label>Project</Label>
          <Select value={projectId} onValueChange={(v) => { setProjectId(v); setAssigned(UNASSIGNED); }}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <input type="hidden" name="project_id" value={projectId} />
        </div>
        <div className="space-y-2">
          <Label>Status</Label>
          <Select value={status} onValueChange={(v) => setStatus(v as TaskStatus)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todo">To Do</SelectItem>
              <SelectItem value="in_progress">In Progress</SelectItem>
              <SelectItem value="done">Done</SelectItem>
            </SelectContent>
          </Select>
          <input type="hidden" name="status" value={status} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label htmlFor="due_date">Due date</Label>
          <Input id="due_date" name="due_date" type="date" defaultValue={editing?.due_date ?? ""} />
        </div>
        <div className="space-y-2">
          <Label>Assignee</Label>
          <Select value={assigned} onValueChange={setAssigned}>
            <SelectTrigger><SelectValue placeholder="Unassigned" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={UNASSIGNED}>Unassigned</SelectItem>
              {eligible.map((p) => (
                <SelectItem key={p.id} value={p.id}>{p.full_name || p.email}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <input type="hidden" name="assigned_to" value={assigned} />
          {eligible.length === 0 && <p className="text-xs text-muted-foreground">Add team members to this project first.</p>}
        </div>
      </div>
      <DialogFooter>
        <Button type="submit">{editing ? "Save" : "Create"}</Button>
      </DialogFooter>
    </form>
  );
}

