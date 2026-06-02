import { useState, useRef } from "react";
import { formatDistanceToNow } from "date-fns";
import { 
  useListComments, 
  useCreateComment, 
  useUpdateComment, 
  useDeleteComment, 
  useResolveComment, 
  useReplyToComment,
  getListCommentsQueryKey,
  Comment
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { MessageSquare, Check, Trash2, Edit2, CornerDownRight, Loader2, MoreVertical } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useUser } from "@clerk/react";
import { toast } from "sonner";

export function SidebarComments({ documentId }: { documentId: string }) {
  const { user } = useUser();
  const queryClient = useQueryClient();
  const [newCommentText, setNewCommentText] = useState("");
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");

  const { data: comments = [], isLoading } = useListComments(documentId, {
    query: { queryKey: getListCommentsQueryKey(documentId) }
  });

  const createComment = useCreateComment();
  const updateComment = useUpdateComment();
  const deleteComment = useDeleteComment();
  const resolveComment = useResolveComment();
  const replyComment = useReplyToComment();

  const handleCreateComment = () => {
    if (!newCommentText.trim()) return;
    createComment.mutate({
      id: documentId,
      data: { text: newCommentText }
    }, {
      onSuccess: () => {
        setNewCommentText("");
        queryClient.invalidateQueries({ queryKey: getListCommentsQueryKey(documentId) });
      }
    });
  };

  const handleReply = (parentId: string) => {
    if (!newCommentText.trim()) return;
    replyComment.mutate({
      id: documentId,
      commentId: parentId,
      data: { text: newCommentText }
    }, {
      onSuccess: () => {
        setNewCommentText("");
        setReplyingTo(null);
        queryClient.invalidateQueries({ queryKey: getListCommentsQueryKey(documentId) });
      }
    });
  };

  const handleEdit = (id: string) => {
    if (!editText.trim()) return;
    updateComment.mutate({
      id: documentId,
      commentId: id,
      data: { text: editText }
    }, {
      onSuccess: () => {
        setEditingId(null);
        setEditText("");
        queryClient.invalidateQueries({ queryKey: getListCommentsQueryKey(documentId) });
      }
    });
  };

  const handleDelete = (id: string) => {
    deleteComment.mutate({ id: documentId, commentId: id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListCommentsQueryKey(documentId) });
        toast.success("Comment deleted");
      }
    });
  };

  const handleResolve = (id: string) => {
    resolveComment.mutate({ id: documentId, commentId: id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListCommentsQueryKey(documentId) });
      }
    });
  };

  const CommentItem = ({ comment, isReply = false }: { comment: Comment, isReply?: boolean }) => {
    const isOwner = user?.id === comment.authorId;
    const isEditing = editingId === comment.id;

    return (
      <div className={`p-4 ${isReply ? 'ml-8 border-l pl-4 py-3' : 'border-b'} ${comment.isResolved ? 'opacity-60' : ''}`}>
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 mb-2">
            <Avatar className="h-6 w-6">
              <AvatarImage src={comment.authorAvatarUrl || undefined} />
              <AvatarFallback>{comment.authorName?.charAt(0) || "U"}</AvatarFallback>
            </Avatar>
            <div>
              <span className="text-sm font-medium">{comment.authorName}</span>
              <span className="text-xs text-muted-foreground ml-2">
                {formatDistanceToNow(new Date(comment.createdAt), { addSuffix: true })}
              </span>
            </div>
          </div>
          
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-6 w-6 -mt-1 -mr-2">
                <MoreVertical className="h-3 w-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {!isReply && !comment.isResolved && (
                <DropdownMenuItem onClick={() => handleResolve(comment.id)}>
                  <Check className="mr-2 h-4 w-4" /> Resolve thread
                </DropdownMenuItem>
              )}
              {isOwner && (
                <>
                  <DropdownMenuItem onClick={() => { setEditingId(comment.id); setEditText(comment.text); }}>
                    <Edit2 className="mr-2 h-4 w-4" /> Edit
                  </DropdownMenuItem>
                  <DropdownMenuItem className="text-destructive" onClick={() => handleDelete(comment.id)}>
                    <Trash2 className="mr-2 h-4 w-4" /> Delete
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {isEditing ? (
          <div className="mt-2 space-y-2">
            <Textarea 
              value={editText} 
              onChange={(e) => setEditText(e.target.value)} 
              className="min-h-[60px] text-sm resize-none"
              autoFocus
            />
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>Cancel</Button>
              <Button size="sm" onClick={() => handleEdit(comment.id)} disabled={updateComment.isPending}>
                Save
              </Button>
            </div>
          </div>
        ) : (
          <div className="text-sm text-foreground mt-1 whitespace-pre-wrap break-words">
            {comment.text}
          </div>
        )}

        {!isReply && !comment.isResolved && replyingTo !== comment.id && !isEditing && (
          <div className="mt-2 flex">
            <Button variant="ghost" size="sm" className="h-6 px-2 text-xs text-muted-foreground" onClick={() => setReplyingTo(comment.id)}>
              <CornerDownRight className="mr-1 h-3 w-3" /> Reply
            </Button>
          </div>
        )}

        {!isReply && replyingTo === comment.id && (
          <div className="mt-3 ml-4 space-y-2 border-l pl-4">
            <Textarea 
              value={newCommentText} 
              onChange={(e) => setNewCommentText(e.target.value)} 
              placeholder="Write a reply..."
              className="min-h-[60px] text-sm resize-none"
              autoFocus
            />
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="ghost" onClick={() => { setReplyingTo(null); setNewCommentText(""); }}>Cancel</Button>
              <Button size="sm" onClick={() => handleReply(comment.id)} disabled={replyComment.isPending || !newCommentText.trim()}>
                Reply
              </Button>
            </div>
          </div>
        )}

        {!isReply && comment.replies?.map(reply => (
          <div key={reply.id} className="mt-2">
            <CommentItem comment={reply} isReply />
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full bg-background border-l">
      <div className="p-4 border-b bg-muted/10">
        <h3 className="font-medium flex items-center gap-2">
          <MessageSquare className="h-4 w-4" />
          Comments
        </h3>
      </div>
      
      <ScrollArea className="flex-1">
        {isLoading ? (
          <div className="flex justify-center p-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : comments.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            No comments yet. Start a discussion!
          </div>
        ) : (
          <div className="flex flex-col pb-4">
            {comments.map(comment => (
              <CommentItem key={comment.id} comment={comment} />
            ))}
          </div>
        )}
      </ScrollArea>

      {!replyingTo && (
        <div className="p-4 border-t bg-card space-y-2">
          <Textarea 
            placeholder="Add a new comment..." 
            value={newCommentText}
            onChange={(e) => setNewCommentText(e.target.value)}
            className="min-h-[80px] resize-none text-sm"
          />
          <div className="flex justify-end">
            <Button size="sm" onClick={handleCreateComment} disabled={createComment.isPending || !newCommentText.trim()}>
              {createComment.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Post Comment
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
