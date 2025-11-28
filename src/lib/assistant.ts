import { chatService, generateSessionTitle } from '@/lib/chat';
import type { SessionInfo, ChatState, Message } from '../../worker/types';
const STALE_THRESHOLD = 5 * 60 * 1000; // 5 minutes
class AssistantService {
  private sessionCache = new Map<string, SessionInfo>();
  private currentSessionId: string | null = null;
  private messageCache = new Map<string, { messages: Message[], fetchedAt: number }>();
  constructor() {
    this.currentSessionId = chatService.getSessionId();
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
  public switchSession(sessionId: string): void {
    this.currentSessionId = sessionId;
    chatService.switchSession(sessionId);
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
      response.data.forEach(session => this.sessionCache.set(session.id, session));
      return response.data.sort((a, b) => b.lastActive - a.lastActive);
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
            model: MODELS[0].id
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
      const userMessage: Message = { id: crypto.randomUUID(), role: 'user', content: message, timestamp: Date.now() };
      const optimisticMessages = [...currentMessages, userMessage];
      this.saveMessagesToLocal(this.currentSessionId!, optimisticMessages);
      const response = await chatService.sendMessage(message, model, onChunk);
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
  async getSessionMessageCount(sessionId: string): Promise<number> {
    const cached = this.messageCache.get(sessionId);
    if (cached) return cached.messages.length;
    const local = this.loadMessagesFromLocal(sessionId);
    if (local) return local.length;
    // This could be slow if called for many sessions, but it's a fallback.
    const originalSession = chatService.getSessionId();
    chatService.switchSession(sessionId);
    const state = await chatService.getMessages();
    chatService.switchSession(originalSession);
    return state.data?.messages.length || 0;
  }
  async exportData(sessionId: string): Promise<Record<string, unknown> | null> {
    const sessionInfo = this.sessionCache.get(sessionId);
    const messages = (await this.getMessagesForExport(sessionId)) || [];
    if (!sessionInfo) return null;
    return {
      id: sessionInfo.id,
      title: sessionInfo.title,
      createdAt: sessionInfo.createdAt,
      lastActive: sessionInfo.lastActive,
      messages,
    };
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
  { id: 'google-ai-studio/gemini-2.0-flash', name: 'Gemini 2.0 Flash' },
];