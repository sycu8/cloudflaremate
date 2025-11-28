import React, { useRef, useEffect } from 'react';
import { SendHorizonal, Settings2, BrainCircuit } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { toast } from 'sonner';
interface ComposerProps {
  input: string;
  setInput: (value: string) => void;
  isProcessing: boolean;
  onSendMessage: (message: string) => void;
  onSettingsClick: () => void;
}
export function Composer({ input, setInput, isProcessing, onSendMessage, onSettingsClick }: ComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isProcessing) return;
    onSendMessage(input.trim());
  };
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };
  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    if (value.length > 4500 && value.length < 4510) {
        toast.warning("You're approaching the message character limit.");
    }
    setInput(value);
  }
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = 'auto';
      const scrollHeight = textarea.scrollHeight;
      textarea.style.height = `${Math.min(scrollHeight, 192)}px`; // max-h-48
    }
  }, [input]);
  const handleKnowledgeSearch = () => {
    const prefix = "Search across my knowledge on Cloudflare and ChatGPT: ";
    if (!input.startsWith(prefix)) {
        setInput(prefix + input);
    }
    textareaRef.current?.focus();
  }
  return (
    <form onSubmit={handleSubmit} className="p-4 border-t bg-background">
      <div className="relative">
        <Textarea
          ref={textareaRef}
          value={input}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          placeholder="Ask about Cloudflare, ChatGPT knowledge, or anything..."
          className="flex-1 min-h-[44px] max-h-48 resize-none pr-24 py-3 pl-12 bg-secondary border-input"
          rows={1}
          disabled={isProcessing}
          maxLength={5000}
        />
        <div className="absolute left-2 top-1/2 -translate-y-1/2">
            <TooltipProvider>
                <Tooltip>
                    <TooltipTrigger asChild>
                        <Button type="button" variant="ghost" size="icon" onClick={handleKnowledgeSearch} disabled={isProcessing}>
                            <BrainCircuit className="w-5 h-5" />
                        </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                        <p>Search knowledge base (supports GPT-4o, Gemini)</p>
                    </TooltipContent>
                </Tooltip>
            </TooltipProvider>
        </div>
        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button type="button" variant="ghost" size="icon" onClick={onSettingsClick} disabled={isProcessing}>
                  <Settings2 className="w-5 h-5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>Settings</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <Button
            type="submit"
            size="icon"
            disabled={!input.trim() || isProcessing}
            className="w-9 h-9 bg-[rgb(99,102,241)] hover:bg-[rgb(99,102,241,0.9)]"
          >
            <SendHorizonal className="w-5 h-5" />
          </Button>
        </div>
      </div>
    </form>
  );
}