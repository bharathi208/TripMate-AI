import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CheckpointSnapshot } from '../types/travel.ts';
import { formatCurrency } from '../lib/api.ts';

const CHART_COLORS = ['#0F5257', '#2563EB', '#475569', '#0D9488', '#D97706', '#94A3B8'];

interface ExpensesViewProps {
  checkpoint: CheckpointSnapshot;
}

export function ExpensesView({ checkpoint }: ExpensesViewProps) {
  const { budget, intent } = checkpoint;
  const chartData = budget.categories.map((c) => ({
    name: c.category,
    amount: c.amount,
    share: c.sharePercent,
  }));

  const deltaLabel =
    budget.differenceFromTarget >= 0
      ? `${formatCurrency(budget.differenceFromTarget, budget.currency)} remaining`
      : `${formatCurrency(Math.abs(budget.differenceFromTarget), budget.currency)} over target`;

  const statusText =
    budget.status === 'within'
      ? 'Within target'
      : budget.status === 'tight'
        ? 'Tight margin'
        : 'Over target';

  const statusColor =
    budget.status === 'within'
      ? 'text-[#15803D]'
      : budget.status === 'tight'
        ? 'text-[#B45309]'
        : 'text-[#B91C1C]';

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between border-b border-[#E2E8F0] pb-6">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#64748B]">
            Expense forecast · Deterministic server reconciliation
          </p>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-[#0F172A]">
            Trip Budget Breakdown
          </h2>
        </div>
        <div className="text-xs text-[#475569] tabular-nums">
          {intent.destination} · {intent.durationDays} days · {intent.travelers} traveler(s) ·{' '}
          <span className={`font-semibold ${statusColor}`}>{statusText}</span>
        </div>
      </div>

      {/* KPI summary row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
          <p className="text-xs text-[#64748B]">Estimated total</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-[#0F172A] tabular-nums">
            {formatCurrency(budget.estimatedTotal, budget.currency)}
          </p>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
          <p className="text-xs text-[#64748B]">Target budget</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-[#0F172A] tabular-nums">
            {formatCurrency(budget.targetBudget, budget.currency)}
          </p>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
          <p className="text-xs text-[#64748B]">Per person</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-[#0F172A] tabular-nums">
            {formatCurrency(budget.perPersonTotal, budget.currency)}
          </p>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
          <p className="text-xs text-[#64748B]">Variance</p>
          <p className={`mt-1.5 font-display text-2xl font-bold tabular-nums ${statusColor}`}>
            {deltaLabel}
          </p>
        </div>
      </div>

      {/* Charts grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-4">
          <h3 className="font-display text-sm font-semibold text-[#0F172A]">
            Spend by category ({budget.currency})
          </h3>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                layout="vertical"
                margin={{ top: 4, right: 24, left: 20, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E2E8F0" />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickFormatter={(v) => `${v}`}
                  axisLine={{ stroke: '#E2E8F0' }}
                />
                <YAxis
                  dataKey="name"
                  type="category"
                  width={120}
                  tick={{ fontSize: 12, fill: '#0F172A' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value) => formatCurrency(Number(value), budget.currency)}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="amount" radius={[0, 4, 4, 0]}>
                  {chartData.map((entry, idx) => (
                    <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-4">
          <h3 className="font-display text-sm font-semibold text-[#0F172A]">Allocation share</h3>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData}
                  dataKey="amount"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={58}
                  outerRadius={92}
                  paddingAngle={2}
                >
                  {chartData.map((entry, idx) => (
                    <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => formatCurrency(Number(value), budget.currency)}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Itemized ledger table */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8F9FA] text-xs font-medium text-[#475569]">
                <th className="py-3 px-5">Category</th>
                <th className="py-3 px-5">Assumption & basis</th>
                <th className="py-3 px-5 text-right">Share</th>
                <th className="py-3 px-5 text-right">Estimated cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-sm">
              {budget.categories.map((cat) => (
                <tr key={cat.category}>
                  <td className="py-3.5 px-5 font-medium text-[#0F172A] whitespace-nowrap">
                    {cat.category}
                  </td>
                  <td className="py-3.5 px-5 text-xs text-[#475569]">{cat.notes}</td>
                  <td className="py-3.5 px-5 text-right font-mono text-xs text-[#64748B] tabular-nums">
                    {cat.sharePercent}%
                  </td>
                  <td className="py-3.5 px-5 text-right font-mono font-medium text-[#0F172A] tabular-nums whitespace-nowrap">
                    {formatCurrency(cat.amount, budget.currency)}
                  </td>
                </tr>
              ))}
              <tr className="bg-[#F8F9FA] font-semibold">
                <td className="py-3.5 px-5 text-[#0F172A]" colSpan={2}>
                  Total Estimated Trip Cost
                </td>
                <td className="py-3.5 px-5 text-right font-mono text-xs text-[#475569] tabular-nums">
                  100%
                </td>
                <td className="py-3.5 px-5 text-right font-mono text-[#0F172A] tabular-nums whitespace-nowrap">
                  {formatCurrency(budget.estimatedTotal, budget.currency)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Cost-saving recommendations */}
      {budget.costSavingTips.length > 0 && (
        <section className="space-y-3">
          <h3 className="font-display text-base font-semibold text-[#0F172A]">
            Practical Cost-Saving Opportunities
          </h3>
          <div className="bg-white border border-[#E2E8F0] rounded-xl divide-y divide-[#E2E8F0]">
            {budget.costSavingTips.map((tip, i) => (
              <p key={i} className="px-5 py-3.5 text-sm text-[#475569] leading-relaxed">
                {tip}
              </p>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
