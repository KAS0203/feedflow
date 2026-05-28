import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { feedsApi } from "../api";
import { Plus, RefreshCw, Settings, Trash2, ExternalLink } from "lucide-react";

export default function Feeds() {
  const qc = useQueryClient();
  const { data: feeds = [], isLoading } = useQuery({ queryKey: ["feeds"], queryFn: feedsApi.list });

  const del = useMutation({
    mutationFn: (id) => feedsApi.delete(id),
    onSuccess: () => qc.invalidateQueries(),
  });

  const run = useMutation({
    mutationFn: (id) => feedsApi.run(id),
    onSuccess: () => qc.invalidateQueries(),
  });

  if (isLoading) return <div className="p-6 text-gray-400 text-sm">Завантаження...</div>;

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Фіди постачальників</h1>
        <Link to="/feeds/new" className="btn btn-primary"><Plus size={15} /> Додати фід</Link>
      </div>

      {feeds.length === 0 ? (
        <div className="card text-center py-12">
          <p className="text-gray-400 mb-4">У вас ще немає підключених фідів</p>
          <Link to="/feeds/new" className="btn btn-primary inline-flex"><Plus size={15} /> Додати перший фід</Link>
        </div>
      ) : (
        <div className="space-y-3">
          {feeds.map((feed) => (
            <FeedCard key={feed.id} feed={feed}
              onRun={() => run.mutate(feed.id)}
              onDelete={() => { if (confirm(`Видалити фід "${feed.name}"?`)) del.mutate(feed.id); }}
              runPending={run.isPending}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function FeedCard({ feed, onRun, onDelete, runPending }) {
  const statusLabel = { active: "Активний", error: "Помилка", pending: "Очікує", running: "Запускається" };
  const statusBadge = { active: "badge-green", error: "badge-red", pending: "badge-gray", running: "badge-gray" };

  return (
    <div className="card">
      <div className="flex items-start gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 mb-1">
            <h2 className="text-sm font-semibold text-gray-900">{feed.name}</h2>
            <span className={`badge ${statusBadge[feed.status] || "badge-gray"}`}>
              {statusLabel[feed.status] || feed.status}
            </span>
          </div>
          <p className="text-xs text-gray-400 truncate mb-2">{feed.url}</p>
          <div className="flex flex-wrap gap-4 text-xs text-gray-500">
            <span>×{(+feed.price_multiplier).toFixed(2)} ціна</span>
            <span>Оновлення: кожні {feed.update_interval_h} год</span>
            {feed.last_run_at && <span>Останній запуск: {new Date(feed.last_run_at).toLocaleString("uk-UA")}</span>}
            {feed.enrichment_enabled && <span className="text-blue-600">✦ Збагачення увімкнено</span>}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <Link to={`/feeds/${feed.id}/output`} className="btn text-xs py-1 px-3">
            <ExternalLink size={12} /> URL фіду
          </Link>
          <Link to={`/feeds/${feed.id}`} className="btn text-xs py-1 px-3">
            <Settings size={12} /> Налаштування
          </Link>
          <button onClick={onRun} disabled={runPending} className="btn btn-primary text-xs py-1 px-3">
            <RefreshCw size={12} className={runPending ? "animate-spin" : ""} />
            Оновити
          </button>
          <button onClick={onDelete} className="btn btn-danger text-xs py-1 px-3">
            <Trash2 size={12} />
          </button>
        </div>
      </div>
    </div>
  );
}
