import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useScoreDerived } from '../../store/assessmentStore';

export function ScoreStep() {
  const scores = useScoreDerived();

  const chartData = scores.dimensions.map((d) => ({
    name: d.id,
    average: d.average ?? 0,
    weighted: d.weighted ?? 0,
    fullTitle: d.title,
  }));

  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-2xl font-semibold text-slate-900 tracking-tight">Scorecard</h2>
        <p className="mt-1 text-sm text-slate-600">
          Dimension averages and weighted contribution. Composite unlocks when every question is scored.
        </p>
      </header>

      <div className="grid sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs uppercase tracking-wider text-slate-500">Composite</div>
          <div className="text-3xl font-semibold text-slate-900 mt-1">
            {scores.composite != null ? scores.composite.toFixed(2) : '—'}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 sm:col-span-2">
          <div className="text-xs uppercase tracking-wider text-slate-500">Band</div>
          <div className="text-xl font-semibold text-emerald-800 mt-1">
            {scores.band ? scores.band.label : scores.allScored ? '—' : 'Incomplete'}
          </div>
          <p className="text-sm text-slate-600 mt-1">
            {scores.band?.detail ?? 'Finish all assessment scores to calculate the recommendation band.'}
          </p>
        </div>
      </div>

      <div className="h-72 rounded-xl border border-slate-200 bg-white p-4">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="name" tick={{ fill: '#475569', fontSize: 12 }} />
            <YAxis domain={[0, 5]} tick={{ fill: '#475569', fontSize: 12 }} />
            <Tooltip
              formatter={(value: number, name: string) => [value.toFixed(2), name]}
              labelFormatter={(_, payload) => payload?.[0]?.payload?.fullTitle ?? ''}
            />
            <Bar dataKey="average" name="Average" fill="#047857" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-slate-600">
            <tr>
              <th className="px-3 py-2 font-medium">Dimension</th>
              <th className="px-3 py-2 font-medium">Weight</th>
              <th className="px-3 py-2 font-medium">Answered</th>
              <th className="px-3 py-2 font-medium">Average</th>
              <th className="px-3 py-2 font-medium">Weighted</th>
            </tr>
          </thead>
          <tbody>
            {scores.dimensions.map((d) => (
              <tr key={d.id} className="border-t border-slate-100">
                <td className="px-3 py-2 text-slate-800">
                  {d.id} · {d.title}
                </td>
                <td className="px-3 py-2">{(d.weight * 100).toFixed(0)}%</td>
                <td className="px-3 py-2">
                  {d.answered}/{d.total}
                </td>
                <td className="px-3 py-2 font-medium">
                  {d.average != null ? d.average.toFixed(2) : '—'}
                </td>
                <td className="px-3 py-2">
                  {d.weighted != null ? d.weighted.toFixed(2) : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
