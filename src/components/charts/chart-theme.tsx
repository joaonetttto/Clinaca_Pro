// Shared chart primitives: custom tooltips, currency formatting and subtle grid/axis presets.
// Visual-only layer — no data logic lives here.

export const fmtBRL = (v: number) =>
  Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const fmtCompactBRL = (v: number) =>
  Math.abs(v) >= 1000 ? `R$ ${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}k` : `R$ ${v}`;

// Subtle grid / axis presets
export const gridProps = {
  strokeDasharray: "3 3",
  stroke: "hsl(var(--border) / 0.5)",
  vertical: false,
} as const;

export const axisProps = {
  tick: { fontSize: 11 },
  stroke: "hsl(var(--muted-foreground))",
  tickLine: false,
  axisLine: false,
} as const;

const TooltipShell = ({ label, children }: { label?: string; children: React.ReactNode }) => (
  <div className="rounded-lg border border-border bg-card px-3 py-2 shadow-lg text-xs min-w-[140px]">
    {label != null && <p className="font-semibold text-foreground mb-1.5">{label}</p>}
    <div className="space-y-1">{children}</div>
  </div>
);

const Row = ({ color, name, value }: { color?: string; name: string; value: string }) => (
  <div className="flex items-center justify-between gap-4">
    <span className="flex items-center gap-1.5 text-muted-foreground">
      <span className="w-2 h-2 rounded-full shrink-0" style={{ background: color || "hsl(var(--primary))" }} />
      {name}
    </span>
    <span className="font-semibold text-foreground tabular-nums">{value}</span>
  </div>
);

const pickColor = (p: any) => p.color || p.payload?.fill || p.fill || p.stroke;

/** Tooltip for monetary values (R$) */
export const CurrencyTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <TooltipShell label={label}>
      {payload.map((p: any, i: number) => (
        <Row key={i} color={pickColor(p)} name={p.name} value={fmtBRL(Number(p.value))} />
      ))}
    </TooltipShell>
  );
};

/** Tooltip for percentage values */
export const PercentTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <TooltipShell label={label}>
      {payload.map((p: any, i: number) => (
        <Row key={i} color={pickColor(p)} name={p.name} value={`${Number(p.value)}%`} />
      ))}
    </TooltipShell>
  );
};

/** Tooltip for plain counts */
export const CountTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <TooltipShell label={label}>
      {payload.map((p: any, i: number) => (
        <Row key={i} color={pickColor(p)} name={p.name} value={Number(p.value).toLocaleString("pt-BR")} />
      ))}
    </TooltipShell>
  );
};
