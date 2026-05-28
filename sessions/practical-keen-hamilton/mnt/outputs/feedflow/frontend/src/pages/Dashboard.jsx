import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { AreaChart, Area, XAxis, Tooltip, ResponsiveContainer } from "recharts";
import { RefreshCw, Plus, CheckCircle, XCircle, Clock, ArrowRight } from "lucide-react";
import { statsApi, feedsApi } from "../api";

function StatCard({ label, value, sub, subColor }) {
  return (
    <div className="card">
      <p className="text-xs text-gray-500 mb-1">{label}</p>
      <p className="text-2xl font-semibold text-gray-900">{value}</p>
      {sub && <p className={`text-xs mt-0.5 ${subColor || "text-gray-400"}`}>{sub}</p>}
    </div>
  );
}

const mockChart = Array.from({ length: 30 }, (_, i) => ({
  day: i + 1,
  products: Math.round(8000 + i * 130 + Math.random() * 200),
}));

export default function Dashboard() {
  const qc = useQueryClient();
  const { data: stats } = useQuery({ queryKey: ["stats"], queryFn: statsApi.summary });
  const { data: feeds = [] } = useQuery({ queryKey: ["feeds"], queryFn: feedsApi.list });

  const runAll = useMutation({
    mutationFn: async () => {
      for (const f of feeds) await feedsApi.run(f.id);
    },
    onSuccess: () => qc.invalidateQueries(),
  });

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Дашборд</h1>
        <div className="flex gap-2">
          <Link to="/feeds/new" className="btn"><Plus size={15} /> Новий фід</Link>
          <button onClick={() => runAll.mutate()} disabled={runAll.isPending} className="btn btn-primary">
            <RefreshCw size={15} className={runAll.isPending ? "animate-spin" : ""} />
            {runAll.isPending ? "Оновлення..." : "Оновити все"}
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <StatCard label="Товарів у фідах" value={(stats?.total_products || 0).toLocaleString("uk-UA")} />
        <StatCard label="Збагачено" value={`${stats?.enrichment_pct || 0}%`} sub={`${(stats?.enriched_count || 0).toLocaleString("uk-UA")} товарів`} subColor="text-blue-600" />
        <StatCard label="Активних фідів" value={stats?.feeds_count || 0} sub="Всі онлайн" subColor="text-green-600" />
        <StatCard label="Останній запуск" value={stats?.last_run ? new Date(stats.last_run).toLocaleTimeString("uk-UA", { hour: "2-digit", minute: "2-digit" }) : "—"} />
      </div>

      <div className="grid grid-cols-2 gap-4 mb-4">
        {/* Chart */}
        <div className="card">
          <p className="text-sm font-medium text-gray-700 mb-3">Динаміка товарів (30 днів)</p>
          <ResponsiveContainer width="100%" height={120}>
            <AreaChart data={mockChart}>
              <defs>
                <linearGradient id="grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.15} />
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="day" hide />
              <Tooltip formatter={(v) => [v.toLocaleString("uk-UA"), "Товарів"]} labelFormatter={(l) => `День ${l}`} />
              <Area type="monotone" dataKey="products" stroke="#3b82f6" strokeWidth={2} fill="url(#grad)" dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Recent jobs */}
        <div className="card">
          <p className="text-sm font-medium text-gray-700 mb-3">Останні запуски</p>
          {feeds.length === 0 ? (
            <p className="text-sm text-gray-400 py-4 text-center">Ще немає запусків</p>
          ) : (
            <FeedJobsList feeds={feeds} />
          )}
        </div>
      </div>

      {/* Feeds table */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <p className="text-sm font-medium text-gray-700">Активні фіди</p>
          <Link to="/feeds" className="text-sm text-blue-600 hover:underline flex items-center gap-1">Всі фіди <ArrowRight size={13} /></Link>
        </div>
        {feeds.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-gray-400 text-sm mb-3">Ще немає підключених фідів</p>
            <Link to="/feeds/new" className="btn btn-primary"><Plus size={15} /> Додати перший фід</Link>
          </div>
        ) : (
          <div className="space-y-3">
            {feeds.map((f) => <FeedRow key={f.id} feed={f} />)}
          </div>
        )}
      </div>
    </div>
  );
}

function FeedRow({ feed }) {
  const qc = useQueryClient();
  const run = useMutation({ mutationFn: () => feedsApi.run(feed.id), onSuccess: () => qc.invalidateQueries() });
  return (
    <div className="flex items-center gap-3 p-3 rounded-lg border border-gray-100 hover:border-gray-200">
      <div className="flex-1">
        <p className="text-sm font-medium text-gray-900">{feed.name}</p>
        <p className="text-xs text-gray-400 mt-0.5">Оновлення кожні {feed.update_interval_h} год · {feed.status === "active" ? "активний" : feed.status}</p>
      </div>
      <span className={`badge ${feed.status === "active" ? "badge-green" : feed.status === "error" ? "badge-red" : "badge-gray"}`}>
        {feed.status === "active" ? "Активний" : feed.status === "error" ? "Помилка" : feed.status}
      </span>
      <div className="flex gap-2">
        <Link to={`/feeds/${feed.id}/output`} className="btn text-xs py-1 px-3">URL фіду</Link>
        <button onClick={() => run.mutate()} disabled={run.isPending} className="btn btn-primary text-xs py-1 px-3">
          <RefreshCw size={12} className={run.isPending ? "animate-spin" : ""} />
          {run.isPending ? "..." : "Оновити"}
        </button>
      </div>
    </div>
  );
}

function FeedJobsList({ feeds }) {
  const { data: jobs = [] } = useQuery({
    queryKey: ["jobs", feeds[0]?.id],
    queryFn: () => feedsApi.jobs(feeds[0]?.id),
    enabled: !!feeds[0]?.id,
  });
  if (!jobs.length) return <p className="text-sm text-gray-400 text-center py-4">Ще немає запусків</p>;
  return (
    <div className="space-y-2">
      {jobs.slice(0, 5).map((j) => (
        <div key={j.id} className="flex items-center gap-3 text-sm">
          {j.status === "done" ? <CheckCircle size={14} className="text-green-500 flex-shrink-0" /> : j.status === "error" ? <XCircle size={14} className="text-red-500 flex-shrink-0" /> : <Clock size={14} className="text-amber-500 flex-shrink-0" />}
          <span className="flex-1 text-gray-700">{j.products_processed.toLocaleString("uk-UA")} товарів</span>
          <span className="text-gray-400 text-xs">{new Date(j.started_at).toLocaleDateString("uk-UA")}</span>
        </div>
      ))}
    </div>
  );
}
