import { motion } from "framer-motion";
import { Check, Gift, ListChecks, ShieldCheck, Sparkles } from "lucide-react";
import { useState } from "react";
import { PageHeader } from "../AuraDashboard";
import { CountUp, Reveal, Toggle } from "../primitives";

const variants = {
  general: { title: "Rules & pricing", sub: "Configure your store rules, automation and plan.", icon: ListChecks },
  gifts: { title: "Gifts", sub: "Reward loyal customers with gifts and perks.", icon: Gift },
  tasks: { title: "Tasks", sub: "Automated rules that run in the background.", icon: ListChecks },
  security: { title: "Security", sub: "Protect your store and customer data.", icon: ShieldCheck },
} as const;

export default function Settings({ variant = "general" }: { variant?: keyof typeof variants }) {
  const v = variants[variant];
  const [plan, setPlan] = useState("Pro");
  const [saved, setSaved] = useState(false);
  const [rules, setRules] = useState({
    "Auto-approve orders under $50": true,
    "Low-stock alerts when stock < 20%": true,
    "Weekly revenue digest email": true,
    "Auto-price sync with suppliers": false,
    "Enable gift with every 5th order": variant === "gifts",
  });
  const Icon = v.icon;

  const plans = [
    { name: "Starter", price: 0, perks: ["Up to 50 products", "Basic analytics", "Email support"] },
    { name: "Pro", price: 39, perks: ["Unlimited products", "Advanced analytics", "Priority support", "Aura AI assistant"] },
    { name: "Team", price: 89, perks: ["Everything in Pro", "Up to 20 members", "Audit log", "SSO"] },
  ];

  return (
    <div>
      <PageHeader
        title={v.title}
        subtitle={v.sub}
        actions={
          <motion.button
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => { setSaved(true); setTimeout(() => setSaved(false), 2200); }}
            className="aura-lime rounded-full px-5 py-2.5 text-sm font-semibold"
          >
            {saved ? "Saved ✓" : "Save changes"}
          </motion.button>
        }
      />
      {variant === "general" && (
        <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
          {plans.map((p, i) => (
            <Reveal key={p.name} delay={0.05 + i * 0.06}>
              <button
                onClick={() => setPlan(p.name)}
                className={`relative w-full rounded-[22px] p-5 text-left transition-all ${
                  plan === p.name ? "aura-navy text-white" : "aura-card text-[#1b1642]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[15px] font-semibold">{p.name}</span>
                  {plan === p.name && (
                    <motion.span layoutId="plan-badge" className="rounded-full bg-[#d9f799] px-2.5 py-1 text-[10px] font-bold text-[#1c1650]">Current</motion.span>
                  )}
                </div>
                <div className="mt-3 text-[34px] font-semibold tracking-tight">
                  <CountUp to={p.price} prefix="$" />
                  <span className={`text-sm font-normal ${plan === p.name ? "text-white/60" : "text-muted-foreground"}`}>/mo</span>
                </div>
                <ul className="mt-3 space-y-1.5 text-xs">
                  {p.perks.map((k) => (
                    <li key={k} className={`flex items-center gap-2 ${plan === p.name ? "text-white/75" : "text-[#1b1642]/65"}`}>
                      <Check size={13} className={plan === p.name ? "text-[#d9f799]" : "text-emerald-600"} /> {k}
                    </li>
                  ))}
                </ul>
              </button>
            </Reveal>
          ))}
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Reveal delay={0.24} className="aura-card rounded-[24px] p-5">
          <div className="mb-3 flex items-center gap-2 text-[15px] font-semibold text-[#1b1642]">
            <Icon size={16} className="text-[#6e5cf2]" /> {variant === "security" ? "Access rules" : "Store rules"}
          </div>
          <div className="divide-y divide-[#1b1642]/5">
            {Object.entries(rules).map(([label, on]) => (
              <div key={label} className="flex items-center justify-between gap-4 py-3.5">
                <div>
                  <div className="text-sm text-[#1b1642]">{label}</div>
                  <div className="text-xs text-muted-foreground">Applies to every new order automatically.</div>
                </div>
                <Toggle on={on} onChange={(val) => setRules((r) => ({ ...r, [label]: val }))} />
              </div>
            ))}
          </div>
        </Reveal>
        <Reveal delay={0.3} className="aura-navy relative overflow-hidden rounded-[24px] p-6 text-white">
          <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[#6e5cf2]/50 blur-3xl" />
          <Sparkles size={20} className="text-[#d9f799]" />
          <h3 className="mt-3 text-lg font-semibold">Rule engine v2</h3>
          <p className="mt-1 text-sm text-white/60">Build custom automations with conditions, actions and scheduled triggers — no code required.</p>
          <motion.div className="mt-5 space-y-2" initial="h" animate="v" variants={{ h: {}, v: { transition: { staggerChildren: 0.12 } } }}>
            {["When stock < 20% → notify team", "When order > $300 → require review", "Every Monday → send digest"].map((r) => (
              <motion.div key={r} variants={{ h: { opacity: 0, x: -10 }, v: { opacity: 1, x: 0 } }} className="rounded-2xl bg-white/10 px-4 py-3 text-xs text-white/85">
                {r}
              </motion.div>
            ))}
          </motion.div>
          <button className="aura-lime mt-5 rounded-full px-4 py-2 text-xs font-semibold">Create rule</button>
        </Reveal>
      </div>
    </div>
  );
}
