import { useState } from "react";
import { 
  useListCollaborators, 
  useInviteCollaborator, 
  useUpdateCollaboratorRole, 
  useRemoveCollaborator,
  getListCollaboratorsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Share2, Users, Loader2, Mail, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";

export function CollaboratorsModal({ documentId, isOwner }: { documentId: string, isOwner: boolean }) {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"editor" | "commenter" | "viewer">("editor");

  const { data: collaborators = [], isLoading } = useListCollaborators(documentId, {
    query: { enabled: !!documentId, queryKey: getListCollaboratorsQueryKey(documentId) }
  });

  const inviteCollab = useInviteCollaborator();
  const updateRole = useUpdateCollaboratorRole();
  const removeCollab = useRemoveCollaborator();

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes("@")) {
      toast.error("Please enter a valid email");
      return;
    }

    inviteCollab.mutate({
      id: documentId,
      data: { email, role }
    }, {
      onSuccess: () => {
        setEmail("");
        toast.success(`Invited ${email}`);
        queryClient.invalidateQueries({ queryKey: getListCollaboratorsQueryKey(documentId) });
      },
      onError: (err: any) => {
        toast.error(err.message || "Failed to invite collaborator");
      }
    });
  };

  const handleUpdateRole = (userId: string, newRole: any) => {
    updateRole.mutate({
      id: documentId,
      userId,
      data: { role: newRole }
    }, {
      onSuccess: () => {
        toast.success("Role updated");
        queryClient.invalidateQueries({ queryKey: getListCollaboratorsQueryKey(documentId) });
      }
    });
  };

  const handleRemove = (userId: string) => {
    removeCollab.mutate({
      id: documentId,
      userId
    }, {
      onSuccess: () => {
        toast.success("Collaborator removed");
        queryClient.invalidateQueries({ queryKey: getListCollaboratorsQueryKey(documentId) });
      }
    });
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="hidden sm:flex hover-elevate">
          <Share2 className="mr-2 h-4 w-4" /> Share
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Share Document</DialogTitle>
          <DialogDescription>
            Invite others to view, comment, or edit this document.
          </DialogDescription>
        </DialogHeader>

        {isOwner && (
          <form onSubmit={handleInvite} className="flex items-center gap-2 mt-4">
            <div className="relative flex-1">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Email address" 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={role} onValueChange={(val: any) => setRole(val)}>
              <SelectTrigger className="w-[120px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="editor">Editor</SelectItem>
                <SelectItem value="commenter">Commenter</SelectItem>
                <SelectItem value="viewer">Viewer</SelectItem>
              </SelectContent>
            </Select>
            <Button type="submit" disabled={inviteCollab.isPending || !email.trim()}>
              {inviteCollab.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Invite"}
            </Button>
          </form>
        )}

        <div className="mt-6 space-y-4">
          <h4 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
            <Users className="h-4 w-4" /> Collaborators
          </h4>
          
          {isLoading ? (
            <div className="flex justify-center p-4">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : collaborators.length === 0 ? (
            <p className="text-sm text-center text-muted-foreground p-4">No collaborators yet.</p>
          ) : (
            <div className="space-y-3 max-h-[300px] overflow-y-auto pr-2">
              {collaborators.map((c) => (
                <div key={c.userId} className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/50 transition-colors">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={c.avatarUrl || undefined} />
                      <AvatarFallback>{c.displayName?.charAt(0) || "U"}</AvatarFallback>
                    </Avatar>
                    <div className="flex flex-col">
                      <span className="text-sm font-medium">{c.displayName}</span>
                      <span className="text-xs text-muted-foreground">{c.email}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {c.role === "owner" ? (
                      <Badge variant="secondary" className="px-3">Owner</Badge>
                    ) : isOwner ? (
                      <div className="flex items-center gap-1">
                        <Select value={c.role} onValueChange={(val) => handleUpdateRole(c.userId, val)}>
                          <SelectTrigger className="w-[110px] h-8 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="editor">Editor</SelectItem>
                            <SelectItem value="commenter">Commenter</SelectItem>
                            <SelectItem value="viewer">Viewer</SelectItem>
                          </SelectContent>
                        </Select>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10" onClick={() => handleRemove(c.userId)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ) : (
                      <Badge variant="outline" className="px-3 capitalize">{c.role}</Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
