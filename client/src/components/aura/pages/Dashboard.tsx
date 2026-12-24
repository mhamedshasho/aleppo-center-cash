import { ArrowDownLeft, ArrowUpRight, Wallet, Users, Activity, CalendarClock } from "lucide-react";
import { PageHeader } from "../AuraDashboard";
import { CountUp, Reveal } from "../primitives";
import type { AuraAccount } from "../AuraDashboard";

type Props = { accounts: AuraAccount[]; workspaceName: string };

const money = (value: number, currency: "SYP" | "USD") =>
  new Intl.NumberFormat(currency === "SYP" ? "ar-SY" : "en-US", {
    maximumFractionDigits: currency === "SYP" ? 0 : 2,
  }).format(value) + (currency === "SYP" ? " ل.س" : " $");

function MetricCard({ title, value, note, icon: Icon, delay }: {
  title: string; value: string; note: string; icon: typeof Wallet; delay: number;
}) {
  return (
    <Reveal delay={delay} className="aura-card rounded-[22px] p-5">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Icon size={15} className="text-[#6e5cf2]" /> {title}
      </div>
      <div className="mt-3 text-2xl font-semibold tracking-tight text-[#1b1642]">{value}</div>
      <div className="mt-1 text-xs text-muted-foreground">{note}</div>
    </Reveal>
  );
}

export default function Dashboard({ accounts, workspaceName }: Props) {
  const payments = accounts.flatMap((account) =>
    account.payments.map((payment) => ({ ...payment, accountName: account.name })),
  );
  const totals = (["SYP", "USD"] as const).map((currency) => {
    const rows = payments.filter((payment) => payment.currency === currency);
    const credit = rows.filter((payment) => payment.type === "credit").reduce((sum, payment) => sum + payment.amount, 0);
    const debit = rows.filter((payment) => payment.type === "debit").reduce((sum, payment) => sum + payment.amount, 0);
    return { currency, credit, debit, balance: debit - credit, count: rows.length };
  });
  const latest = [...payments].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);

  return (
    <div className="space-y-5">
      <PageHeader title="Financial overview" subtitle={workspaceName + " · Live figures from your Supabase workspace"} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Accounts" value={String(accounts.length)} note="Active customer accounts" icon={Users} delay={0.04} />
        <MetricCard title="Recorded movements" value={String(payments.length)} note="All saved payments" icon={Activity} delay={0.08} />
        <MetricCard title="SYP balance" value={money(totals[0].balance, "SYP")} note={"له " + money(totals[0].credit, "SYP") + " · عليه " + money(totals[0].debit, "SYP")} icon={Wallet} delay={0.12} />
        <MetricCard title="USD balance" value={money(totals[1].balance, "USD")} note={"Credit " + money(totals[1].credit, "USD") + " · Debit " + money(totals[1].debit, "USD")} icon={Wallet} delay={0.16} />
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(300px,0.8fr)]">
        <Reveal delay={0.2} className="aura-card overflow-hidden rounded-[24px]">
          <div className="flex items-center justify-between border-b border-[#1b1642]/5 px-5 py-4">
            <div>
              <h2 className="font-semibold text-[#1b1642]">Recent payments</h2>
              <p className="mt-1 text-xs text-muted-foreground">Latest entries from this workspace</p>
            </div>
            <CalendarClock size={18} className="text-[#6e5cf2]" />
          </div>
          {latest.length ? (
            <div className="divide-y divide-[#1b1642]/5">
              {latest.map((payment) => (
                <div key={payment.id} className="flex items-center gap-3 px-5 py-3.5">
                  <span className={"flex h-9 w-9 shrink-0 items-center justify-center rounded-xl " + (payment.type === "credit" ? "bg-emerald-500/10 text-emerald-600" : "bg-rose-500/10 text-rose-500")}>
                    {payment.type === "credit" ? <ArrowDownLeft size={17} /> : <ArrowUpRight size={17} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-[#1b1642]">{payment.name}</div>
                    <div className="mt-0.5 truncate text-xs text-muted-foreground">{payment.accountName} · {payment.date}</div>
                  </div>
                  <div className={"shrink-0 text-sm font-semibold tabular-nums " + (payment.type === "credit" ? "text-emerald-600" : "text-rose-500")}>
                    {payment.type === "credit" ? "+" : "−"}{money(payment.amount, payment.currency)}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="px-5 py-12 text-center">
              <Activity className="mx-auto mb-3 text-[#6e5cf2]" size={26} />
              <p className="font-semibold text-[#1b1642]">No payments yet</p>
              <p className="mt-1 text-sm text-muted-foreground">New entries saved in the accounting workspace will appear here.</p>
            </div>
          )}
        </Reveal>
        <Reveal delay={0.26} className="aura-card rounded-[24px] p-5">
          <h2 className="font-semibold text-[#1b1642]">Accounts overview</h2>
          <p className="mt-1 text-xs text-muted-foreground">Live account balances by currency</p>
          <div className="mt-4 space-y-3">
            {accounts.slice(0, 8).map((account) => {
              const rows = account.payments;
              const syp = rows.filter((p) => p.currency === "SYP").reduce((sum, p) => sum + (p.type === "debit" ? p.amount : -p.amount), 0);
              const usd = rows.filter((p) => p.currency === "USD").reduce((sum, p) => sum + (p.type === "debit" ? p.amount : -p.amount), 0);
              return (
                <div key={account.id} className="rounded-2xl bg-white/70 px-3.5 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-[#1b1642]">{account.name}</span>
                    <span className="text-[10px] text-muted-foreground">{rows.length} movements</span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                    <span className="text-[#1b1642]/65">SYP: <b className="text-[#1b1642]">{money(syp, "SYP")}</b></span>
                    <span className="text-[#1b1642]/65">USD: <b className="text-[#1b1642]">{money(usd, "USD")}</b></span>
                  </div>
                </div>
              );
            })}
            {accounts.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">No accounts in this workspace yet.</p>}
            {accounts.length > 8 && <p className="text-center text-xs text-muted-foreground">Showing 8 of {accounts.length} accounts. Use the Accounts section for the full list.</p>}
          </div>
        </Reveal>
      </div>
      <p className="px-1 text-[11px] text-muted-foreground">Figures are read from the active workspace. No demo revenue, products, or customer data is used on this page.</p>
    </div>
  );
}
