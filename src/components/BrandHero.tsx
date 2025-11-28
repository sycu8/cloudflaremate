import { motion } from 'framer-motion';
import { Bot } from 'lucide-react';
import { Button } from '@/components/ui/button';
interface BrandHeroProps {
  onStartChat: () => void;
}
export function BrandHero({ onStartChat }: BrandHeroProps) {
  return (
    <div className="text-center space-y-6 relative z-10 mb-8 animate-fade-in">
      <div className="flex justify-center">
        <motion.div
          className="w-20 h-20 rounded-3xl bg-gradient-to-br from-[rgb(248,128,24)] to-[rgb(248,128,24,0.8)] flex items-center justify-center shadow-lg shadow-[rgb(248,128,24,0.3)]"
          animate={{ y: [-5, 5, -5] }}
          transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
        >
          <motion.div
            animate={{ rotate: [0, 15, -15, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
          >
            <Bot className="w-10 h-10 text-white" />
          </motion.div>
        </motion.div>
      </div>
      <motion.h1
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.2 }}
        className="text-5xl md:text-6xl font-display font-bold text-balance leading-tight text-foreground"
      >
        Meet <span className="text-transparent bg-clip-text bg-gradient-to-r from-[rgb(248,128,24)] to-[rgb(99,102,241)]">WhisperMate</span>
      </motion.h1>
      <motion.p
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.4 }}
        className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto text-pretty"
      >
        Your personal AI assistant, ready to answer questions about your knowledge base, Cloudflare, and more.
      </motion.p>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.6 }}
      >
        <Button 
          size="lg" 
          onClick={onStartChat}
          className="bg-[rgb(99,102,241)] hover:bg-[rgb(99,102,241,0.9)] text-white font-semibold px-8 py-6 text-lg transition-all duration-300 hover:shadow-lg hover:shadow-[rgb(99,102,241,0.4)] hover:-translate-y-1 active:scale-95"
        >
          Start Chatting
        </Button>
      </motion.div>
    </div>
  );
}