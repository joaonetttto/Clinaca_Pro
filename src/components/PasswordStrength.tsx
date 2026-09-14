import { Check, X } from "lucide-react";
import { checkPassword, passwordStrength, PASSWORD_RULE_TEXT } from "@/lib/password";
import { cn } from "@/lib/utils";

interface Props {
  value: string;
  className?: string;
}

const barColors = ["bg-destructive", "bg-amber-500", "bg-primary", "bg-accent"];

export function PasswordStrength({ value, className }: Props) {
  const c = checkPassword(value);
  const { score, label } = passwordStrength(value);

  if (!value) {
    return (
      <p className={cn("text-xs text-muted-foreground", className)}>{PASSWORD_RULE_TEXT}</p>
    );
  }

  const Item = ({ ok, text }: { ok: boolean; text: string }) => (
    <span className={cn("flex items-center gap-1", ok ? "text-accent" : "text-muted-foreground")}>
      {ok ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
      {text}
    </span>
  );

  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex gap-1">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className={cn(
              "h-1 flex-1 rounded-full transition-colors",
              i <= score ? barColors[score] : "bg-muted",
            )}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs">
        <span className="font-medium text-foreground">{label}</span>
        <Item ok={c.minLength} text="8+ caracteres" />
        <Item ok={c.hasLetter} text="1 letra" />
        <Item ok={c.hasNumber} text="1 número" />
      </div>
    </div>
  );
}
