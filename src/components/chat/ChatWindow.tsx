import React, { useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Bot, User, Clock, Wrench, ChevronDown, Cloudflare } from 'lucide-react';
import { format } from 'date-fns';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import type { Message, ToolCall } from '../../../../worker/types';
const FormattedTime = ({ timestamp }: { timestamp: number }) => (
  <span className="text-xs opacity-70 flex items-center gap-1">
    <Clock className="w-3 h-3" />
    {format(new Date(timestamp), 'h:mm a')}
  </span>
);
const ToolCallDisplay = ({ toolCalls }: { toolCalls: ToolCall[] }) => (
  <div className="mt-2 pt-2 border-t border-current/10">
    <div className="flex items-center gap-1.5 mb-2 text-xs opacity-80 font-medium">
      <Wrench className="w-3.5 h-3.5" />
      <span>Tools Used</span>
    </div>
    <Accordion type="single" collapsible className="w-full">
      {toolCalls.map((tool) => (
        <AccordionItem value={tool.id} key={tool.id} className="border-current/10">
          <AccordionTrigger className="text-sm py-2 hover:no-underline">
            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="text-xs">{tool.name}</Badge>
            </div>
          </AccordionTrigger>
          <AccordionContent>
            <pre className="text-xs bg-secondary p-2 rounded-md overflow-x-auto">
              <code>{JSON.stringify(tool.arguments, null, 2)}</code>
            </pre>
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  </div>
);
const MessageBubble = ({ msg }: { msg: Message }) => {
  const isUser = msg.role === 'user';
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className={`flex items-end gap-2 ${isUser ? 'justify-end' : 'justify-start'}`}
    >
      {!isUser && <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center flex-shrink-0"><Bot className="w-5 h-5" /></div>}
      <div
        className={`max-w-[85%] p-3 rounded-2xl ${
          isUser
            ? 'bg-primary text-primary-foreground rounded-br-lg'
            : 'bg-muted rounded-bl-lg'
        }`}
      >
        <p className="whitespace-pre-wrap text-base">{msg.content}</p>
        {msg.toolCalls && msg.toolCalls.length > 0 && <ToolCallDisplay toolCalls={msg.toolCalls} />}
        <div className={`mt-2 text-right ${isUser ? 'text-primary-foreground/70' : ''}`}>
          <FormattedTime timestamp={msg.timestamp} />
        </div>
      </div>
      {isUser && <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center flex-shrink-0"><User className="w-5 h-5" /></div>}
    </motion.div>
  );
};
const StreamingBubble = ({ content }: { content: string }) => (
  <div className="flex items-end gap-2 justify-start">
    <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center flex-shrink-0"><Bot className="w-5 h-5" /></div>
    <div className="bg-muted p-3 rounded-2xl rounded-bl-lg max-w-[85%]">
      <p className="whitespace-pre-wrap text-base">{content}<span className="animate-pulse">|</span></p>
    </div>
  </div>
);
const LoadingSkeleton = () => (
  <div className="flex items-end gap-2">
    <Skeleton className="w-8 h-8 rounded-full" />
    <div className="space-y-2">
      <Skeleton className="h-4 w-[250px]" />
      <Skeleton className="h-4 w-[200px]" />
    </div>
  </div>
);
interface ChatWindowProps {
  messages: Message[];
  streamingMessage: string;
  isProcessing: boolean;
  isLoadingHistory: boolean;
}
export function ChatWindow({ messages, streamingMessage, isProcessing, isLoadingHistory }: ChatWindowProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, streamingMessage]);
  return (
    <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
      {isLoadingHistory ? (
        <LoadingSkeleton />
      ) : messages.length === 0 && !isProcessing ? (
        <div className="text-center text-muted-foreground pt-16 animate-fade-in">
          <Cloudflare className="w-16 h-16 mx-auto mb-4 opacity-20" />
          <p className="font-semibold">Welcome to WhisperMate</p>
          <p className="text-sm">Start the conversation by typing a message below.</p>
        </div>
      ) : (
        messages.map((msg) => <MessageBubble key={msg.id} msg={msg} />)
      )}
      {streamingMessage && <StreamingBubble content={streamingMessage} />}
      {isProcessing && !streamingMessage && <LoadingSkeleton />}
    </div>
  );
}