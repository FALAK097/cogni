import { cn } from "@/lib/utils";

export function ContentLayout({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mx-auto w-full max-w-full min-w-0 bg-background px-4 py-6 sm:px-8 sm:py-8 min-h-[calc(100vh-3.5rem)] print:p-0 print:max-w-full print:overflow-visible print:m-0 print:min-h-0",
        className,
      )}
    >
      {children}
    </div>
  );
}
