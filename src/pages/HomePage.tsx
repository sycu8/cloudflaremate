import { useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { ThemeToggle } from '@/components/ThemeToggle';
import { BrandHero } from '@/components/BrandHero';
import { ChatShell } from '@/components/chat/ChatShell';
import { FooterNotice } from '@/components/FooterNotice';
import { Card } from '@/components/ui/card';
export function HomePage() {
  const [chatStarted, setChatStarted] = useState(false);
  const composerInputRef = useRef<HTMLTextAreaElement>(null);
  const handleStartChat = () => {
    setChatStarted(true);
    setTimeout(() => {
      composerInputRef.current?.focus();
    }, 100);
  };
  return (
    <div className="min-h-screen w-full bg-background text-foreground flex flex-col">
      <ThemeToggle />
      <div className="absolute inset-0 w-full h-full bg-gradient-mesh opacity-10 dark:opacity-20 pointer-events-none" />
      <main className="flex-1 flex flex-col items-center justify-center p-4">
        <div className="max-w-7xl w-full mx-auto flex flex-col items-center">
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
                <ChatShell />
              </Card>
            </motion.div>
          )}
        </div>
      </main>
      <FooterNotice messageCount={0} />
    </div>
  );
}