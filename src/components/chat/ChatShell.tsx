import React, { useState, useEffect, useCallback, useMemo, Suspense, startTransition } from 'react';
import { Bot, Menu } from 'lucide-react';
import { ChatWindow } from './ChatWindow';
import { Composer } from './Composer';
import { ToolDrawer } from '../ToolDrawer';
import { SettingsSheet } from '../SettingsSheet';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { useIsMobile } from '@/hooks/use-mobile';
import { assistantService, AppPreferences, MODELS } from '@/lib/assistant';
import { chatService } from '@/lib/chat';
import { toast } from 'sonner';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import type { SessionInfo, Message, ToolCall } from "../../../worker/types";
const SessionsPanel = React.lazy(() =>
  import('./SessionsPanel').then(module => ({ default: module.SessionsPanel }))
);
const MemoizedChatWindow = React.memo(ChatWindow);
interface ChatShellProps {
  onMessagesUpdate?: (messages: Message[]) => void;
}
export function ChatShell({ onMessagesUpdate }: ChatShellProps) {
  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(assistantService.getSessionId());
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [streamingMessage, setStreamingMessage] = useState('');
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [selectedTool, setSelectedTool] = useState<ToolCall | null>(null);
  const [prefs, setPrefs] = useState<AppPreferences>(assistantService.getPreferences());
  const isMobile = useIsMobile();
  const loadSessions = useCallback(async (forceRefresh = false) => {
    try {
      const sessionList = await assistantService.listSessions(forceRefresh);
      setSessions(sessionList);
    } catch (error) {
      toast.error('Failed to load sessions.');
    }
  }, []);
  const loadMessages = useCallback(async () => {
    if (!currentSessionId) {
      setMessages([]);
      setIsLoadingHistory(false);
      return;
    }
    setIsLoadingHistory(true);
    try {
      const chatState = await assistantService.getMessages();
      if (chatState === null) {
        toast.error('Session load failed—starting fresh.');
        setMessages([]);
      } else {
        setMessages(chatState.messages || []);
        if (chatState.model) {
          setPrefs(p => ({ ...p, defaultModel: chatState.model }));
        }
      }
    } catch (error) {
      toast.error('Failed to load messages for this session.');
      setMessages([]);
    } finally {
      setIsLoadingHistory(false);
    }
  }, [currentSessionId]);
  useEffect(() => {
    loadSessions();
    setPrefs(assistantService.getPreferences());
  }, [loadSessions]);
  useEffect(() => {
    loadMessages();
  }, [loadMessages]);
  useEffect(() => {
    onMessagesUpdate?.(messages);
    const isUnsaved = messages.length > 0 && currentSessionId != null && !sessions.some((s) => s.id === currentSessionId);
    setHasUnsavedChanges(isUnsaved);
  }, [messages, sessions, currentSessionId, onMessagesUpdate]);
  const handleSendMessage = async (messageContent: string) => {
    setInput('');
    setIsProcessing(true);
    setStreamingMessage('');
    const currentMessages = messages;
    const userMessage: Message = { id: crypto.randomUUID(), role: 'user', content: messageContent, timestamp: Date.now() };
    setMessages((prev) => [...prev, userMessage]);
    const result = await assistantService.sendMessage({
      message: messageContent,
      model: prefs.defaultModel,
      currentMessages,
      onChunk: prefs.useStreaming ? (chunk) => setStreamingMessage((prev) => prev + chunk) : () => {}
    });
    if (!result.success) {
      let errorMessage = result.error || 'Failed to get a response.';
      if (errorMessage.toLowerCase().includes('gateway')) {
        errorMessage += ' Please retry later.';
      }
      toast.error(errorMessage);
      setMessages(currentMessages); // Revert optimistic update
    }
    // Always reload state from server to ensure consistency
    await loadMessages();
    await loadSessions(true);
    setIsProcessing(false);
    setStreamingMessage('');
  };
  const handleNewSession = useCallback(async () => {
    assistantService.newSession();
    setCurrentSessionId(assistantService.getSessionId());
    setMessages([]);
    setIsSidebarOpen(false);
  }, []);
  const handleSwitchSession = useCallback(async (id: string) => {
    const conflicts = await assistantService.switchSession(id);
    if (conflicts > 0) {
      toast.info(`${conflicts} message(s) synced from another device.`);
    }
    setCurrentSessionId(id);
    setIsSidebarOpen(false);
  }, []);
  const handleDeleteSession = useCallback(async (id: string) => {
    const success = await assistantService.deleteSession(id);
    if (success) {
      toast.success('Session deleted.');
      if (id === currentSessionId) {
        await handleNewSession();
      }
      await loadSessions(true);
    } else {
      toast.error('Failed to delete session.');
    }
  }, [currentSessionId, handleNewSession, loadSessions]);
  const handleRenameSession = useCallback(async (id: string, newTitle: string) => {
    const res = await chatService.updateSessionTitle(id, newTitle);
    if (res.success) {
      toast.success("Session renamed");
      await loadSessions(true);
    } else {
      toast.error("Failed to rename session");
    }
  }, [loadSessions]);
  const handleUpdateTags = useCallback(async (id: string, tags: string[]) => {
    await assistantService.updateSessionTags(id, tags);
    await loadSessions(true);
  }, [loadSessions]);
  const handleClearAll = useCallback(async () => {
    const success = await assistantService.clearAllSessions();
    if (success) {
      toast.success('All sessions cleared.');
      await handleNewSession();
      await loadSessions(true);
    } else {
      toast.error('Failed to clear sessions.');
    }
  }, [handleNewSession, loadSessions]);
  const handleExportSession = useCallback(async (sessionId: string) => {
    const data = await assistantService.exportSession(sessionId);
    if (data) {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(data.title as string) || 'session'}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Session exported.');
    } else {
      toast.error('Failed to export session.');
    }
  }, []);
  const handleExportAll = useCallback(async () => {
    const json = await assistantService.exportAllSessions();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cloudflaremate_sessions_${new Date().toISOString()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('All sessions exported.');
  }, []);
  const handleImport = useCallback(async (file: File) => {
    const content = await file.text();
    const result = await assistantService.importSession(content);
    toast[result.success ? 'success' : 'error'](result.message);
    if (result.success) {
      await loadSessions(true);
    }
  }, [loadSessions]);
  const handleShareSession = useCallback((sessionId: string) => {
    const url = `${window.location.origin}/share/${sessionId}`;
    navigator.clipboard.writeText(url);
    toast.success('Share link copied to clipboard!');
  }, []);
  const handleModelChange = useCallback(async (modelId: string) => {
    setPrefs(p => ({ ...p, defaultModel: modelId }));
    assistantService.savePreferences({ defaultModel: modelId });
    try {
      const res = await chatService.updateModel(modelId);
      if (res.success) {
        toast.success(`Model updated to ${MODELS.find(m => m.id === modelId)?.name || modelId}`);
      } else {
        throw new Error(res.error || 'Unknown error');
      }
    } catch (error) {
      toast.error('Model switch failed. The server may be busy; falling back to previous model.');
      // Revert preference on failure
      setPrefs(assistantService.getPreferences());
    }
  }, []);
  const handleSidebarOpenChange = (open: boolean) => {
    if (open) {
      startTransition(() => {
        setIsSidebarOpen(true);
      });
    } else {
      setIsSidebarOpen(false);
    }
  };
  const sessionPanelFallback = (
    <div className="p-4 space-y-4">
      <Skeleton className="h-32 w-full mb-2" />
      <div className="text-sm text-muted-foreground">Loading sessions...</div>
    </div>
  );
  const sessionPanel = useMemo(() =>
    <SessionsPanel
      sessions={sessions}
      currentSessionId={currentSessionId}
      onNewSession={handleNewSession}
      onSwitchSession={handleSwitchSession}
      onDeleteSession={handleDeleteSession}
      onRenameSession={handleRenameSession}
      onUpdateTags={handleUpdateTags}
      onClearAll={handleClearAll}
      onExportSession={handleExportSession}
      onShareSession={handleShareSession}
      onImport={handleImport}
      hasUnsavedChanges={hasUnsavedChanges}
      availableTags={prefs.customTags}
    />,
    [sessions, currentSessionId, hasUnsavedChanges, prefs.customTags, handleNewSession, handleSwitchSession, handleDeleteSession, handleRenameSession, handleUpdateTags, handleClearAll, handleExportSession, handleShareSession, handleImport]
  );
  return (
    <>
      <div className="w-full h-full grid grid-cols-1 md:grid-cols-[280px,1fr]">
        {!isMobile && <div className="min-w-[260px]"><Suspense fallback={sessionPanelFallback}>{sessionPanel}</Suspense></div>}
        <div className="flex flex-col h-full bg-background" aria-busy={isProcessing}>
          <header className="p-4 border-b flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {isMobile &&
                <Sheet open={isSidebarOpen} onOpenChange={handleSidebarOpenChange}>
                  <SheetTrigger asChild>
                    <Button variant="ghost" size="icon"><Menu className="w-5 h-5" /></Button>
                  </SheetTrigger>
                  <SheetContent side="left" className="p-0 w-[300px]">
                    <Suspense fallback={sessionPanelFallback}>
                      {sessionPanel}
                    </Suspense>
                  </SheetContent>
                </Sheet>
              }
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[rgb(248,128,24)] to-[rgb(99,102,241)] flex items-center justify-center">
                <Bot className="w-5 h-5 text-white" />
              </div>
              <h2 className="font-semibold text-lg">CloudflareMate</h2>
            </div>
            <div className="flex-1 max-w-xs">
              <Select value={prefs.defaultModel} onValueChange={handleModelChange} disabled={isProcessing}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select a model" />
                </SelectTrigger>
                <SelectContent>
                  {MODELS.map(model => (
                    <SelectItem key={model.id} value={model.id}>{model.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </header>
          <MemoizedChatWindow
            messages={messages}
            streamingMessage={streamingMessage}
            isProcessing={isProcessing}
            isLoadingHistory={isLoadingHistory}
            onToolInspect={(tool) => setSelectedTool(tool)}
          />
          <Composer
            input={input}
            setInput={setInput}
            isProcessing={isProcessing}
            onSendMessage={handleSendMessage}
            onSettingsClick={() => setIsSettingsOpen(true)}
          />
        </div>
      </div>
      <SettingsSheet
        isOpen={isSettingsOpen}
        onOpenChange={(open) => {
          setIsSettingsOpen(open);
          if (!open) setPrefs(assistantService.getPreferences());
        }}
        onImport={handleImport}
        onExportAll={handleExportAll}
      />
      <ToolDrawer tool={selectedTool} isOpen={!!selectedTool} onClose={() => setSelectedTool(null)} />
    </>
  );
}