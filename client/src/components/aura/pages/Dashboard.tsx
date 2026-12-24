import { AnimatePresence, motion } from "framer-motion";
import { ArrowDownLeft, ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, MoreHorizontal, Rocket, Send, SlidersHorizontal, Star } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { activity, team, topProducts } from "../data";
import { Bar, CountUp, Reveal, SegBar, Stone } from "../primitives";

const avatar = (n: number) => `https://i.pravatar.cc/96?img=${n}`;

const WEEK = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function CalendarCard({ delay }: { delay: number }) {
  const [cursor, setCursor] = useState({ y: 2026, m: 10 });
  const [selected, setSelected] = useState({ y: 2026, m: 10, d: 19 });
  const cells = useMemo(() => {
    const first = new Date(cursor.y, cursor.m, 1).getDay();
    const days = new Date(cursor.y, cursor.m + 1, 0).getDate();
    const out: (number | null)[] = Array(first).fill(null);
    for (let d = 1; d <= days; d++) out.push(d);
    return out;
  }, [cursor]);
  const shift = (dir: number) =>
    setCursor(({ y, m }) => {
      const nm = m + dir;
      return nm < 0 ? { y: y - 1, m: 11 } : nm > 11 ? { y: y + 1, m: 0 } : { y, m: nm };
    });
  return (
    <Reveal delay={delay} className="aura-card rounded-[24px] p-5">
      <div className="mb-4 flex items-center justify-between">
        <AnimatePresence mode="wait">
          <motion.h3
            key={`${cursor.y}-${cursor.m}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="text-lg font-semibold text-[#1b1642]"
          >
            {MONTHS[cursor.m]}, {cursor.y}
          </motion.h3>
        </AnimatePresence>
        <div className="flex gap-1.5">
          <button onClick={() => shift(-1)} aria-label="Previous month" className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#1b1642]/60 shadow-sm">
            <ChevronLeft size={15} />
          </button>
          <button onClick={() => shift(1)} aria-label="Next month" className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#1b1642]/60 shadow-sm">
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center">
        {WEEK.map((w) => (
          <span key={w} className="pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            {w}
          </span>
        ))}
        <AnimatePresence mode="popLayout">
          {cells.map((d, i) => {
            if (d === null) return <span key={`e${i}-${cursor.m}`} />;
            const isSel = selected.y === cursor.y && selected.m === cursor.m && selected.d === d;
            return (
              <motion.button
                key={`${cursor.y}-${cursor.m}-${d}`}
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.008, duration: 0.25 }}
                onClick={() => setSelected({ ...cursor, d })}
                className={`relative mx-auto flex h-9 w-9 items-center justify-center rounded-full text-[13px] font-medium transition-colors ${
                  isSel ? "text-white" : "text-[#1b1642]/70 hover:bg-white"
                }`}
              >
                {isSel && (
                  <motion.span layoutId="cal-sel" className="absolute inset-0 rounded-full bg-[#2b2478] shadow-[0_8px_16px_-6px_rgba(43,36,120,0.8)]" />
                )}
                <span className="relative">{d}</span>
              </motion.button>
            );
          })}
        </AnimatePresence>
      </div>
      <div className="mt-4 flex items-center gap-2 rounded-2xl bg-white/70 px-3 py-2.5 text-xs text-[#1b1642]/70">
        <CalendarDays size={15} className="text-[#6e5cf2]" />
        {selected.d} {MONTHS[selected.m].slice(0, 3)}, {selected.y} · 3 meetings scheduled
      </div>
    </Reveal>
  );
}

function TeamCard({ delay }: { delay: number }) {
  return (
    <Reveal delay={delay} className="aura-card rounded-[24px] p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-[15px] font-semibold text-[#1b1642]">Team <span className="text-muted-foreground">({team.length})</span></h3>
        <button aria-label="Team options" className="text-[#1b1642]/40 hover:text-[#1b1642]">
          <SlidersHorizontal size={16} />
        </button>
      </div>
      <div className="grid grid-cols-3 gap-x-3 gap-y-4">
        {team.slice(0, 6).map((m, i) => (
          <motion.div
            key={m.name}
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: delay + 0.15 + i * 0.06, type: "spring", stiffness: 260, damping: 18 }}
            whileHover={{ y: -3 }}
            className="flex flex-col items-center gap-1.5"
          >
            <img
              src={avatar(m.img)}
              alt={m.name}
              className="h-14 w-14 rounded-full object-cover ring-[3px] ring-white shadow-[0_10px_20px_-10px_rgba(28,22,80,0.5)]"
            />
            <span className="text-xs font-medium text-[#1b1642]">{m.name}</span>
            <span className="text-[10px] text-muted-foreground">{m.role}</span>
          </motion.div>
        ))}
      </div>
    </Reveal>
  );
}

function RevenueCard({ delay }: { delay: number }) {
  return (
    <Reveal delay={delay} className="aura-card relative overflow-hidden rounded-[24px] p-5">
      <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-[#a78bfa]/20 blur-2xl" />
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-[15px] font-semibold text-[#1b1642]">Revenue <span className="text-xs font-normal text-muted-foreground">· This week</span></h3>
        <button aria-label="More" className="text-[#1b1642]/40 hover:text-[#1b1642]">
          <MoreHorizontal size={16} />
        </button>
      </div>
      <div className="text-[34px] font-semibold tracking-tight text-[#1b1642]">
        <CountUp to={12.3} decimals={1} prefix="$" suffix="k" />
      </div>
      <div className="mb-4 mt-1 flex items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/12 px-2 py-0.5 font-semibold text-emerald-600">
          <ArrowUpRight size={12} /> 12.5%
        </span>
        <span className="text-muted-foreground">vs last week</span>
      </div>
      <SegBar total={30} filled={22} delay={delay + 0.3} />
      <div className="mt-4 grid grid-cols-3 gap-2">
        {[
          { l: "Orders", v: 142, s: "+8.2%" },
          { l: "Refunds", v: 6, s: "-1.1%" },
          { l: "Avg. order", v: 86.6, s: "+4.4%" },
        ].map((s, i) => (
          <motion.div
            key={s.l}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: delay + 0.4 + i * 0.08 }}
            className="rounded-2xl bg-white/70 px-3 py-2"
          >
            <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{s.l}</div>
            <div className="text-sm font-semibold text-[#1b1642]">
              <CountUp to={s.v} decimals={s.v % 1 ? 1 : 0} prefix={s.v % 1 ? "$" : ""} />
            </div>
            <div className={`text-[10px] font-medium ${s.s.startsWith("-") ? "text-rose-500" : "text-emerald-600"}`}>{s.s}</div>
          </motion.div>
        ))}
      </div>
    </Reveal>
  );
}

function GrowthMiniCard({ delay }: { delay: number }) {
  return (
    <Reveal delay={delay} className="aura-card relative overflow-hidden rounded-[24px] p-5">
      <h3 className="text-[15px] font-semibold text-[#1b1642]">Growth <span className="text-xs font-normal text-muted-foreground">· Track</span></h3>
      <div className="relative mx-auto mt-4 flex h-36 w-20 items-end justify-center overflow-hidden rounded-3xl bg-gradient-to-b from-[#f6ffdf] via-[#eef7ff] to-[#e6e0ff]">
        <motion.div
          className="w-9 rounded-t-2xl rounded-b-md"
          style={{ background: "linear-gradient(180deg,#a78bfa,#5b48e8)" }}
          initial={{ height: 0 }}
          animate={{ height: "72%" }}
          transition={{ delay: delay + 0.3, duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
        />
        <motion.div
          className="absolute inset-x-0 bottom-0 bg-white/40"
          initial={{ height: 0 }}
          animate={{ height: "28%" }}
          transition={{ delay: delay + 0.5, duration: 1 }}
        />
      </div>
      <div className="mt-3 text-center text-xs text-muted-foreground">
        <span className="font-semibold text-[#1b1642]">
          +<CountUp to={32} suffix="%" />
        </span>{" "}
        monthly growth
      </div>
    </Reveal>
  );
}

function FulfillmentCard({ delay }: { delay: number }) {
  const [tab, setTab] = useState<"On-time" | "Delayed">("On-time");
  return (
    <Reveal delay={delay} className="aura-card rounded-[24px] p-5">
      <div className="flex items-start justify-between">
        <h3 className="text-[15px] font-semibold text-[#1b1642]">Fulfillment</h3>
        <div className="relative flex rounded-full bg-[rgba(28,22,80,0.06)] p-1 text-xs">
          {(["On-time", "Delayed"] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`relative px-3 py-1 font-medium ${tab === t ? "text-white" : "text-[#1b1642]/60"}`}>
              {tab === t && <motion.span layoutId="ful-tab" className="absolute inset-0 rounded-full bg-[#2b2478]" />}
              <span className="relative">{t}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="mt-2 flex items-end gap-3">
        <div className="text-[40px] font-semibold leading-none tracking-tight text-[#1b1642]">
          {tab === "On-time" ? <CountUp to={821} pad={3} /> : <CountUp to={47} pad={3} />}
        </div>
        <div className="pb-1 text-xs text-muted-foreground">total orders</div>
      </div>
      <div className="mt-4">
        <SegBar total={32} filled={tab === "On-time" ? 26 : 9} delay={delay + 0.25} />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {[
          { l: "Pending", v: tab === "On-time" ? 64 : 21 },
          { l: "Shipped", v: tab === "On-time" ? 757 : 26 },
        ].map((s) => (
          <div key={s.l} className="rounded-2xl bg-white/70 p-3">
            <div className="text-xs text-muted-foreground">{s.l}</div>
            <div className="text-lg font-semibold text-[#1b1642]">
              <CountUp to={s.v} />
            </div>
            <Bar pct={s.l === "Pending" ? 22 : 78} delay={delay + 0.5} height={6} color={s.l === "Pending" ? "linear-gradient(90deg,#fbbf24,#f59e0b)" : undefined} />
          </div>
        ))}
      </div>
    </Reveal>
  );
}

const chatMessages = [
  "You have 3 orders waiting to be fulfilled.",
  "Inventory for Pulse Capsule is running low.",
  "Ask Aura AI anything about your store...",
];

function AssistantCard({ delay }: { delay: number }) {
  const [idx, setIdx] = useState(0);
  const [typed, setTyped] = useState("");
  useEffect(() => {
    const full = chatMessages[idx];
    setTyped("");
    let i = 0;
    const iv = setInterval(() => {
      i++;
      setTyped(full.slice(0, i));
      if (i >= full.length) {
        clearInterval(iv);
        setTimeout(() => setIdx((v) => (v + 1) % chatMessages.length), 1800);
      }
    }, 28);
    return () => clearInterval(iv);
  }, [idx]);
  return (
    <Reveal delay={delay} className="aura-navy relative flex flex-col rounded-[24px] p-5 text-white">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-[13px] font-medium">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#d9f799] text-xs font-bold text-[#1c1650]">A</span>
          Aura · Store assistant
        </div>
        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-white/70">online</span>
      </div>
      <div className="mt-4 flex flex-1 items-center">
        <motion.div
          layout
          className="flex w-full items-center gap-3 rounded-full bg-white px-5 py-3.5 text-sm text-[#1b1642] shadow-[0_18px_40px_-18px_rgba(0,0,0,0.6)]"
        >
          <motion.span
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#6e5cf2] text-[10px] text-white"
            animate={{ scale: [1, 1.12, 1] }}
            transition={{ repeat: Infinity, duration: 1.6 }}
          >
            ✦
          </motion.span>
          <span className="min-w-0 flex-1 truncate">
            {typed}
            <span className="aura-caret">|</span>
          </span>
          <Send size={15} className="shrink-0 text-[#1b1642]/40" />
        </motion.div>
      </div>
      <div className="mt-4 flex items-center justify-between text-xs text-white/60">
        <span>Summarise today's sales</span>
        <motion.span
          className="flex h-8 w-8 items-center justify-center rounded-full bg-[#d9f799] text-[#1c1650]"
          whileHover={{ rotate: 25, scale: 1.08 }}
        >
          <ArrowUpRight size={15} />
        </motion.span>
      </div>
    </Reveal>
  );
}

function ScaleCard({ delay }: { delay: number }) {
  return (
    <Reveal delay={delay} className="aura-card rounded-[24px] p-5">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#2b2478] text-white">
          <SlidersHorizontal size={17} />
        </span>
        <h3 className="text-[15px] font-semibold text-[#1b1642]">Scale</h3>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-dashed border-[#1b1642]/15 p-4">
          <div className="text-xs text-muted-foreground">SKUs live</div>
          <div className="text-2xl font-semibold text-[#1b1642]">
            <CountUp to={348} />
          </div>
        </div>
        <div className="rounded-2xl border border-dashed border-[#1b1642]/15 p-4">
          <div className="text-xs text-muted-foreground">New this week</div>
          <div className="text-2xl font-semibold text-[#1b1642]">
            +<CountUp to={26} />
          </div>
        </div>
      </div>
    </Reveal>
  );
}

function GrowCard({ delay }: { delay: number }) {
  return (
    <Reveal delay={delay} className="aura-card relative overflow-hidden rounded-[24px] p-5">
      <div className="absolute -bottom-12 -right-10 h-44 w-44 rounded-full bg-lime-300/30 blur-2xl" />
      <h3 className="text-xl font-semibold text-[#1b1642]">Grow without limits</h3>
      <p className="mt-1 text-sm text-muted-foreground">Instant inventory sync, custom reports and automated fulfillment across every channel.</p>
      <motion.button
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.96 }}
        className="aura-lime mt-4 inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold"
      >
        <Rocket size={15} /> Grow Now
      </motion.button>
      <motion.div
        className="absolute right-5 top-5"
        animate={{ y: [0, -8, 0], rotate: [0, 6, 0] }}
        transition={{ repeat: Infinity, duration: 3.2, ease: "easeInOut" }}
      >
        <Stone color="violet" size={96} />
      </motion.div>
    </Reveal>
  );
}

function TopProductsCard({ delay }: { delay: number }) {
  return (
    <Reveal delay={delay} className="aura-card rounded-[24px] p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-[15px] font-semibold text-[#1b1642]">Top products</h3>
        <SlidersHorizontal size={16} className="text-[#1b1642]/40" />
      </div>
      <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-1">
        {topProducts.map((p, i) => (
          <motion.div
            key={p.sku}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: delay + 0.2 + i * 0.08 }}
            whileHover={{ y: -4 }}
            className="min-w-[150px] flex-1 rounded-2xl bg-white/80 p-3 ring-1 ring-white"
          >
            <div className="relative flex h-24 items-center justify-center rounded-xl bg-gradient-to-br from-[#f3f1ff] to-[#fbfaff]">
              <Stone color={p.color} size={80} />
              <span className="absolute bottom-2 right-2 rounded-md bg-[#1c1650] px-1.5 py-0.5 text-[10px] font-semibold text-white">${p.price}</span>
            </div>
            <div className="mt-2 truncate text-xs font-semibold text-[#1b1642]">{p.name}</div>
            <div className="mt-1 flex items-center gap-1 text-[10px] text-muted-foreground">
              <Star size={10} className="fill-amber-400 text-amber-400" /> 4.8 · {p.sku}
            </div>
          </motion.div>
        ))}
      </div>
    </Reveal>
  );
}

function ActivityCard({ delay }: { delay: number }) {
  const tabs = ["All", "Purchase", "Payment", "Update"];
  const [tab, setTab] = useState("All");
  const list = activity.filter((a) => tab === "All" || a.tag === tab);
  return (
    <Reveal delay={delay} className="aura-card rounded-[24px] p-5">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-[15px] font-semibold text-[#1b1642]">Activity</h3>
        <div className="flex gap-1 rounded-full bg-[rgba(28,22,80,0.06)] p-1">
          {tabs.map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`relative rounded-full px-2.5 py-1 text-[11px] font-medium ${tab === t ? "text-white" : "text-[#1b1642]/60"}`}>
              {tab === t && <motion.span layoutId="act-tab" className="absolute inset-0 rounded-full bg-[#2b2478]" />}
              <span className="relative">{t}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <AnimatePresence mode="popLayout">
          {list.map((a) => (
            <motion.div
              layout
              key={a.name}
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 12 }}
              className="flex items-center gap-3 rounded-2xl bg-white/70 px-3 py-2.5"
            >
              <img src={avatar(a.img)} alt={a.name} className="h-9 w-9 rounded-xl object-cover" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs text-[#1b1642]">
                  <span className="font-semibold">{a.name}</span> {a.text}
                </div>
                <div className="text-[10px] text-muted-foreground">{a.time}</div>
              </div>
              <span className="rounded-full bg-[#2b2478] px-2.5 py-1 text-[10px] font-medium text-white">{a.tag}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </Reveal>
  );
}

function StoreBanner({ delay }: { delay: number }) {
  const [showMore, setShowMore] = useState(false);
  return (
    <Reveal delay={delay} className="aura-navy relative overflow-hidden rounded-[24px] p-6">
      <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-[#6e5cf2]/40 blur-3xl" />
      <div className="absolute right-40 -bottom-24 h-56 w-56 rounded-full bg-[#bef264]/15 blur-3xl" />
      <div className="relative flex flex-wrap items-center justify-between gap-5">
        <div className="max-w-[520px] lg:pr-28">
          <h2 className="text-[26px] font-semibold leading-tight tracking-tight text-white">
            Your store is having a <span className="text-[#c9f26b]">great</span> week
          </h2>
          <motion.p
            initial={false}
            animate={{ height: showMore ? "auto" : 0, opacity: showMore ? 1 : 0, marginTop: showMore ? 6 : 0 }}
            className="overflow-hidden text-sm text-white/65"
          >
            Revenue is up 12.5% compared to last week. Conversion from paid campaigns grew to 4.8% — consider doubling the budget on top-performing ads.
          </motion.p>
        </div>
        <div className="flex items-center gap-5">
          <div className="flex -space-x-3">
            {[12, 23, 33].map((n, i) => (
              <motion.img
                key={n}
                src={avatar(n)}
                alt=""
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: delay + 0.3 + i * 0.1 }}
                className="h-11 w-11 rounded-full border-2 border-[#2b2478] object-cover"
              />
            ))}
          </div>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => setShowMore((v) => !v)}
            className="aura-lime rounded-full px-5 py-2.5 text-sm font-semibold"
          >
            {showMore ? "Show less" : "+ Read more"}
          </motion.button>
        </div>
      </div>
      <div className="relative mt-4 flex gap-5 text-xs text-white/55">
        <span className="inline-flex items-center gap-1"><ArrowUpRight size={12} className="text-[#c9f26b]" /> $12.3k revenue</span>
        <span className="inline-flex items-center gap-1"><ArrowDownLeft size={12} className="text-rose-300" /> 6 refunds</span>
      </div>
    </Reveal>
  );
}

export default function Dashboard() {
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="flex min-w-0 flex-col gap-4">
        <StoreBanner delay={0} />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1.15fr)_minmax(0,0.8fr)]">
          <TeamCard delay={0.08} />
          <RevenueCard delay={0.14} />
          <GrowthMiniCard delay={0.2} />
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <FulfillmentCard delay={0.26} />
          <AssistantCard delay={0.32} />
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <ScaleCard delay={0.38} />
          <GrowCard delay={0.44} />
        </div>
      </div>
      <div className="flex flex-col gap-4">
        <CalendarCard delay={0.1} />
        <TopProductsCard delay={0.18} />
        <ActivityCard delay={0.26} />
      </div>
    </div>
  );
}
