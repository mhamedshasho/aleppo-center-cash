import { motion } from "framer-motion";
import { Clock, CreditCard, LayoutGrid, List, TrendingUp, Users2, Wallet } from "lucide-react";
import { useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PageHeader } from "../AuraDashboard";
import { Bar, CountUp, Donut, Reveal } from "../primitives";
import { countries, funnel, revenueDaily, revenueMonthly, traffic } from "../data";

function ChartTip({ active, payload, label }: { active?: boolean; payload?: { value: number }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl bg-[#1c1650] px-3 py-2 text-xs text-white shadow-xl">
      <div className="text-white/60">{label}</div>
      <div className="font-semibold">${payload[0].value}k</div>
    </div>
  );
}

export default function Analytics() {
  const [range, setRange] = useState<"Daily" | "Monthly">("Daily");
  const data = range === "Daily" ? revenueDaily : revenueMonthly;
  const stats = [
    { l: "Revenue", icon: Wallet, to: 84.6, dec: 1, pre: "$", suf: "k", d: "+18.2%", up: true },
    { l: "Orders", icon: CreditCard, to: 12480, dec: 0, pre: "", suf: "", d: "+9.6%", up: true },
    { l: "Conversion", icon: TrendingUp, to: 4.8, dec: 1, pre: "", suf: "%", d: "+0.7%", up: true },
    { l: "Avg. session", icon: Clock, to: 0, dec: 0, pre: "", suf: "", d: "-2.3%", up: false },
  ];
  return (
    <div>
      <PageHeader
        title="Analytics"
        subtitle="Understand your revenue, traffic and conversion across every channel."
        actions={
          <div className="flex gap-1.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/80 ring-1 ring-white"><List size={15} className="text-[#1b1642]/60" /></span>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/80 ring-1 ring-white"><LayoutGrid size={15} className="text-[#1b1642]/60" /></span>
          </div>
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((s, i) => {
          const Icon = s.icon;
          return (
            <Reveal key={s.l} delay={0.05 + i * 0.06} className="aura-card rounded-[22px] p-5">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Icon size={14} className="text-[#6e5cf2]" /> {s.l}
              </div>
              <div className="mt-2 text-[26px] font-semibold tracking-tight text-[#1b1642]">
                {s.l === "Avg. session" ? (
                  <span><CountUp to={3} pad={1} />m <CountUp to={42} pad={2} />s</span>
                ) : (
                  <CountUp to={s.to} decimals={s.dec} prefix={s.pre} suffix={s.suf} />
                )}
              </div>
              <span className={`text-[11px] font-semibold ${s.up ? "text-emerald-600" : "text-rose-500"}`}>{s.d}</span>
            </Reveal>
          );
        })}
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Reveal delay={0.3} className="aura-card rounded-[24px] p-5">
          <div className="mb-1 flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-xs text-muted-foreground">Revenue</div>
              <div className="text-[32px] font-semibold tracking-tight text-[#1b1642]"><CountUp to={84.6} decimals={1} prefix="$" suffix="k" /></div>
              <div className="text-xs text-muted-foreground">Revenue from purchases · {range}</div>
            </div>
            <div className="flex gap-1 rounded-full bg-[rgba(28,22,80,0.06)] p-1 text-xs">
              {(["Daily", "Monthly"] as const).map((r) => (
                <button key={r} onClick={() => setRange(r)} className={`relative rounded-full px-3 py-1 font-medium ${range === r ? "text-white" : "text-[#1b1642]/60"}`}>
                  {range === r && <motion.span layoutId="an-range" className="absolute inset-0 rounded-full bg-[#2b2478]" />}
                  <span className="relative">{r}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ left: -18, right: 8, top: 20, bottom: 0 }}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6e5cf2" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#6e5cf2" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 6" vertical={false} stroke="rgba(28,22,80,0.08)" />
                <XAxis dataKey="m" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#6d6a8c" }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#6d6a8c" }} tickFormatter={(v) => `$${v}k`} />
                <Tooltip content={<ChartTip />} cursor={{ stroke: "#6e5cf2", strokeDasharray: "4 4" }} />
                <Area type="monotone" dataKey="v" stroke="#5b48e8" strokeWidth={3} fill="url(#revGrad)" isAnimationActive animationDuration={1500} dot={false} activeDot={{ r: 6, fill: "#5b48e8", stroke: "#fff", strokeWidth: 3 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Reveal>
        <Reveal delay={0.36} className="aura-card rounded-[24px] p-5">
          <div className="text-[15px] font-semibold text-[#1b1642]">Traffic sources</div>
          <div className="mt-4 flex flex-col items-center">
            <Donut data={traffic} size={190} thickness={20}>
              <div className="text-2xl font-semibold text-[#1b1642]"><CountUp to={84.6} decimals={1} />k</div>
              <div className="text-[10px] text-muted-foreground">total visits</div>
            </Donut>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-2">
            {traffic.map((t, i) => (
              <motion.div key={t.name} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.5 + i * 0.08 }} className="flex items-center gap-2 rounded-xl bg-white/70 px-3 py-2 text-xs">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: t.color }} />
                <span className="flex-1 text-[#1b1642]/70">{t.name}</span>
                <span className="font-semibold text-[#1b1642]">{t.value}%</span>
              </motion.div>
            ))}
          </div>
        </Reveal>
        <Reveal delay={0.42} className="aura-card rounded-[24px] p-5">
          <div className="mb-4 flex items-center gap-2 text-[15px] font-semibold text-[#1b1642]"><Users2 size={16} className="text-[#6e5cf2]" /> Conversion funnel</div>
          <div className="space-y-3">
            {funnel.map((f, i) => (
              <div key={f.step}>
                <div className="mb-1.5 flex justify-between text-xs">
                  <span className="text-[#1b1642]/70">{f.step}</span>
                  <span className="font-semibold text-[#1b1642]">{f.label}</span>
                </div>
                <Bar pct={f.value} delay={0.5 + i * 0.12} height={14} color={`linear-gradient(90deg,#a78bfa,#5b48e8)`} />
              </div>
            ))}
          </div>
        </Reveal>
        <Reveal delay={0.48} className="aura-card rounded-[24px] p-5">
          <div className="mb-4 text-[15px] font-semibold text-[#1b1642]">Top countries</div>
          <div className="space-y-3">
            {countries.map((c, i) => (
              <div key={c.name} className="flex items-center gap-3">
                <span className="text-lg">{c.flag}</span>
                <div className="flex-1">
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="text-[#1b1642]/70">{c.name}</span>
                    <span className="font-semibold text-[#1b1642]">{c.value}%</span>
                  </div>
                  <Bar pct={c.value * 2.4} delay={0.55 + i * 0.08} height={6} color="linear-gradient(90deg,#c9f26b,#84cc16)" />
                </div>
              </div>
            ))}
          </div>
        </Reveal>
      </div>
    </div>
  );
}
