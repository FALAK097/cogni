"use client";

import * as React from "react";
import { Sun, Moon } from "@/components/icons";
import { useTheme } from "next-themes";

import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

export function ModeToggle() {
  const { setTheme, theme, resolvedTheme } = useTheme();

  function handleToggle() {
    const style = document.createElement("style");
    style.appendChild(document.createTextNode("*,*::before,*::after{transition:none!important}"));
    document.head.appendChild(style);
    void window.getComputedStyle(document.body).opacity;
    const current = resolvedTheme ?? theme;
    setTheme(current === "dark" ? "light" : "dark");
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        style.remove();
      });
    });
  }

  const button = (
    <Button
      className="relative size-11 shrink-0 hover:bg-transparent sm:size-9"
      variant="ghost"
      size="icon"
      onClick={handleToggle}
      aria-label="Switch theme"
    >
      <Sun className="hidden size-4 dark:block" />
      <Moon className="size-4 dark:hidden" />
      <span className="sr-only">Switch theme</span>
    </Button>
  );

  return (
    <TooltipProvider delay={100}>
      <Tooltip>
        <TooltipTrigger render={button} />
        <TooltipContent side="bottom">Switch theme</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
