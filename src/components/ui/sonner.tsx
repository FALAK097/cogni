import { Toaster as Sonner, type ToasterProps } from "sonner";

import { AlertTriangle, CheckCircle2, Info, Loader2, XCircle } from "@/components/icons";
import { useTheme } from "@/components/theme-provider";

const Toaster = ({ ...props }: ToasterProps) => {
  const { resolvedTheme } = useTheme();

  return (
    <Sonner
      theme={resolvedTheme}
      className="toaster group"
      icons={{
        success: <CheckCircle2 className="size-4 text-success-foreground" aria-hidden="true" />,
        info: <Info className="size-4 text-info-foreground" aria-hidden="true" />,
        warning: <AlertTriangle className="size-4 text-warning-foreground" aria-hidden="true" />,
        error: <XCircle className="size-4 text-destructive-foreground" aria-hidden="true" />,
        loading: <Loader2 className="size-4 animate-spin" aria-hidden="true" />,
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "transparent",
          "--border-radius": "var(--radius-2xl)",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "cn-toast shadow-popover border-0",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
