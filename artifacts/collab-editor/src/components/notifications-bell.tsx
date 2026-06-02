import { useState } from "react";
import { Bell, Check, CircleAlert, FileText, MessageSquare, UserPlus } from "lucide-react";
import { Button } from "./ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import { ScrollArea } from "./ui/scroll-area";
import { useListNotifications, useMarkAllNotificationsRead, useMarkNotificationRead, getListNotificationsQueryKey } from "@workspace/api-client-react";
import { formatDistanceToNow } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";

export function NotificationsBell() {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  
  const { data: notifications = [] } = useListNotifications(
    { unreadOnly: true },
    { query: { queryKey: getListNotificationsQueryKey({ unreadOnly: true }) } }
  );

  const { data: allNotifications = [] } = useListNotifications(
    {},
    { query: { queryKey: getListNotificationsQueryKey({}) } }
  );

  const [unreadOnly, setUnreadOnly] = useState(false);
  const displayNotifications = unreadOnly ? notifications : allNotifications;

  const markAllRead = useMarkAllNotificationsRead();
  const markRead = useMarkNotificationRead();

  const handleMarkAllRead = () => {
    markAllRead.mutate(undefined, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListNotificationsQueryKey() });
      }
    });
  };

  const handleMarkRead = (id: string) => {
    markRead.mutate({ notificationId: id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListNotificationsQueryKey() });
      }
    });
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'comment': return <MessageSquare className="h-4 w-4 text-blue-500" />;
      case 'mention': return <CircleAlert className="h-4 w-4 text-amber-500" />;
      case 'invite': return <UserPlus className="h-4 w-4 text-green-500" />;
      case 'resolve': return <Check className="h-4 w-4 text-emerald-500" />;
      case 'edit': return <FileText className="h-4 w-4 text-purple-500" />;
      default: return <Bell className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const unreadCount = notifications.length;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative hover-elevate">
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute top-1.5 right-1.5 flex h-2.5 w-2.5 rounded-full bg-destructive">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-destructive opacity-75"></span>
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="end">
        <div className="flex items-center justify-between px-4 py-3 border-b">
          <h4 className="font-medium text-sm">Notifications</h4>
          {unreadCount > 0 && (
            <Button variant="ghost" size="sm" className="h-auto p-0 text-xs text-muted-foreground hover:text-foreground" onClick={handleMarkAllRead}>
              Mark all read
            </Button>
          )}
        </div>
        <ScrollArea className="h-[300px]">
          {displayNotifications.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground flex flex-col items-center gap-2">
              <Bell className="h-8 w-8 opacity-20" />
              <p>No new notifications</p>
            </div>
          ) : (
            <div className="flex flex-col">
              {displayNotifications.map((notif) => (
                <div 
                  key={notif.id} 
                  className={`flex items-start gap-3 p-4 border-b last:border-0 transition-colors ${!notif.isRead ? 'bg-muted/30' : ''}`}
                >
                  <div className="mt-0.5 bg-background p-1.5 rounded-full border shadow-sm">
                    {getIcon(notif.type)}
                  </div>
                  <div className="flex-1 space-y-1">
                    <p className="text-sm font-medium leading-none">{notif.title}</p>
                    <p className="text-sm text-muted-foreground line-clamp-2">{notif.message}</p>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(notif.createdAt), { addSuffix: true })}
                      </span>
                      {notif.documentId && (
                        <Link 
                          href={`/documents/${notif.documentId}`} 
                          onClick={() => {
                            if (!notif.isRead) handleMarkRead(notif.id);
                            setOpen(false);
                          }}
                          className="text-xs text-primary font-medium hover:underline"
                        >
                          View doc
                        </Link>
                      )}
                    </div>
                  </div>
                  {!notif.isRead && (
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="h-6 w-6 text-muted-foreground flex-shrink-0 hover:text-primary" 
                      onClick={() => handleMarkRead(notif.id)}
                      title="Mark as read"
                    >
                      <Check className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
        {allNotifications.length > 0 && (
          <div className="p-2 border-t text-center">
            <Button 
              variant="ghost" 
              size="sm" 
              className="w-full text-xs" 
              onClick={() => setUnreadOnly(!unreadOnly)}
            >
              {unreadOnly ? "View all notifications" : "View unread only"}
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
