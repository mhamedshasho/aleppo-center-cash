import { AnimatePresence, motion } from "framer-motion";
import { Eye, Heart, Plus, Search, Sparkles, Star, TrendingDown } from "lucide-react";
import { useMemo, useState } from "react";
import { PageHeader } from "../AuraDashboard";
import { Bar, Reveal, Stone, Toggle } from "../primitives";
import { products as seed, type Product } from "../data";

const tabs = ["All", "Lamps", "Wellness", "Wearables", "Mugs", "Audio", "Beauty"] as const;

function ProductCard({ p, i, on, onToggle }: { p: Product; i: number; on: boolean; onToggle: () => void }) {
  const low = p.stock < 20;
  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 24, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.94 }}
      transition={{ delay: 0.05 + i * 0.05, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -6 }}
      className="aura-card group rounded-[22px] p-3"
    >
      <div className="relative flex h-40 items-center justify-center overflow-hidden rounded-[16px] bg-gradient-to-br from-[#f1efff] via-[#faf9ff] to-[#f6f4ff]">
        {p.badge && (
          <span
            className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[10px] font-semibold ${
              p.badge === "Low stock" ? "bg-rose-500 text-white" : p.badge === "New" ? "bg-[#6e5cf2] text-white" : "bg-[#d9f799] text-[#1c1650]"
            }`}
          >
            {p.badge}
          </span>
        )}
        <motion.div whileHover={{ rotate: 8, scale: 1.08 }} transition={{ type: "spring", stiffness: 200, damping: 14 }}>
          <Stone color={p.color} size={118} />
        </motion.div>
        <span className="absolute bottom-3 right-3 rounded-lg bg-[#1c1650] px-2 py-1 text-[10px] font-semibold text-white">{p.stock}%</span>
        <div className="absolute inset-0 flex items-center justify-center gap-2 bg-white/40 opacity-0 backdrop-blur-[2px] transition-opacity group-hover:opacity-100">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#2b2478] text-white"><Eye size={15} /></span>
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#1b1642]"><Heart size={15} /></span>
        </div>
      </div>
      <div className="px-1 pt-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="truncate text-[15px] font-semibold text-[#1b1642]">{p.name}</h3>
          <Toggle on={on} onChange={onToggle} />
        </div>
        <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
          <span>{p.sku}</span>
          <span className="inline-flex items-center gap-0.5"><Star size={10} className="fill-amber-400 text-amber-400" />{p.rating}</span>
        </div>
        <div className="mt-3 flex items-center justify-between text-xs">
          <span className="text-muted-foreground">Stock level</span>
          <span className={`font-semibold ${low ? "text-rose-500" : "text-[#1b1642]"}`}>{low ? `Only ${p.stock}%` : `${p.stock} / 100`}</span>
        </div>
        <div className="mt-1.5">
          <Bar pct={p.stock} delay={0.35 + i * 0.05} height={7} color={low ? "linear-gradient(90deg,#fb7185,#e11d48)" : undefined} />
        </div>
        <div className="mt-3 flex items-center justify-between border-t border-[#1b1642]/5 pt-3 text-xs">
          <span className="font-semibold text-[#1b1642]">${p.price.toFixed(2)}</span>
          <span className="inline-flex items-center gap-1 text-muted-foreground"><TrendingDown size={12} className="rotate-180" />{p.sales.toLocaleString()} sold</span>
        </div>
      </div>
    </motion.article>
  );
}

export default function Products() {
  const [tab, setTab] = useState<(typeof tabs)[number]>("All");
  const [q, setQ] = useState("");
  const [onMap, setOnMap] = useState<Record<string, boolean>>(() => Object.fromEntries(seed.map((p) => [p.sku, true])));
  const list = useMemo(
    () => seed.filter((p) => (tab === "All" || p.category === tab) && p.name.toLowerCase().includes(q.toLowerCase())),
    [tab, q]
  );
  const lowCount = seed.filter((p) => p.stock < 20).length;

  return (
    <div>
      <PageHeader
        title="Products"
        subtitle="Manage inventory, availability and pricing for every product in your store."
        actions={
          <motion.button whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }} className="aura-lime inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-semibold">
            <Plus size={15} /> Add product
          </motion.button>
        }
      />
      <Reveal delay={0.05} className="aura-navy mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[20px] px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#d9f799] text-[#1c1650]"><Sparkles size={16} /></span>
          <div>
            <div className="text-sm font-medium text-white">{lowCount} products are running low</div>
            <div className="text-xs text-white/55">Restock soon to avoid missing out on sales this weekend.</div>
          </div>
        </div>
        <motion.button whileHover={{ scale: 1.04 }} className="aura-lime rounded-full px-4 py-2 text-xs font-semibold">Restock now</motion.button>
      </Reveal>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex flex-wrap gap-1 rounded-full bg-white/70 p-1 ring-1 ring-white">
          {tabs.map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`relative rounded-full px-3.5 py-1.5 text-xs font-medium ${tab === t ? "text-white" : "text-[#1b1642]/60"}`}>
              {tab === t && <motion.span layoutId="prod-tab" className="absolute inset-0 rounded-full bg-[#2b2478]" />}
              <span className="relative">{t}</span>
            </button>
          ))}
        </div>
        <label className="flex w-64 items-center gap-2 rounded-full bg-white/80 px-4 py-2 ring-1 ring-white">
          <Search size={14} className="text-[#1b1642]/40" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products" className="w-full bg-transparent text-sm outline-none placeholder:text-[#1b1642]/35" />
        </label>
      </div>
      <motion.div layout className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <AnimatePresence mode="popLayout">
          {list.map((p, i) => (
            <ProductCard key={p.sku} p={p} i={i} on={onMap[p.sku]} onToggle={() => setOnMap((m) => ({ ...m, [p.sku]: !m[p.sku] }))} />
          ))}
        </AnimatePresence>
      </motion.div>
      {list.length === 0 && <p className="py-16 text-center text-sm text-muted-foreground">No products match your filters.</p>}
    </div>
  );
}
