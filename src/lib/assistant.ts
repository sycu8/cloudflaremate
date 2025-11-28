import { chatService, generateSessionTitle } from '@/lib/chat';
import type { SessionInfo, ChatState, Message } from '../../worker/types';
/**
 * AssistantService provides a UI-friendly wrapper around the core chatService.
 * It handles session management, optimistic UI updates, and state reconciliation.
 */
class AssistantService {
  private sessionCache = new Map<string, SessionInfo>();
  private currentSessionId: string | null = null;
  constructor() {
    this.currentSessionId = chatService.getSessionId();
  }
  public getSessionId(): string | null {
    return this.currentSessionId;
  }
  /**
   * Ensures a session exists, creating one if necessary.
   * This is typically called before sending the first message in a new chat.
   */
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
      await this.listSessions(true); // Force refresh cache
      return this.currentSessionId;
    }
    throw new Error('Failed to create or ensure session');
  }
  /**
   * Switches to a different session.
   */
  public switchSession(sessionId: string): void {
    this.currentSessionId = sessionId;
    chatService.switchSession(sessionId);
  }
  /**
   * Starts a new chat session.
   */
  public newSession(): void {
    this.currentSessionId = crypto.randomUUID();
    chatService.switchSession(this.currentSessionId);
  }
  /**
   * Fetches the list of sessions, with caching.
   */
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
  /**
   * Deletes a session.
   */
  async deleteSession(sessionId: string): Promise<boolean> {
    const response = await chatService.deleteSession(sessionId);
    if (response.success) {
      this.sessionCache.delete(sessionId);
      return true;
    }
    return false;
  }
  /**
   * Clears all sessions.
   */
  async clearAllSessions(): Promise<boolean> {
    const response = await chatService.clearAllSessions();
    if (response.success) {
      this.sessionCache.clear();
      return true;
    }
    return false;
  }
  /**
   * Fetches messages for the current session.
   */
  async getMessages(): Promise<ChatState | null> {
    if (!this.currentSessionId) return null;
    const response = await chatService.getMessages();
    if (response.success && response.data) {
      return response.data;
    }
    return null;
  }
  /**
   * Sends a message, handling streaming and session creation.
   */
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
      // If it's the first message, ensure the session is created and saved.
      if (currentMessages.length === 0) {
        await this.ensureSession(message);
      }
      const response = await chatService.sendMessage(message, model, onChunk);
      return { success: response.success, error: response.error };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'An unknown error occurred';
      console.error('Failed to send message:', message);
      return { success: false, error: message };
    }
  }
}
export const assistantService = new AssistantService();