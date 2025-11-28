import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { useHotkeys } from 'react-hotkeys-hook';
import { Toaster, toast } from 'sonner';
import { ThemeToggle } from '@/components/ThemeToggle';
import { BrandHero } from '@/components/BrandHero';
import { ChatShell } from '@/components/chat/ChatShell';
import { FooterNotice } from '@/components/FooterNotice';
import { Card } from '@/components/ui/card';
import type { Message } from '../../worker/types';
export function HomePage() {
  const [chatStarted, setChatStarted] = useState(false);
  const [messageCount, setMessageCount] = useState(0);
  const handleStartChat = () => {
    setChatStarted(true);
    setTimeout(() => {
      const textarea = document.querySelector('textarea');
      textarea?.focus();
    }, 100);
  };
  const handleMessagesUpdate = useCallback((messages: Message[]) => {
    setMessageCount(messages.filter((m) => m.role === 'user').length);
  }, []);
  useHotkeys('mod+k', (e) => {
    e.preventDefault();
    toast.info('Command Palette coming soon!');
  }, { preventDefault: true });
  return (
    <div className="min-h-screen w-full bg-background text-foreground flex flex-col">
      <ThemeToggle />
      <div className="absolute inset-0 w-full h-full bg-gradient-mesh opacity-10 dark:opacity-20 pointer-events-none -z-10" />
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
                <ChatShell onMessagesUpdate={handleMessagesUpdate} />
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
      <Toaster richColors position="top-center" />
    </div>
  );
}