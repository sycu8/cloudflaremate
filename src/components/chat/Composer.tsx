import React, { useRef, useEffect, useState } from 'react';
import { SendHorizonal, Settings2, BrainCircuit, ChevronDown } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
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
const knowledgeCategories = [
  { value: 'cloudflare', label: 'Cloudflare Knowledge', prefix: 'Search Cloudflare knowledge: ' },
  { value: 'chatgpt', label: 'ChatGPT/OpenAI Knowledge', prefix: 'Search my ChatGPT knowledge on: ' }
];
const commonQueries = [
  'Cloudflare Workers',
  'Cloudflare AI Gateway',
  'Durable Objects',
  'ChatGPT API usage',
  'OpenAI models',
  'Cloudflare D1',
  'Hono on Workers'
];
export function Composer({ input, setInput, isProcessing, onSendMessage, onSettingsClick }: ComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [isSuggesting, setIsSuggesting] = useState(false);
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isProcessing) return;
    onSendMessage(input.trim());
    setIsSuggesting(false);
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
  };
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = 'auto';
      const scrollHeight = textarea.scrollHeight;
      textarea.style.height = `${Math.min(scrollHeight, 192)}px`; // max-h-48
    }
  }, [input]);
  const handleKnowledgeSelect = (prefix: string) => {
    const currentInput = input;
    // Remove any existing prefix before adding the new one
    const existingPrefix = knowledgeCategories.find(cat => currentInput.startsWith(cat.prefix));
    const baseInput = existingPrefix ? currentInput.substring(existingPrefix.prefix.length) : currentInput;
    setInput(prefix + baseInput);
    textareaRef.current?.focus();
  };
  const handleSuggestionSelect = (suggestion: string) => {
    const prefix = knowledgeCategories.find(cat => input.startsWith(cat.prefix))?.prefix || '';
    setInput(prefix + suggestion);
    setIsSuggesting(false);
    textareaRef.current?.focus();
  };
  return (
    <form onSubmit={handleSubmit} className="p-4 border-t bg-background">
      <Popover open={isSuggesting} onOpenChange={setIsSuggesting}>
        <PopoverTrigger asChild>
          <div className="relative">
            <Textarea
              ref={textareaRef}
              value={input}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              onFocus={() => setIsSuggesting(true)}
              placeholder="Ask about Cloudflare Workers, AI Gateway, or expertise..."
              className="flex-1 min-h-[44px] max-h-48 resize-none pr-24 py-3 pl-12 bg-secondary border-input"
              rows={1}
              disabled={isProcessing}
              maxLength={5000}
            />
            <div className="absolute left-1.5 top-1/2 -translate-y-1/2">
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button type="button" variant="ghost" size="icon" disabled={isProcessing}>
                          <BrainCircuit className="w-5 h-5" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start">
                        {knowledgeCategories.map(cat => (
                          <DropdownMenuItem key={cat.value} onSelect={() => handleKnowledgeSelect(cat.prefix)}>
                            {cat.label}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TooltipTrigger>
                  <TooltipContent side="top" align="start">
                    <p className="max-w-xs">
                      Select a knowledge category to prefix your query. This uses web search on official docs and forums.
                    </p>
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
        </PopoverTrigger>
        <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start" side="top">
          <AnimatePresence>
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.2 }}
            >
              <Command>
                <CommandInput placeholder="Type to filter suggestions..." />
                <CommandList>
                  <CommandEmpty>No results found.</CommandEmpty>
                  <CommandGroup heading="Suggestions">
                    {commonQueries.map((query) => (
                      <CommandItem key={query} onSelect={() => handleSuggestionSelect(query)}>
                        {query}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </motion.div>
          </AnimatePresence>
        </PopoverContent>
      </Popover>
    </form>
  );
}