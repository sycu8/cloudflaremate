import React, { useState, useEffect, useRef } from 'react';
import { Plus, MessageSquare, Trash2, MoreHorizontal, Edit, Check, X, Share2, Download, Upload, Tag } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';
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
import { Badge } from '@/components/ui/badge';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { cn } from '@/lib/utils';
import { AnalyticsChart } from '../AnalyticsChart';
import type { SessionInfo } from "@/lib/assistant";
interface SessionsPanelProps {
  sessions: SessionInfo[];
  currentSessionId: string | null;
  onNewSession: () => void;
  onSwitchSession: (id: string) => void;
  onDeleteSession: (id: string) => void;
  onRenameSession: (id: string, newTitle: string) => void;
  onUpdateTags: (id: string, tags: string[]) => void;
  onClearAll: () => void;
  onExportSession: (id: string) => void;
  onShareSession: (id: string) => void;
  onImport: (file: File) => void;
  hasUnsavedChanges: boolean;
  availableTags: string[];
}
const SessionItem = ({
  session,
  isActive,
  onSwitch,
  onDelete,
  onRename,
  onUpdateTags,
  onExport,
  onShare,
  availableTags,
}: {
  session: SessionInfo;
  isActive: boolean;
  onSwitch: (id: string) => void;
  onDelete: (id: string) => void;
  onRename: (id: string, newTitle: string) => void;
  onUpdateTags: (id: string, tags: string[]) => void;
  onExport: (id: string) => void;
  onShare: (id: string) => void;
  availableTags: string[];
}) => {
  const [isRenaming, setIsRenaming] = useState(false);
  const [title, setTitle] = useState(session.title);
  const [selectedTags, setSelectedTags] = useState<string[]>(session.tags || []);
  const inputRef = useRef<HTMLInputElement>(null);
  const handleRename = () => {
    if (title.trim() && title.trim() !== session.title) {
      onRename(session.id, title.trim());
    }
    setIsRenaming(false);
  };
  useEffect(() => {
    if (isRenaming) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [isRenaming]);
  const handleTagToggle = (tag: string) => {
    const newTags = selectedTags.includes(tag)
      ? selectedTags.filter(t => t !== tag)
      : [...selectedTags, tag];
    setSelectedTags(newTags);
    onUpdateTags(session.id, newTags);
  };
  return (
    <div
      className={cn(
        "flex flex-col p-2 rounded-md cursor-pointer transition-colors group",
        isActive ? "bg-accent text-accent-foreground" : "hover:bg-accent"
      )}
      onClick={() => !isRenaming && onSwitch(session.id)}
      role="button"
      aria-label={`Switch to session ${session.title}`}
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && !isRenaming && onSwitch(session.id)}
    >
      <div className="flex items-center gap-2">
        <MessageSquare className="w-4 h-4 flex-shrink-0" />
        {isRenaming ? (
          <Input
            ref={inputRef}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={handleRename}
            onKeyDown={(e) => e.key === 'Enter' && handleRename()}
            className="h-7 text-sm"
            onClick={(e) => e.stopPropagation()}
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
                <Button variant="ghost" size="icon" className="w-6 h-6" onClick={(e) => e.stopPropagation()}><MoreHorizontal className="w-4 h-4" /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent onClick={(e) => e.stopPropagation()}>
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
      <AnimatePresence>
        {session.tags && session.tags.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="flex flex-wrap gap-1 mt-2"
          >
            {session.tags.map(tag => <Badge key={tag} variant="secondary" className="text-xs">{tag}</Badge>)}
          </motion.div>
        )}
      </AnimatePresence>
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
  onUpdateTags,
  onClearAll,
  onExportSession,
  onShareSession,
  onImport,
  hasUnsavedChanges,
  availableTags,
}: SessionsPanelProps) {
  const [isAlertOpen, setIsAlertOpen] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onImport(file);
  };
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const items = Array.from(listRef.current?.querySelectorAll('[role="button"]') || []) as HTMLElement[];
      const activeIndex = items.findIndex(item => item === document.activeElement);
      const nextIndex = e.key === 'ArrowDown'
        ? (activeIndex + 1) % items.length
        : (activeIndex - 1 + items.length) % items.length;
      items[nextIndex]?.focus();
    }
  };
  return (
    <div className="h-full flex flex-col bg-secondary/50 border-r">
      <div className="p-3 border-b flex items-center justify-between">
        <h2 className="font-semibold text-lg">Conversations</h2>
        <div>
          <Button variant="ghost" size="icon" onClick={() => importRef.current?.click()} aria-label="Import session">
            <Upload className="w-5 h-5" />
          </Button>
          <input type="file" ref={importRef} className="hidden" accept=".json" onChange={handleFileImport} />
          <Button variant="ghost" size="icon" onClick={onNewSession} aria-label="New session">
            <Plus className="w-5 h-5" />
          </Button>
        </div>
      </div>
      <ScrollArea className="flex-1">
        <div className="p-2 space-y-1" ref={listRef} onKeyDown={handleKeyDown}>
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
              onUpdateTags={onUpdateTags}
              onExport={onExportSession}
              onShare={onShareSession}
              availableTags={availableTags}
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