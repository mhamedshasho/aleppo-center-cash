import { motion } from "framer-motion";
import { Download, Filter, MoreHorizontal, Search, UserPlus } from "lucide-react";
import { useMemo, useState } from "react";
import { PageHeader } from "../AuraDashboard";
import { CountUp, Reveal } from "../primitives";
import { users } from "../data";

const avatar = (n: number) => `https://i.pravatar.cc/96?img=${n}`;

const statusStyle: Record<string, string> = {
  Active: "bg-emerald-500/12 text-emerald-600",
  Invited: "bg-amber-400/15 text-amber-600",
  Blocked: "bg-rose-500/12 text-rose-500",
};

export default function UsersPage() {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("All");
  const stats = [
    { l: "Total users", v: 2841, d: "+12.4%", up: true },
    { l: "New this week", v: 142, d: "+8.2%", up: true },
    { l: "Active now", v: 318, d: "+3.1%", up: true },
    { l: "Blocked", v: 7, d: "-0.4%", up: false },
  ];
  const list = useMemo(
    () => users.filter((u) => (filter === "All" || u.status === filter) && (u.name + u.email).toLowerCase().includes(q.toLowerCase())),
    [q, filter]
  );

  return (
    <div>
      <PageHeader
        title="Users"
        subtitle="Everyone with access to your store, their roles and activity."
        actions={
          <>
            <button className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-4 py-2.5 text-sm font-medium text-[#1b1642] ring-1 ring-white"><Download size={14} /> Export</button>
            <motion.button whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }} className="aura-lime inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-semibold"><UserPlus size={14} /> Add member</motion.button>
          </>
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((s, i) => (
          <Reveal key={s.l} delay={0.05 + i * 0.06} className="aura-card rounded-[22px] p-5">
            <div className="text-xs text-muted-foreground">{s.l}</div>
            <div className="mt-1 text-[28px] font-semibold tracking-tight text-[#1b1642]"><CountUp to={s.v} /></div>
            <span className={`text-[11px] font-semibold ${s.up ? "text-emerald-600" : "text-rose-500"}`}>{s.d}</span>
          </Reveal>
        ))}
      </div>
      <Reveal delay={0.3} className="aura-navy mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[20px] px-5 py-4">
        <div>
          <div className="text-sm font-medium text-white">Protect your team with 2FA</div>
          <div className="text-xs text-white/55">Enable two-factor authentication for all admin accounts.</div>
        </div>
        <button className="aura-lime rounded-full px-4 py-2 text-xs font-semibold">Enable 2FA</button>
      </Reveal>
      <Reveal delay={0.36} className="aura-card overflow-hidden rounded-[24px]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1b1642]/5 p-4">
          <div className="flex gap-1 rounded-full bg-[rgba(28,22,80,0.06)] p-1">
            {["All", "Active", "Invited", "Blocked"].map((t) => (
              <button key={t} onClick={() => setFilter(t)} className={`relative rounded-full px-3 py-1.5 text-xs font-medium ${filter === t ? "text-white" : "text-[#1b1642]/60"}`}>
                {filter === t && <motion.span layoutId="user-tab" className="absolute inset-0 rounded-full bg-[#2b2478]" />}
                <span className="relative">{t}</span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <label className="flex w-60 items-center gap-2 rounded-full bg-white/90 px-4 py-2 ring-1 ring-white">
              <Search size={14} className="text-[#1b1642]/40" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search users" className="w-full bg-transparent text-sm outline-none placeholder:text-[#1b1642]/35" />
            </label>
            <button className="flex h-9 w-9 items-center justify-center rounded-full bg-white/90 ring-1 ring-white"><Filter size={14} className="text-[#1b1642]/60" /></button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider text-muted-foreground">
                <th className="px-5 py-3 font-medium">User</th>
                <th className="px-5 py-3 font-medium">Role</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Plan</th>
                <th className="px-5 py-3 font-medium">Total spend</th>
                <th className="px-5 py-3 font-medium">Joined</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody>
              {list.map((u, i) => (
                <motion.tr
                  key={u.email}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 + i * 0.04 }}
                  className="border-t border-[#1b1642]/5 transition-colors hover:bg-white/70"
                >
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <img src={avatar(u.img)} alt="" className="h-9 w-9 rounded-full object-cover ring-2 ring-white" />
                      <div>
                        <div className="font-medium text-[#1b1642]">{u.name}</div>
                        <div className="text-xs text-muted-foreground">{u.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3 text-[#1b1642]/70">{u.role}</td>
                  <td className="px-5 py-3"><span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${statusStyle[u.status]}`}>{u.status}</span></td>
                  <td className="px-5 py-3">
                    <span className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${u.plan === "Pro" ? "bg-[#2b2478] text-white" : u.plan === "Team" ? "bg-violet-100 text-violet-700" : "bg-[#1b1642]/5 text-[#1b1642]/60"}`}>{u.plan}</span>
                  </td>
                  <td className="px-5 py-3 font-semibold text-[#1b1642]">${u.spend.toLocaleString()}</td>
                  <td className="px-5 py-3 text-muted-foreground">{u.joined}, 2026</td>
                  <td className="px-5 py-3 text-right"><MoreHorizontal size={16} className="ml-auto text-[#1b1642]/40" /></td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
      </Reveal>
    </div>
  );
}
