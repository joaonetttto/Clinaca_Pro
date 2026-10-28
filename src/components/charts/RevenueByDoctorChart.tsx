import { useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, LabelList } from "recharts";
import { useIsMobile } from "@/hooks/use-mobile";
import { fmtBRL, fmtCompactBRL, gridProps } from "./chart-theme";

interface Item { name: string; value: number; count?: number }

const truncate = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1)}…` : s);

const DoctorTooltip = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload as Item;
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2 shadow-lg text-xs min-w-[160px]">
      <p className="font-semibold text-foreground mb-1.5 max-w-[240px] break-words">{d.name}</p>
      <div className="flex justify-between gap-4">
        <span className="text-muted-foreground">Receita</span>
        <span className="font-semibold text-foreground tabular-nums">{fmtBRL(d.value)}</span>
      </div>
      {typeof d.count === "number" && (
        <div className="flex justify-between gap-4 mt-1">
          <span className="text-muted-foreground">Atendimentos</span>
          <span className="font-semibold text-foreground tabular-nums">{d.count}</span>
        </div>
      )}
    </div>
  );
};

export const RevenueByDoctorChart = ({ data }: { data: Item[] }) => {
  const isMobile = useIsMobile();
  const sorted = useMemo(() => [...data].sort((a, b) => b.value - a.value), [data]);
  const maxChars = isMobile ? 12 : 20;
  const nameWidth = isMobile ? 90 : 140;
  const rowH = isMobile ? 36 : 40;
  const height = Math.max(160, sorted.length * rowH + 40);

  const NameTick = ({ x, y, payload }: any) => (
    <text x={x} y={y} dy={4} textAnchor="end" fontSize={isMobile ? 11 : 12} fill="hsl(var(--foreground))">
      <title>{payload.value}</title>
      {truncate(String(payload.value), maxChars)}
    </text>
  );

  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={sorted} layout="vertical" margin={{ top: 4, right: isMobile ? 64 : 80, left: 4, bottom: 4 }} barCategoryGap="28%">
          <CartesianGrid {...gridProps} horizontal={false} vertical />
          <XAxis type="number" hide domain={[0, "dataMax"]} />
          <YAxis type="category" dataKey="name" width={nameWidth} tick={<NameTick />} tickLine={false} axisLine={false} interval={0} />
          <Tooltip content={<DoctorTooltip />} cursor={{ fill: "hsl(var(--muted) / 0.5)" }} />
          <Bar dataKey="value" radius={[0, 6, 6, 0]} animationDuration={700} maxBarSize={26}>
            {sorted.map((_, i) => (
              <Cell key={i} fill={i === 0 ? "hsl(var(--primary))" : "hsl(var(--primary) / 0.45)"} />
            ))}
            <LabelList
              dataKey="value"
              position="right"
              formatter={(v: number) => (isMobile ? fmtCompactBRL(v) : fmtBRL(v))}
              style={{ fontSize: isMobile ? 11 : 12, fill: "hsl(var(--foreground))", fontWeight: 600 }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
