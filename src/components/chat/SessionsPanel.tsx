import React from 'react';
import { Plus, MessageSquare, Trash2, MoreHorizontal, Edit, Check, X, Share2, Download } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { AnalyticsChart } from '../AnalyticsChart';
import type { SessionInfo } from "../../../worker/types";
interface SessionsPanelProps {
  sessions: SessionInfo[];
  currentSessionId: string | null;
  onNewSession: () => void;
  onSwitchSession: (id: string) => void;
  onDeleteSession: (id: string) => void;
  onRenameSession: (id: string, newTitle: string) => void;
  onClearAll: () => void;
  onExportSession: (id: string) => void;
  onShareSession: (id: string) => void;
  hasUnsavedChanges: boolean;
}
const SessionItem = ({
  session,
  isActive,
  onSwitch,
  onDelete,
  onRename,
  onExport,
  onShare,
}: {
  session: SessionInfo;
  isActive: boolean;
  onSwitch: (id: string) => void;
  onDelete: (id: string) => void;
  onRename: (id: string, newTitle: string) => void;
  onExport: (id: string) => void;
  onShare: (id: string) => void;
}) => {
  const [isRenaming, setIsRenaming] = React.useState(false);
  const [title, setTitle] = React.useState(session.title);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const handleRename = () => {
    if (title.trim() && title.trim() !== session.title) {
      onRename(session.id, title.trim());
    }
    setIsRenaming(false);
  };
  React.useEffect(() => {
    if (isRenaming) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [isRenaming]);
  return (
    <div
      className={cn(
        "flex items-center gap-2 p-2 rounded-md cursor-pointer transition-colors group",
        isActive ? "bg-accent text-accent-foreground" : "hover:bg-accent"
      )}
      onClick={() => !isRenaming && onSwitch(session.id)}
    >
      <MessageSquare className="w-4 h-4 flex-shrink-0" />
      {isRenaming ? (
        <Input
          ref={inputRef}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={handleRename}
          onKeyDown={(e) => e.key === 'Enter' && handleRename()}
          className="h-7 text-sm"
        />
      ) : (
        <div className="flex-1 truncate text-sm">
          <p className="font-medium truncate">{session.title}</p>
          <p className="text-xs text-muted-foreground">
            {formatDistanceToNow(new Date(session.lastActive), { addSuffix: true })}
          </p>
        </div>
      )}
      <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center">
        {isRenaming ? (
          <>
            <Button variant="ghost" size="icon" className="w-6 h-6" onClick={handleRename}><Check className="w-4 h-4" /></Button>
            <Button variant="ghost" size="icon" className="w-6 h-6" onClick={() => setIsRenaming(false)}><X className="w-4 h-4" /></Button>
          </>
        ) : (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="w-6 h-6"><MoreHorizontal className="w-4 h-4" /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={() => setIsRenaming(true)}><Edit className="w-4 h-4 mr-2" />Rename</DropdownMenuItem>
              <DropdownMenuItem onClick={() => onShare(session.id)}><Share2 className="w-4 h-4 mr-2" />Share</DropdownMenuItem>
              <DropdownMenuItem onClick={() => onExport(session.id)}><Download className="w-4 h-4 mr-2" />Export</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => onDelete(session.id)} className="text-destructive focus:text-destructive focus:bg-destructive/10"><Trash2 className="w-4 h-4 mr-2" />Delete</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </div>
  );
};
export function SessionsPanel({
  sessions,
  currentSessionId,
  onNewSession,
  onSwitchSession,
  onDeleteSession,
  onRenameSession,
  onClearAll,
  onExportSession,
  onShareSession,
  hasUnsavedChanges
}: SessionsPanelProps) {
  const [isAlertOpen, setIsAlertOpen] = React.useState(false);
  return (
    <div className="h-full flex flex-col bg-secondary/50 border-r">
      <div className="p-3 border-b flex items-center justify-between">
        <h2 className="font-semibold text-lg">Conversations</h2>
        <Button variant="ghost" size="icon" onClick={onNewSession}>
          <Plus className="w-5 h-5" />
        </Button>
      </div>
      <ScrollArea className="flex-1">
        <div className="p-2 space-y-1">
          {hasUnsavedChanges && (
            <div
              className={cn(
                "flex items-center gap-2 p-2 rounded-md cursor-pointer transition-colors group",
                !currentSessionId || !sessions.find((s) => s.id === currentSessionId) ? "bg-accent text-accent-foreground" : ""
              )}
            >
              <MessageSquare className="w-4 h-4 flex-shrink-0" />
              <div className="flex-1 truncate text-sm italic text-muted-foreground">
                <p>New Chat</p>
              </div>
            </div>
          )}
          {sessions.map((session) => (
            <SessionItem
              key={session.id}
              session={session}
              isActive={session.id === currentSessionId}
              onSwitch={onSwitchSession}
              onDelete={onDeleteSession}
              onRename={onRenameSession}
              onExport={onExportSession}
              onShare={onShareSession}
            />
          ))}
        </div>
      </ScrollArea>
      <AnalyticsChart sessions={sessions} />
      {sessions.length > 0 && (
        <div className="p-3 border-t">
          <Button variant="outline" className="w-full" onClick={() => setIsAlertOpen(true)}>
            <Trash2 className="w-4 h-4 mr-2" /> Clear All
          </Button>
        </div>
      )}
      <AlertDialog open={isAlertOpen} onOpenChange={setIsAlertOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete all your conversations. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={onClearAll} className="bg-destructive hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}