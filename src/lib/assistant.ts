import { z } from 'zod';
import { chatService, generateSessionTitle, reconcileMessages, compressContent } from '@/lib/chat';
import type { SessionInfo as BaseSessionInfo, ChatState, Message, ToolCall } from '../../worker/types';
export type { Message, ToolCall, ChatState } from '../../worker/types';
const STALE_THRESHOLD = 5 * 60 * 1000; // 5 minutes
const OFFLINE_QUEUE_KEY = 'cloudflaremate-offline-queue';
export interface SessionInfo extends BaseSessionInfo {
  tags?: string[];
}
export interface AppPreferences {
  defaultModel: string;
  useStreaming: boolean;
  customTags: string[];
}
const messageSchema = z.object({
  id: z.string(),
  role: z.enum(['user', 'assistant', 'system']),
  content: z.string(),
  timestamp: z.number(),
  toolCalls: z.array(z.any()).optional(),
});
const sessionExportSchema = z.object({
  id: z.string(),
  title: z.string(),
  createdAt: z.number(),
  lastActive: z.number(),
  tags: z.array(z.string()).optional(),
  messages: z.array(messageSchema),
  model: z.string().optional(), // For model compatibility check
});
class AssistantService {
  private sessionCache = new Map<string, SessionInfo>();
  private currentSessionId: string | null = null;
  private messageCache = new Map<string, { messages: Message[], fetchedAt: number }>();
  private preferences: AppPreferences = {
    defaultModel: 'google-ai-studio/gemini-2.5-flash',
    useStreaming: true,
    customTags: ['Cloudflare', 'Workers', 'AI Gateway'],
  };
  constructor() {
    this.loadPreferences();
    this.currentSessionId = chatService.getSessionId();
    window.addEventListener('online', this.processOfflineQueue.bind(this));
    this.processOfflineQueue();
  }
  private loadPreferences() {
    try {
      const storedPrefs = localStorage.getItem('cloudflaremate-prefs');
      if (storedPrefs) {
        this.preferences = { ...this.preferences, ...JSON.parse(storedPrefs) };
      }
    } catch (e) {
      console.warn('Could not load preferences', e);
    }
  }
  public getPreferences(): AppPreferences {
    return this.preferences;
  }
  public savePreferences(prefs: Partial<AppPreferences>) {
    this.preferences = { ...this.preferences, ...prefs };
    try {
      localStorage.setItem('cloudflaremate-prefs', JSON.stringify(this.preferences));
    } catch (e) {
      console.warn('Could not save preferences', e);
    }
  }
  private getSessionTags(sessionId: string): string[] {
    try {
      const stored = localStorage.getItem(`session-tags-${sessionId}`);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  }
  public async updateSessionTags(sessionId: string, tags: string[]): Promise<void> {
    try {
      localStorage.setItem(`session-tags-${sessionId}`, JSON.stringify(tags));
      const session = this.sessionCache.get(sessionId);
      if (session) {
        session.tags = tags;
      }
    } catch (e) {
      console.warn('Could not save tags', e);
    }
  }
  public getSessionId(): string | null {
    return this.currentSessionId;
  }
  private saveMessagesToLocal(sessionId: string, messages: Message[]) {
    try {
      const data = { messages, savedAt: Date.now() };
      localStorage.setItem(`session-${sessionId}-messages`, JSON.stringify(data));
    } catch (error) {
      console.warn('Failed to save messages to localStorage:', error);
    }
  }
  private loadMessagesFromLocal(sessionId: string): Message[] | null {
    try {
      const rawData = localStorage.getItem(`session-${sessionId}-messages`);
      if (rawData) {
        const data = JSON.parse(rawData);
        return data.messages || null;
      }
      return null;
    } catch (error) {
      console.warn('Failed to load messages from localStorage:', error);
      return null;
    }
  }
  async ensureSession(firstMessage?: string): Promise<string> {
    if (this.currentSessionId && this.sessionCache.has(this.currentSessionId)) {
      return this.currentSessionId;
    }
    const title = generateSessionTitle(firstMessage);
    const sessionId = this.currentSessionId || crypto.randomUUID();
    const response = await chatService.createSession(title, sessionId, firstMessage);
    if (response.success && response.data) {
      this.currentSessionId = response.data.sessionId;
      chatService.switchSession(this.currentSessionId);
      await this.listSessions(true);
      return this.currentSessionId;
    }
    throw new Error('Failed to create or ensure session');
  }
  public async switchSession(sessionId: string): Promise<number> {
    this.currentSessionId = sessionId;
    chatService.switchSession(sessionId);
    // Conflict resolution
    const localMessages = this.loadMessagesFromLocal(sessionId);
    const remoteState = await chatService.getMessages();
    if (remoteState.success && remoteState.data && localMessages) {
        const reconciled = reconcileMessages(localMessages, remoteState.data.messages);
        if (reconciled.length > Math.max(localMessages.length, remoteState.data.messages.length)) {
            this.saveMessagesToLocal(sessionId, reconciled);
            return reconciled.length - localMessages.length;
        }
    }
    return 0;
  }
  public newSession(): void {
    this.currentSessionId = crypto.randomUUID();
    chatService.switchSession(this.currentSessionId);
  }
  async listSessions(forceRefresh = false): Promise<SessionInfo[]> {
    if (!forceRefresh && this.sessionCache.size > 0) {
      return Array.from(this.sessionCache.values()).sort((a, b) => b.lastActive - a.lastActive);
    }
    const response = await chatService.listSessions();
    if (response.success && response.data) {
      this.sessionCache.clear();
      const sessionsWithTags = response.data.map(session => ({
        ...session,
        tags: this.getSessionTags(session.id),
      }));
      sessionsWithTags.forEach(session => this.sessionCache.set(session.id, session));
      return sessionsWithTags.sort((a, b) => b.lastActive - a.lastActive);
    }
    return [];
  }
  async deleteSession(sessionId: string): Promise<boolean> {
    const response = await chatService.deleteSession(sessionId);
    if (response.success) {
      this.sessionCache.delete(sessionId);
      this.messageCache.delete(sessionId);
      try {
        localStorage.removeItem(`session-${sessionId}-messages`);
        localStorage.removeItem(`session-tags-${sessionId}`);
      } catch (e) { console.warn('Failed to remove session from localStorage'); }
      return true;
    }
    return false;
  }
  async clearAllSessions(): Promise<boolean> {
    const response = await chatService.clearAllSessions();
    if (response.success) {
      this.sessionCache.forEach((_, sessionId) => {
        try {
          localStorage.removeItem(`session-${sessionId}-messages`);
          localStorage.removeItem(`session-tags-${sessionId}`);
        } catch (e) { console.warn('Failed to remove session from localStorage'); }
      });
      this.sessionCache.clear();
      this.messageCache.clear();
      return true;
    }
    return false;
  }
  async getMessages(): Promise<ChatState | null> {
    if (!this.currentSessionId) return null;
    const cached = this.messageCache.get(this.currentSessionId);
    if (cached && Date.now() - cached.fetchedAt < STALE_THRESHOLD) {
      const sessionInfo = this.sessionCache.get(this.currentSessionId);
      return {
        messages: cached.messages,
        sessionId: this.currentSessionId,
        isProcessing: false,
        model: sessionInfo?.title || MODELS[0].id, // Placeholder
      };
    }
    const localMessages = this.loadMessagesFromLocal(this.currentSessionId);
    if (localMessages) {
      this.messageCache.set(this.currentSessionId, { messages: localMessages, fetchedAt: Date.now() });
    }
    const response = await chatService.getMessages();
    if (response.success && response.data) {
      this.messageCache.set(this.currentSessionId, { messages: response.data.messages, fetchedAt: Date.now() });
      this.saveMessagesToLocal(this.currentSessionId, response.data.messages);
      return response.data;
    }
    if (localMessages) {
        return {
            messages: localMessages,
            sessionId: this.currentSessionId,
            isProcessing: false,
            model: this.preferences.defaultModel
        }
    }
    return null;
  }
  async sendMessage({
    message,
    model,
    currentMessages,
    onChunk,
  }: {
    message: string;
    model: string;
    currentMessages: Message[];
    onChunk: (chunk: string) => void;
  }): Promise<{ success: boolean; error?: string }> {
    try {
      if (currentMessages.length === 0) {
        await this.ensureSession(message);
      }
      const userMessage: Message = { id: crypto.randomUUID().slice(0, 8), role: 'user', content: message, timestamp: Date.now() };
      const optimisticMessages = [...currentMessages, userMessage];
      this.saveMessagesToLocal(this.currentSessionId!, optimisticMessages);
      if (!navigator.onLine) {
        this.queueOfflineMessage(userMessage);
        return { success: true, error: "You are offline. Message will be sent when you're back online." };
      }
      const response = await chatService.sendMessage(compressContent(message), model, onChunk);
      if (response.success) {
        const finalState = await chatService.getMessages();
        if (finalState.success && finalState.data) {
            this.saveMessagesToLocal(this.currentSessionId!, finalState.data.messages);
            this.messageCache.set(this.currentSessionId!, { messages: finalState.data.messages, fetchedAt: Date.now() });
        }
      }
      return { success: response.success, error: response.error };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'An unknown error occurred';
      console.error('Failed to send message:', message);
      return { success: false, error: message };
    }
  }
  private queueOfflineMessage(message: Message) {
    try {
      const queue = JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || '[]');
      queue.push({ sessionId: this.currentSessionId, message });
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
    } catch (e) {
      console.error('Failed to queue offline message:', e);
    }
  }
  private async processOfflineQueue() {
    if (!navigator.onLine) return;
    try {
      const queue = JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || '[]');
      if (queue.length === 0) return;
      for (const item of queue) {
        chatService.switchSession(item.sessionId);
        await chatService.sendMessage(item.message.content, this.preferences.defaultModel);
      }
      localStorage.removeItem(OFFLINE_QUEUE_KEY);
      chatService.switchSession(this.currentSessionId!);
    } catch (e) {
      console.error('Failed to process offline queue:', e);
    }
  }
  async getSessionMessageCount(sessionId: string): Promise<number> {
    const cached = this.messageCache.get(sessionId);
    if (cached) return cached.messages.length;
    const local = this.loadMessagesFromLocal(sessionId);
    if (local) return local.length;
    const originalSession = chatService.getSessionId();
    chatService.switchSession(sessionId);
    const state = await chatService.getMessages();
    chatService.switchSession(originalSession);
    return state.data?.messages.length || 0;
  }
  async exportSession(sessionId: string): Promise<Record<string, unknown> | null> {
    const sessionInfo = this.sessionCache.get(sessionId);
    const messages = (await this.getMessagesForExport(sessionId)) || [];
    if (!sessionInfo) return null;
    return {
      id: sessionInfo.id,
      title: sessionInfo.title,
      createdAt: sessionInfo.createdAt,
      lastActive: sessionInfo.lastActive,
      tags: sessionInfo.tags || [],
      messages,
      model: this.preferences.defaultModel,
    };
  }
  async exportAllSessions(): Promise<string> {
    const allSessions = await this.listSessions(true);
    const exportData = await Promise.all(allSessions.map(s => this.exportSession(s.id)));
    return JSON.stringify(exportData.filter(Boolean), null, 2);
  }
  async importSession(fileContent: string): Promise<{ success: boolean; message: string; }> {
    try {
      const data = JSON.parse(fileContent);
      const result = sessionExportSchema.safeParse(data);
      if (!result.success) {
        return { success: false, message: `Invalid format: ${result.error.message}` };
      }
      const imported = result.data;
      if (imported.model && !MODELS.some(m => m.id === imported.model || m.id.includes(imported.model))) {
        return { success: false, message: `Model "${imported.model}" is not supported.` };
      }
      const existing = await chatService.listSessions().then(res => res.data?.find(s => s.id === imported.id));
      if (existing && existing.lastActive > imported.lastActive) {
        return { success: false, message: 'An existing session is newer. Import aborted.' };
      }
      if (!existing) {
        await chatService.createSession(imported.title, imported.id);
      } else {
        await chatService.updateSessionTitle(imported.id, imported.title);
      }
      await this.updateSessionTags(imported.id, imported.tags || []);
      this.saveMessagesToLocal(imported.id, imported.messages);
      await this.listSessions(true);
      return { success: true, message: `Session "${imported.title}" imported.` };
    } catch (e) {
      return { success: false, message: 'Failed to parse JSON file.' };
    }
  }
  private async getMessagesForExport(sessionId: string): Promise<Message[] | null> {
    const cached = this.messageCache.get(sessionId);
    if (cached) return cached.messages;
    const local = this.loadMessagesFromLocal(sessionId);
    if (local) return local;
    const originalSession = chatService.getSessionId();
    chatService.switchSession(sessionId);
    const state = await chatService.getMessages();
    chatService.switchSession(originalSession);
    return state.data?.messages || null;
  }
}
export const assistantService = new AssistantService();
export const MODELS = [
  { id: 'google-ai-studio/gemini-2.5-flash', name: 'Gemini 2.5 Flash' },
  { id: 'google-ai-studio/gemini-2.5-pro', name: 'Gemini 2.5 Pro' },
  { id: 'openai/gpt-4o', name: 'GPT-4o' },
  { id: 'openai/gpt-3.5-turbo', name: 'GPT-3.5 Turbo' },
  { id: 'google-ai-studio/gemini-2.0-flash', name: 'Gemini 2.0 Flash' },
];