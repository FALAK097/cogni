import { Sun, Moon } from "@/components/icons";

import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

export function ModeToggle() {
  const { setTheme, resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const label = isDark ? "Switch to light theme" : "Switch to dark theme";

  function handleToggle() {
    const style = document.createElement("style");
    style.appendChild(document.createTextNode("*,*::before,*::after{transition:none!important}"));
    document.head.appendChild(style);
    void window.getComputedStyle(document.body).opacity;
    setTheme(isDark ? "light" : "dark");
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        style.remove();
      });
    });
  }

  const button = (
    <Button
      type="button"
      className="relative size-11 shrink-0 hover:bg-accent sm:size-9"
      variant="ghost"
      size="icon"
      onClick={handleToggle}
      aria-label={label}
    >
      <Sun className="hidden size-4 dark:block" aria-hidden="true" />
      <Moon className="size-4 dark:hidden" aria-hidden="true" />
    </Button>
  );

  return (
    <TooltipProvider delay={100}>
      <Tooltip>
        <TooltipTrigger render={button} />
        <TooltipContent side="bottom">{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
