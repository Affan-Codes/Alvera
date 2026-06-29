interface AuthDividerProps {
  label?: string;
}

export function AuthDivider({ label = "or" }: AuthDividerProps) {
  return (
    <div className="flex items-center py-1">
      <div className="h-px flex-1 bg-border" />
      <span className="px-3 text-xs tracking-widest text-muted-foreground uppercase">{label}</span>
      <div className="h-px flex-1 bg-border" />
    </div>
  );
}
