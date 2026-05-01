import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Plus, Trash2, Edit, Users, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { Checkbox } from "@/components/ui/checkbox";
import { format } from "date-fns";

interface Project {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
  created_by: string;
}
interface Profile { id: string; full_name: string | null; email: string | null }
interface Member { project_id: string; user_id: string }

const schema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(1000).optional(),
});

export default function Projects() {
  const { isAdmin, user } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Project | null>(null);
  const [open, setOpen] = useState(false);
  const [memberDialog, setMemberDialog] = useState<Project | null>(null);
  const [confirmDel, setConfirmDel] = useState<Project | null>(null);

  async function load() {
    setLoading(true);
    const [{ data: p }, { data: pr }, { data: m }] = await Promise.all([
      supabase.from("projects").select("*").order("created_at", { ascending: false }),
      supabase.from("profiles").select("id,full_name,email"),
      supabase.from("project_members").select("project_id,user_id"),
    ]);
    setProjects((p ?? []) as Project[]);
    setProfiles((pr ?? []) as Profile[]);
    setMembers((m ?? []) as Member[]);
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const parsed = schema.safeParse({ name: fd.get("name"), description: fd.get("description") || undefined });
    if (!parsed.success) { toast.error(parsed.error.issues[0].message); return; }
    if (editing) {
      const { error } = await supabase.from("projects").update(parsed.data).eq("id", editing.id);
      if (error) return toast.error(error.message);
      toast.success("Project updated");
    } else {
      const { error } = await supabase.from("projects").insert([{
        name: parsed.data.name,
        description: parsed.data.description,
        created_by: user!.id,
      }]);
      if (error) return toast.error(error.message);
      toast.success("Project created");
    }
    setOpen(false); setEditing(null); load();
  }

  async function handleDelete() {
    if (!confirmDel) return;
    const { error } = await supabase.from("projects").delete().eq("id", confirmDel.id);
    if (error) return toast.error(error.message);
    toast.success("Project deleted");
    setConfirmDel(null); load();
  }

  async function toggleMember(projectId: string, userId: string, on: boolean) {
    if (on) {
      const { error } = await supabase.from("project_members").insert({ project_id: projectId, user_id: userId });
      if (error) return toast.error(error.message);
    } else {
      const { error } = await supabase.from("project_members").delete().eq("project_id", projectId).eq("user_id", userId);
      if (error) return toast.error(error.message);
    }
    load();
  }

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{projects.length} project{projects.length === 1 ? "" : "s"}</p>
        {isAdmin && (
          <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setEditing(null); }}>
            <DialogTrigger asChild>
              <Button><Plus className="h-4 w-4 mr-2" /> New project</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>{editing ? "Edit project" : "New project"}</DialogTitle></DialogHeader>
              <form onSubmit={handleSave} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Name</Label>
                  <Input id="name" name="name" defaultValue={editing?.name ?? ""} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="description">Description</Label>
                  <Textarea id="description" name="description" rows={4} defaultValue={editing?.description ?? ""} />
                </div>
                <DialogFooter>
                  <Button type="submit">{editing ? "Save" : "Create"}</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {projects.length === 0 ? (
        <Card className="p-10 text-center text-muted-foreground">
          {isAdmin ? "No projects yet. Create your first one!" : "You aren't assigned to any projects yet. Ask an admin to add you."}
        </Card>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {projects.map((p) => {
            const teamIds = members.filter((m) => m.project_id === p.id).map((m) => m.user_id);
            return (
              <Card key={p.id} className="p-5 shadow-[var(--shadow-card)] flex flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-semibold truncate">{p.name}</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">Created {format(new Date(p.created_at), "MMM d, yyyy")}</p>
                  </div>
                  {isAdmin && (
                    <div className="flex gap-1">
                      <Button size="icon" variant="ghost" onClick={() => { setEditing(p); setOpen(true); }}><Edit className="h-4 w-4" /></Button>
                      <Button size="icon" variant="ghost" onClick={() => setConfirmDel(p)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                    </div>
                  )}
                </div>
                <p className="text-sm text-muted-foreground mt-3 line-clamp-3 flex-1">{p.description || "No description"}</p>
                <div className="flex items-center justify-between mt-4 pt-4 border-t border-border">
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Users className="h-3.5 w-3.5" /> {teamIds.length} member{teamIds.length === 1 ? "" : "s"}
                  </div>
                  {isAdmin && (
                    <Button size="sm" variant="outline" onClick={() => setMemberDialog(p)}>Manage team</Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Members dialog */}
      <Dialog open={!!memberDialog} onOpenChange={(o) => !o && setMemberDialog(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Team members — {memberDialog?.name}</DialogTitle></DialogHeader>
          <div className="max-h-80 overflow-y-auto divide-y divide-border">
            {profiles.map((pr) => {
              const checked = !!memberDialog && members.some((m) => m.project_id === memberDialog.id && m.user_id === pr.id);
              return (
                <label key={pr.id} className="flex items-center gap-3 py-2.5 cursor-pointer">
                  <Checkbox
                    checked={checked}
                    onCheckedChange={(v) => memberDialog && toggleMember(memberDialog.id, pr.id, !!v)}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{pr.full_name || pr.email}</div>
                    <div className="text-xs text-muted-foreground truncate">{pr.email}</div>
                  </div>
                </label>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!confirmDel} onOpenChange={(o) => !o && setConfirmDel(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete project?</AlertDialogTitle>
            <AlertDialogDescription>This permanently deletes “{confirmDel?.name}” and all its tasks.</AlertDialogDescription>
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