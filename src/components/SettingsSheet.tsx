import React, { useState, useEffect, useRef } from 'react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from "@/components/ui/sheet";
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from '@/components/ui/badge';
import { X } from 'lucide-react';
import { toast } from 'sonner';
import { assistantService, AppPreferences } from '@/lib/assistant';
import { MODELS } from '@/lib/chat';
interface SettingsSheetProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onImport: (file: File) => void;
  onExportAll: () => void;
}
export function SettingsSheet({ isOpen, onOpenChange, onImport, onExportAll }: SettingsSheetProps) {
  const [prefs, setPrefs] = useState<AppPreferences>(assistantService.getPreferences());
  const [newTag, setNewTag] = useState('');
  const importRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (isOpen) {
      setPrefs(assistantService.getPreferences());
    }
  }, [isOpen]);
  const handleSave = () => {
    assistantService.savePreferences(prefs);
    toast.success('Settings saved.');
    onOpenChange(false);
  };
  const handleAddTag = () => {
    const trimmedTag = newTag.trim();
    if (trimmedTag && !prefs.customTags.includes(trimmedTag) && trimmedTag.length <= 20) {
      setPrefs(p => ({ ...p, customTags: [...p.customTags, trimmedTag] }));
      setNewTag('');
    } else if (trimmedTag.length > 20) {
      toast.error("Tag can't be longer than 20 characters.");
    } else if (prefs.customTags.includes(trimmedTag)) {
      toast.warning("Tag already exists.");
    }
  };
  const handleRemoveTag = (tagToRemove: string) => {
    setPrefs(p => ({ ...p, customTags: p.customTags.filter(t => t !== tagToRemove) }));
  };
  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImport(file);
      onOpenChange(false);
    }
  };
  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>CloudflareMate Settings</SheetTitle>
          <SheetDescription>
            Manage your preferences and session data.
          </SheetDescription>
        </SheetHeader>
        <div className="py-4 space-y-6">
          <div className="space-y-2">
            <Label htmlFor="default-model">Default AI Model</Label>
            <Select
              value={prefs.defaultModel}
              onValueChange={(value) => setPrefs(p => ({ ...p, defaultModel: value }))}
            >
              <SelectTrigger id="default-model">
                <SelectValue placeholder="Select a model" />
              </SelectTrigger>
              <SelectContent>
                {MODELS.map((m) => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center justify-between">
            <Label htmlFor="streaming-mode">Enable Streaming Responses</Label>
            <Switch
              id="streaming-mode"
              checked={prefs.useStreaming}
              onCheckedChange={(checked) => setPrefs(p => ({ ...p, useStreaming: checked }))}
            />
          </div>
          <div className="space-y-2">
            <Label>Manage Session Tags</Label>
            <div className="flex gap-2">
              <Input
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                placeholder="Add new tag"
                onKeyDown={(e) => e.key === 'Enter' && handleAddTag()}
              />
              <Button onClick={handleAddTag}>Add</Button>
            </div>
            <div className="flex flex-wrap gap-2 pt-2">
              {prefs.customTags.map(tag => (
                <Badge key={tag} variant="secondary" className="flex items-center gap-1">
                  {tag}
                  <button onClick={() => handleRemoveTag(tag)} className="rounded-full hover:bg-muted-foreground/20">
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              ))}
            </div>
          </div>
          <div className="space-y-2 pt-4 border-t">
            <h3 className="font-semibold">Data Management</h3>
            <div className="flex gap-2">
              <Button variant="outline" className="w-full" onClick={() => importRef.current?.click()}>Import Sessions</Button>
              <Button variant="outline" className="w-full" onClick={onExportAll}>Export All</Button>
              <input type="file" ref={importRef} className="hidden" accept=".json" onChange={handleFileImport} />
            </div>
          </div>
        </div>
        <SheetFooter>
          <Button onClick={handleSave} className="w-full">Save Changes</Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}