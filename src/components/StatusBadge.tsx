import { cn } from "@/lib/utils";

export type TaskStatus = "todo" | "in_progress" | "done";

const map: Record<TaskStatus, { label: string; cls: string }> = {
  todo: { label: "To Do", cls: "bg-muted text-muted-foreground" },
  in_progress: { label: "In Progress", cls: "bg-info/15 text-info" },
  done: { label: "Done", cls: "bg-success/15 text-success" },
};

export function StatusBadge({ status }: { status: TaskStatus }) {
  const m = map[status];
  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", m.cls)}>
      {m.label}
    </span>
  );
}