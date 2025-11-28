import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Bot, Menu, X } from 'lucide-react';
import { SessionsPanel } from './SessionsPanel';
import { ChatWindow } from './ChatWindow';
import { Composer } from './Composer';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue } from
"@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useIsMobile } from '@/hooks/use-mobile';
import { assistantService } from '@/lib/assistant';
import { MODELS } from '@/lib/chat';
import { Toaster, toast } from 'sonner';
import type { SessionInfo, Message } from "../../../worker/types";const chatService = { _stub: true, init: (...args: unknown[]): void => {console.warn('chatService.init not implemented', args);}, getValue: <T = unknown,>(key: string): T | undefined => {console.warn('chatService.getValue not implemented', key);return undefined;}, setValue: <T = unknown,>(key: string, value: T): void => {console.warn('chatService.setValue not implemented', key, value);}
} as const;export function ChatShell() {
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

  const [model, setModel] = useState(MODELS[0].id);
  const [useStreaming, setUseStreaming] = useState(true);
  const isMobile = useIsMobile();
  const composerInputRef = useRef<HTMLTextAreaElement>(null);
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
      setMessages(chatState?.messages || []);
      if (chatState?.model) setModel(chatState.model);
    } catch (error) {
      toast.error('Failed to load messages for this session.');
      setMessages([]);
    } finally {
      setIsLoadingHistory(false);
    }
  }, [currentSessionId]);
  useEffect(() => {
    loadSessions();
  }, [loadSessions]);
  useEffect(() => {
    loadMessages();
  }, [loadMessages]);
  useEffect(() => {
    const isUnsaved = messages.length > 0 && currentSessionId != null && !sessions.some((s) => s.id === currentSessionId);
    setHasUnsavedChanges(isUnsaved);
  }, [messages, sessions, currentSessionId]);
  const handleSendMessage = async (messageContent: string) => {
    setInput('');
    setIsProcessing(true);
    setStreamingMessage('');
    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      content: messageContent,
      timestamp: Date.now()
    };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    const result = await assistantService.sendMessage({
      message: messageContent,
      model,
      currentMessages: messages,
      onChunk: useStreaming ? (chunk) => setStreamingMessage((prev) => prev + chunk) : () => {}
    });
    if (!result.success) {
      toast.error(result.error || 'Failed to get a response.');
      setMessages(messages);
    }
    await loadMessages();
    await loadSessions(true);
    setIsProcessing(false);
    setStreamingMessage('');
  };
  const handleNewSession = async () => {
    assistantService.newSession();
    setCurrentSessionId(assistantService.getSessionId());
    setMessages([]);
    setIsSidebarOpen(false);
  };
  const handleSwitchSession = (id: string) => {
    assistantService.switchSession(id);
    setCurrentSessionId(id);
    setIsSidebarOpen(false);
  };
  const handleDeleteSession = async (id: string) => {
    const success = await assistantService.deleteSession(id);
    if (success) {
      toast.success('Session deleted.');
      if (id === currentSessionId) {
        handleNewSession();
      }
      await loadSessions(true);
    } else {
      toast.error('Failed to delete session.');
    }
  };
  const handleRenameSession = async (id: string, newTitle: string) => {
    const res = await chatService.updateSessionTitle(id, newTitle);
    if (res.success) {
      toast.success("Session renamed");
      await loadSessions(true);
    } else {
      toast.error("Failed to rename session");
    }
  };
  const handleClearAll = async () => {
    const success = await assistantService.clearAllSessions();
    if (success) {
      toast.success('All sessions cleared.');
      handleNewSession();
      await loadSessions(true);
    } else {
      toast.error('Failed to clear sessions.');
    }
  };
  const sessionPanel =
  <SessionsPanel
    sessions={sessions}
    currentSessionId={currentSessionId}
    onNewSession={handleNewSession}
    onSwitchSession={handleSwitchSession}
    onDeleteSession={handleDeleteSession}
    onRenameSession={handleRenameSession}
    onClearAll={handleClearAll}
    hasUnsavedChanges={hasUnsavedChanges} />;


  return (
    <>
      <div className="w-full h-full grid grid-cols-1 md:grid-cols-[280px,1fr]">
        {!isMobile && <div className="min-w-[260px]">{sessionPanel}</div>}
        <div className="flex flex-col h-full bg-background">
          <header className="p-4 border-b flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {isMobile &&
              <Sheet open={isSidebarOpen} onOpenChange={setIsSidebarOpen}>
                  <SheetTrigger asChild>
                    <Button variant="ghost" size="icon"><Menu className="w-5 h-5" /></Button>
                  </SheetTrigger>
                  <SheetContent side="left" className="p-0 w-[300px]">
                    {sessionPanel}
                  </SheetContent>
                </Sheet>
              }
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[rgb(248,128,24)] to-[rgb(99,102,241)] flex items-center justify-center">
                <Bot className="w-5 h-5 text-white" />
              </div>
              <h2 className="font-semibold text-lg">WhisperMate</h2>
            </div>
          </header>
          <ChatWindow
            messages={messages}
            streamingMessage={streamingMessage}
            isProcessing={isProcessing}
            isLoadingHistory={isLoadingHistory} />

          <Composer
            input={input}
            setInput={setInput}
            isProcessing={isProcessing}
            onSendMessage={handleSendMessage}
            onSettingsClick={() => setIsSettingsOpen(true)} />

        </div>
      </div>
      <Sheet open={isSettingsOpen} onOpenChange={setIsSettingsOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Settings</SheetTitle>
          </SheetHeader>
          <div className="py-4 space-y-6">
            <div className="space-y-2">
              <Label>AI Model</Label>
              <Select value={model} onValueChange={setModel}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a model" />
                </SelectTrigger>
                <SelectContent>
                  {MODELS.map((m) => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="streaming-mode">Streaming Mode</Label>
              <Switch
                id="streaming-mode"
                checked={useStreaming}
                onCheckedChange={setUseStreaming} />

            </div>
          </div>
        </SheetContent>
      </Sheet>
      <Toaster richColors />
    </>);

}