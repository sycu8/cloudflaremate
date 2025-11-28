import { Wrench, Copy, Check } from 'lucide-react';
import React, { useState, useEffect, useRef } from 'react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import type { ToolCall } from '../../worker/types';
interface ToolDrawerProps {
  tool: ToolCall | null;
  isOpen: boolean;
  onClose: () => void;
}
const LazyCodeBlock = ({ content }: { content: string }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const isLarge = content.length > 2000;
  const displayedContent = isLarge && !isExpanded ? `${content.substring(0, 2000)}...` : content;
  return (
    <div className="animate-compress-fade">
      <pre className="text-xs bg-muted p-3 rounded-md overflow-x-auto max-h-96">
        <code>{displayedContent}</code>
      </pre>
      {isLarge && !isExpanded && (
        <Button variant="link" size="sm" onClick={() => setIsExpanded(true)} className="mt-2">
          Expand
        </Button>
      )}
    </div>
  );
};
export function ToolDrawer({ tool, isOpen, onClose }: ToolDrawerProps) {
  const [copied, setCopied] = useState(false);
  const firstAccordionTrigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        firstAccordionTrigger.current?.focus();
      }, 100);
    }
  }, [isOpen]);
  if (!tool) return null;
  const resultString = JSON.stringify(tool.result, null, 2);
  const handleCopy = () => {
    navigator.clipboard.writeText(resultString);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <Sheet open={isOpen} onOpenChange={onClose}>
      <SheetContent className="w-full sm:max-w-lg">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Wrench className="w-5 h-5" />
            Tool Inspector
          </SheetTitle>
          <SheetDescription>
            Detailed output from the <Badge variant="secondary">{tool.name}</Badge> tool.
          </SheetDescription>
        </SheetHeader>
        <div className="py-4 h-[calc(100%-80px)]">
          <div aria-live="polite" className="sr-only">
            {copied ? 'Result copied to clipboard' : ''}
          </div>
          <ScrollArea className="h-full pr-4">
            <Accordion type="multiple" defaultValue={['arguments', 'result']} className="w-full">
              <AccordionItem value="arguments">
                <AccordionTrigger ref={firstAccordionTrigger}>Arguments</AccordionTrigger>
                <AccordionContent>
                  <React.Suspense fallback={<div>Loading...</div>}>
                    <LazyCodeBlock content={JSON.stringify(tool.arguments, null, 2)} />
                  </React.Suspense>
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="result">
                <AccordionTrigger>Result</AccordionTrigger>
                <AccordionContent>
                  <div className="relative">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="absolute top-2 right-2 h-7 w-7"
                      onClick={handleCopy}
                      aria-label="Copy result to clipboard"
                    >
                      {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                    </Button>
                    <React.Suspense fallback={<div>Loading...</div>}>
                      <LazyCodeBlock content={resultString} />
                    </React.Suspense>
                  </div>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </ScrollArea>
        </div>
      </SheetContent>
    </Sheet>
  );
}