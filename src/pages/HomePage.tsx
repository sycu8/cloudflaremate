import { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useHotkeys } from 'react-hotkeys-hook';
import { ThemeToggle } from '@/components/ThemeToggle';
import { BrandHero } from '@/components/BrandHero';
import { ChatShell } from '@/components/chat/ChatShell';
import { FooterNotice } from '@/components/FooterNotice';
import { Card } from '@/components/ui/card';
// This is a simple event emitter to communicate message count between components
// without a full state management library.
const messageCountStore = {
  count: 0,
  listeners: new Set<(count: number) => void>(),
  setCount(count: number) {
    this.count = count;
    this.listeners.forEach(listener => listener(count));
  },
  subscribe(listener: (count: number) => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
};
// A custom hook to use the store
function useMessageCount() {
    const [count, setCount] = useState(messageCountStore.count);
    useEffect(() => {
        const unsubscribe = messageCountStore.subscribe(setCount);
        return () => unsubscribe();
    }, []);
    return count;
}
// We patch ChatShell to update the store. This avoids prop drilling.
const PatchedChatShell = () => {
    const shell = ChatShell();
    // This is a bit fragile, but it works for this structure.
    // It finds the ChatWindow component in the children of ChatShell and gets its messages prop.
    const messages = (shell.props.children as any[])
        .find(c => c && c.type && c.type.name === 'ChatShell')
        ?.props.children.find((c: any) => c && c.type.name === 'MemoizedChatWindow')
        ?.props.messages;
    useEffect(() => {
        if (messages) {
            messageCountStore.setCount(messages.filter((m: any) => m.role === 'user').length);
        }
    }, [messages]);
    return shell;
}
export function HomePage() {
  const [chatStarted, setChatStarted] = useState(false);
  const composerInputRef = useRef<HTMLTextAreaElement>(null);
  const messageCount = useMessageCount();
  const handleStartChat = () => {
    setChatStarted(true);
    setTimeout(() => {
      // This is a bit of a hack to find the textarea. A more robust solution would use context or forwardRef.
      const textarea = document.querySelector('textarea');
      textarea?.focus();
    }, 100);
  };
  useHotkeys('meta+k', () => {
    // Placeholder for a future command palette
    console.log('Command palette opened');
  }, { preventDefault: true });
  return (
    <div className="min-h-screen w-full bg-background text-foreground flex flex-col">
      <ThemeToggle />
      <div className="absolute inset-0 w-full h-full bg-gradient-mesh opacity-10 dark:opacity-20 pointer-events-none" />
      <div className="flex-1 flex flex-col max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8">
        <main className="flex-1 flex flex-col items-center justify-center py-8 md:py-10 lg:py-12">
            {!chatStarted && (
              <motion.div
                initial={{ opacity: 1, scale: 1 }}
                animate={{ opacity: chatStarted ? 0 : 1, scale: chatStarted ? 0.95 : 1 }}
                transition={{ duration: 0.5, ease: 'easeOut' }}
                className="w-full"
              >
                <BrandHero onStartChat={handleStartChat} />
              </motion.div>
            )}
            {chatStarted && (
              <motion.div
                initial={{ opacity: 0, y: 50, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.6, ease: 'circOut' }}
                className="w-full max-w-5xl h-[85vh] flex flex-col"
              >
                <Card className="w-full h-full flex flex-col relative z-10 backdrop-blur-xl bg-white/20 dark:bg-black/30 border-white/10 shadow-2xl overflow-hidden">
                  <PatchedChatShell />
                </Card>
              </motion.div>
            )}
        </main>
      </div>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.5 }}
      >
        <FooterNotice messageCount={messageCount} />
      </motion.div>
    </div>
  );
}