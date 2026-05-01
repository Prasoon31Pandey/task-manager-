import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StatusBadge, TaskStatus } from "@/components/StatusBadge";
import { useAuth } from "@/hooks/useAuth";
import { CheckCircle2, Clock, ListChecks, AlertTriangle, Loader2 } from "lucide-react";
import { format } from "date-fns";

interface TaskRow {
  id: string;
  title: string;
  status: TaskStatus;
  due_date: string | null;
  project_id: string;
  assigned_to: string | null;
}
interface ProjectRow { id: string; name: string }

export default function Dashboard() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const [{ data: t }, { data: p }] = await Promise.all([
        supabase.from("tasks").select("id,title,status,due_date,project_id,assigned_to").order("due_date", { ascending: true, nullsFirst: false }),
        supabase.from("projects").select("id,name").order("name"),
      ]);
      setTasks((t ?? []) as TaskRow[]);
      setProjects((p ?? []) as ProjectRow[]);
      setLoading(false);
    })();
  }, []);

  const stats = useMemo(() => {
    const today = new Date(); today.setHours(0,0,0,0);
    const total = tasks.length;
    const done = tasks.filter((t) => t.status === "done").length;
    const pending = tasks.filter((t) => t.status !== "done").length;
    const overdue = tasks.filter((t) => t.status !== "done" && t.due_date && new Date(t.due_date) < today).length;
    return { total, done, pending, overdue };
  }, [tasks]);

  const filtered = useMemo(() => tasks.filter((t) => {
    if (statusFilter !== "all" && t.status !== statusFilter) return false;
    if (projectFilter !== "all" && t.project_id !== projectFilter) return false;
    return true;
  }), [tasks, statusFilter, projectFilter]);

  const projectName = (id: string) => projects.find((p) => p.id === id)?.name ?? "—";

  if (loading) {
    return <div className="flex items-center justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">Signed in as {user?.email}</p>
        <h2 className="text-2xl font-semibold mt-1">Overview</h2>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={<ListChecks className="h-5 w-5" />} label="Total tasks" value={stats.total} tone="primary" />
        <StatCard icon={<Clock className="h-5 w-5" />} label="Pending" value={stats.pending} tone="info" />
        <StatCard icon={<CheckCircle2 className="h-5 w-5" />} label="Completed" value={stats.done} tone="success" />
        <StatCard icon={<AlertTriangle className="h-5 w-5" />} label="Overdue" value={stats.overdue} tone="destructive" />
      </div>

      <Card className="p-5 shadow-[var(--shadow-card)]">
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between mb-4">
          <h3 className="font-semibold">Tasks</h3>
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
                {projects.map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <p className="text-sm text-muted-foreground py-8 text-center">No tasks match the current filters.</p>
        ) : (
          <div className="divide-y divide-border">
            {filtered.map((t) => (
              <div key={t.id} className="py-3 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <div className="font-medium truncate">{t.title}</div>
                  <div className="text-xs text-muted-foreground">
                    {projectName(t.project_id)}
                    {t.due_date && <> · due {format(new Date(t.due_date), "MMM d, yyyy")}</>}
                  </div>
                </div>
                <StatusBadge status={t.status} />
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

function StatCard({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: number; tone: "primary" | "success" | "info" | "destructive" }) {
  const tones: Record<string, string> = {
    primary: "bg-primary/10 text-primary",
    success: "bg-success/15 text-success",
    info: "bg-info/15 text-info",
    destructive: "bg-destructive/15 text-destructive",
  };
  return (
    <Card className="p-5 shadow-[var(--shadow-card)]">
      <div className="flex items-center gap-3">
        <div className={`h-10 w-10 rounded-lg grid place-items-center ${tones[tone]}`}>{icon}</div>
        <div>
          <div className="text-xs text-muted-foreground">{label}</div>
          <div className="text-2xl font-semibold">{value}</div>
        </div>
      </div>
    </Card>
  );
}