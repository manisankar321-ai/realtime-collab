import { useState, useEffect, useRef } from "react";
import { useParams, useLocation } from "wouter";
import { useGetDocument, useUpdateDocument, useDeleteDocument, getGetDocumentQueryKey } from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { Loader2, ArrowLeft, MoreHorizontal, Trash2, MessageSquare, History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDebounce } from "@/hooks/use-debounce";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { TiptapEditor } from "@/components/editor/tiptap";
import { SidebarComments } from "@/components/editor/sidebar-comments";
import { SidebarHistory } from "@/components/editor/sidebar-history";
import { CollaboratorsModal } from "@/components/editor/collaborators-modal";
import { Badge } from "@/components/ui/badge";
import { usePresence } from "@/hooks/use-presence";

export function EditorPage() {
  const params = useParams();
  const id = params.id as string;
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();

  const [activeSidebar, setActiveSidebar] = useState<"comments" | "history" | null>(null);
  const liveEditors = usePresence(id);

  const { data: document, isLoading, error } = useGetDocument(id, {
    query: {
      enabled: !!id,
      retry: false,
      queryKey: getGetDocumentQueryKey(id)
    }
  });

  const updateDoc = useUpdateDocument();
  const deleteDoc = useDeleteDocument();

  const [title, setTitle] = useState("");
  const debouncedTitle = useDebounce(title, 1000);
  const initializedForId = useRef<string | null>(null);
  const lastSavedTitle = useRef("");

  useEffect(() => {
    if (document && initializedForId.current !== id) {
      initializedForId.current = id;
      setTitle(document.title);
      lastSavedTitle.current = document.title;
    }
  }, [document, id]);

  const updateMutateRef = useRef(updateDoc.mutate);
  updateMutateRef.current = updateDoc.mutate;

  useEffect(() => {
    if (initializedForId.current !== id) return;
    if (debouncedTitle && debouncedTitle !== lastSavedTitle.current) {
      updateMutateRef.current({ id, data: { title: debouncedTitle } });
      lastSavedTitle.current = debouncedTitle;
    }
  }, [debouncedTitle, id]);

  const handleDelete = () => {
    deleteDoc.mutate({ id }, {
      onSuccess: () => {
        toast.success("Document moved to trash");
        setLocation("/dashboard");
      },
      onError: () => {
        toast.error("Failed to delete document");
      }
    });
  };

  const handleEditorUpdate = (content: string) => {
    if (document?.role === "viewer" || document?.role === "commenter") return;
    
    // We update via API. Realtime collab isn't using yjs for this specific instruction, 
    // we use the requested `useUpdateDocument` debounced pattern.
    updateMutateRef.current({ id, data: { content } });
  };

  if (error) {
    return (
      <Layout>
        <div className="container mx-auto p-8 flex flex-col items-center justify-center min-h-[50vh]">
          <h2 className="text-2xl font-bold text-destructive mb-2">Document not found</h2>
          <p className="text-muted-foreground mb-6">The document you're looking for doesn't exist or you don't have permission to view it.</p>
          <Button onClick={() => setLocation("/dashboard")}><ArrowLeft className="mr-2 h-4 w-4" /> Back to Dashboard</Button>
        </div>
      </Layout>
    );
  }

  if (isLoading || !document) {
    return (
      <Layout>
        <div className="flex h-[calc(100vh-4rem)] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary/50" />
        </div>
      </Layout>
    );
  }

  const isOwner = document.role === "owner";
  const canEdit = document.role === "owner" || document.role === "editor";

  return (
    <Layout>
      <div className="flex flex-col h-[calc(100vh-3.5rem)]">
        {/* Editor Top Bar */}
        <div className="flex items-center justify-between border-b px-4 py-2 bg-background z-20 shadow-sm relative">
          <div className="flex items-center gap-3 flex-1">
            <Button variant="ghost" size="icon" onClick={() => setLocation("/dashboard")} className="shrink-0 text-muted-foreground hover:text-foreground">
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div className="flex flex-col max-w-md w-full">
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="h-7 text-lg font-semibold bg-transparent border-transparent hover:border-input focus:bg-background px-2 w-full truncate"
                placeholder="Document Title"
                disabled={!canEdit}
              />
              <div className="flex items-center px-2 mt-0.5 gap-3">
                <Badge variant={isOwner ? "default" : "secondary"} className="text-[10px] px-1.5 py-0 capitalize h-4 shrink-0">
                  {document.role}
                </Badge>
                {liveEditors > 1 ? (
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-500 font-medium flex items-center">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1 animate-pulse" />
                    {liveEditors} active
                  </span>
                ) : null}
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-1 sm:gap-2">
            <Button 
              variant={activeSidebar === "comments" ? "secondary" : "ghost"} 
              size="sm" 
              onClick={() => setActiveSidebar(activeSidebar === "comments" ? null : "comments")}
              className="hidden sm:flex"
            >
              <MessageSquare className="h-4 w-4 sm:mr-2" />
              <span className="hidden sm:inline">Comments</span>
              {document.commentCount > 0 && <Badge variant="secondary" className="ml-1 px-1 py-0 h-4 text-[10px]">{document.commentCount}</Badge>}
            </Button>
            
            <Button 
              variant={activeSidebar === "history" ? "secondary" : "ghost"} 
              size="sm" 
              onClick={() => setActiveSidebar(activeSidebar === "history" ? null : "history")}
              className="hidden sm:flex"
            >
              <History className="h-4 w-4 sm:mr-2" />
              <span className="hidden sm:inline">History</span>
            </Button>

            <CollaboratorsModal documentId={id} isOwner={isOwner} />
            
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem className="sm:hidden" onClick={() => setActiveSidebar(activeSidebar === "comments" ? null : "comments")}>
                  <MessageSquare className="mr-2 h-4 w-4" /> Comments
                </DropdownMenuItem>
                <DropdownMenuItem className="sm:hidden" onClick={() => setActiveSidebar(activeSidebar === "history" ? null : "history")}>
                  <History className="mr-2 h-4 w-4" /> Version History
                </DropdownMenuItem>
                <DropdownMenuSeparator className="sm:hidden" />
                
                {isOwner && (
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <DropdownMenuItem onSelect={(e) => e.preventDefault()} className="text-destructive focus:text-destructive">
                        <Trash2 className="mr-2 h-4 w-4" /> Move to trash
                      </DropdownMenuItem>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This will soft-delete the document. You can restore it later if needed.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                          Delete
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Editor Content Area */}
        <div className="flex-1 flex overflow-hidden bg-muted/10 relative">
          <div className="flex-1 overflow-y-auto flex justify-center py-6 px-4 md:py-12 md:px-8">
            <div className="w-full max-w-[850px] transition-all duration-300">
              <TiptapEditor 
                content={document.content || ""} 
                onUpdate={handleEditorUpdate} 
                disabled={!canEdit} 
              />
            </div>
          </div>
          
          {/* Right Sidebar */}
          {activeSidebar && (
            <div className="w-80 border-l bg-background hidden lg:block shadow-xl flex-shrink-0 animate-in slide-in-from-right-8 duration-300">
              {activeSidebar === "comments" && <SidebarComments documentId={id} />}
              {activeSidebar === "history" && <SidebarHistory documentId={id} />}
            </div>
          )}

          {/* Mobile Overlay Sidebar (Simplified) */}
          {activeSidebar && (
            <div className="lg:hidden absolute inset-y-0 right-0 w-full sm:w-80 bg-background border-l shadow-2xl z-50 animate-in slide-in-from-right duration-300">
              <div className="absolute top-2 right-2 z-50">
                <Button variant="ghost" size="sm" onClick={() => setActiveSidebar(null)}>Close</Button>
              </div>
              <div className="h-full pt-10">
                {activeSidebar === "comments" && <SidebarComments documentId={id} />}
                {activeSidebar === "history" && <SidebarHistory documentId={id} />}
              </div>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
