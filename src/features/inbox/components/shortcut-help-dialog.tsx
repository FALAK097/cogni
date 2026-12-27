import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Kbd, KbdGroup } from "@/components/ui/kbd";

const SHORTCUTS: ReadonlyArray<{ keys: string[]; label: string }> = [
  { keys: ["j", "k"], label: "Move between conversations" },
  { keys: ["/"], label: "Focus search" },
  { keys: ["r"], label: "Focus reply" },
  { keys: ["e"], label: "Close or reopen conversation" },
  { keys: ["?"], label: "Keyboard shortcuts" },
  { keys: ["Esc"], label: "Clear selection or close" },
  { keys: ["Ctrl/⌘", "K"], label: "Command menu" },
];

export function ShortcutHelpDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="gap-0 p-0 sm:max-w-sm">
        <DialogHeader className="px-5 pt-5 pb-2">
          <DialogTitle className="font-display text-base font-bold tracking-tight">
            Keyboard shortcuts
          </DialogTitle>
          <DialogDescription className="sr-only">Inbox keyboard shortcuts</DialogDescription>
        </DialogHeader>
        <div className="space-y-0.5 px-3 pb-4">
          {SHORTCUTS.map((shortcut) => (
            <div
              key={shortcut.label}
              className="flex min-h-10 items-center justify-between gap-3 rounded-xl px-2"
            >
              <span className="text-sm text-foreground">{shortcut.label}</span>
              <KbdGroup>
                {shortcut.keys.map((key) => (
                  <Kbd key={key}>{key}</Kbd>
                ))}
              </KbdGroup>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
