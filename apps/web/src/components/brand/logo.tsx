import { cn } from "@/lib/utils";

export function LogoMark({ size = 28, className, label }: { size?: number; className?: string; label?: string }) {
  return (
    <img src="/medha.svg" alt={label ?? ""} width={size} height={size} className={cn("shrink-0", className)} />
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark />
      <span className="text-[17px] font-semibold tracking-tight">
        Medha
      </span>
    </span>
  );
}
