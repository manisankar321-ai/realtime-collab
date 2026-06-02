import { useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { 
  useListVersions,
  useCreateVersion,
  useRestoreVersion,
  getListVersionsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { History, Clock, Save, Loader2, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";

export function SidebarHistory({ documentId }: { documentId: string }) {
  const queryClient = useQueryClient();
  const [newLabel, setNewLabel] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  const { data: versions = [], isLoading } = useListVersions(documentId, {
    query: { queryKey: getListVersionsQueryKey(documentId) }
  });

  const createVersion = useCreateVersion();
  const restoreVersion = useRestoreVersion();

  const handleCreateVersion = () => {
    if (!newLabel.trim()) return;
    createVersion.mutate({
      id: documentId,
      data: { label: newLabel }
    }, {
      onSuccess: () => {
        setNewLabel("");
        setIsCreating(false);
        queryClient.invalidateQueries({ queryKey: getListVersionsQueryKey(documentId) });
        toast.success("Version checkpoint saved");
      }
    });
  };

  const handleRestore = (versionId: string) => {
    restoreVersion.mutate({
      id: documentId,
      versionId
    }, {
      onSuccess: () => {
        // Invalidate both versions and document to refresh editor
        queryClient.invalidateQueries(); 
        toast.success("Restored to version");
      }
    });
  };

  return (
    <div className="flex flex-col h-full bg-background border-l">
      <div className="p-4 border-b bg-muted/10 flex items-center justify-between">
        <h3 className="font-medium flex items-center gap-2">
          <History className="h-4 w-4" />
          Version History
        </h3>
        {!isCreating && (
          <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => setIsCreating(true)}>
            <Save className="mr-1 h-3 w-3" /> Save current
          </Button>
        )}
      </div>

      {isCreating && (
        <div className="p-4 border-b bg-card space-y-2">
          <p className="text-xs text-muted-foreground mb-1">Name this checkpoint:</p>
          <Input 
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder="e.g. Final Draft"
            className="h-8 text-sm"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleCreateVersion();
              if (e.key === 'Escape') setIsCreating(false);
            }}
          />
          <div className="flex justify-end gap-2 pt-1">
            <Button size="sm" variant="ghost" onClick={() => setIsCreating(false)} className="h-7 px-2 text-xs">Cancel</Button>
            <Button size="sm" onClick={handleCreateVersion} disabled={createVersion.isPending || !newLabel.trim()} className="h-7 px-2 text-xs">
              Save
            </Button>
          </div>
        </div>
      )}
      
      <ScrollArea className="flex-1">
        {isLoading ? (
          <div className="flex justify-center p-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : versions.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            No version history yet.
          </div>
        ) : (
          <div className="flex flex-col p-4 relative">
            <div className="absolute left-[23px] top-6 bottom-6 w-px bg-border/50 z-0"></div>
            {versions.map((version, idx) => (
              <div key={version.id} className="relative z-10 flex gap-4 mb-6 last:mb-0 group">
                <div className="mt-1 bg-background border shadow-sm h-3 w-3 rounded-full flex-shrink-0" />
                <div className="flex-1 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-sm text-foreground flex items-center gap-2">
                      {version.label}
                      {version.isAutoSave && (
                        <span className="text-[10px] font-normal px-1.5 py-0.5 rounded-sm bg-muted text-muted-foreground">Auto</span>
                      )}
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {formatDistanceToNow(new Date(version.createdAt), { addSuffix: true })} by {version.createdByName}
                  </div>
                  
                  {idx !== 0 && (
                    <div className="pt-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="outline" size="sm" className="h-7 text-xs">
                            Restore this version
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Restore version?</AlertDialogTitle>
                            <AlertDialogDescription>
                              This will overwrite the current document with the contents of "{version.label}". 
                              Current changes will be saved as an auto-save version before restoring.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={() => handleRestore(version.id)}>
                              Restore
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  )}
                  {idx === 0 && (
                    <div className="pt-2">
                      <span className="text-xs text-emerald-600 font-medium flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3" /> Current version
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}
