import { AlertTriangle } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
interface FooterNoticeProps {
  messageCount: number;
}
export function FooterNotice({ messageCount }: FooterNoticeProps) {
  return (
    <footer className="w-full text-center text-xs text-muted-foreground/80 py-4 relative z-10">
      <div className="flex items-center justify-center gap-4">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <div className="flex items-center gap-1.5 cursor-help">
                <AlertTriangle className="w-3 h-3 text-amber-500" />
                <span>AI request capacity is limited.</span>
              </div>
            </TooltipTrigger>
            <TooltipContent>
              <p className="max-w-xs">
                AI request capacity is shared and limited. You may encounter throttling—please retry later.
              </p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
        <span className="opacity-60">|</span>
        <span>{messageCount} requests this session</span>
         <span className="opacity-60">|</span>
        <span>Built with ❤️ at Cloudflare</span>
      </div>
    </footer>
  );
}