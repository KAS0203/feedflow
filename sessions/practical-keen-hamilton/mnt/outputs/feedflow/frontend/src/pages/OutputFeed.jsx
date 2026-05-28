import { useParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { feedsApi } from "../api";
import { useState } from "react";
import { Copy, Check, RefreshCw, ExternalLink } from "lucide-react";

export default function OutputFeed() {
  const { id } = useParams();
  const qc = useQueryClient();
  const [copied, setCopied] = useState(false);

  const { data: feed } = useQuery({ queryKey: ["feed", id], queryFn: () => feedsApi.get(id) });
  const { data: outputs = [] } = useQuery({ queryKey: ["outputs", id], queryFn: () => feedsApi.outputs(id) });
  const { data: jobs = [] } = useQuery({ queryKey: ["jobs", id], queryFn: () => feedsApi.jobs(id) });

  const run = useMutation({ mutationFn: () => feedsApi.run(id), onSuccess: () => qc.invalidateQueries() });

  const output = outputs[0];
  const feedUrl = output?.public_url || "";

  function copyUrl() {
    navigator.clipboard.writeText(feedUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Вихідний фід</h1>
        <button onClick={() => run.mutate()} disabled={run.isPending} className="btn btn-primary">
          <RefreshCw size={15} className={run.isPending ? "animate-spin" : ""} />
          {run.isPending ? "Генерація..." : "Оновити зараз"}
        </button>
      </div>

      {/* Feed URL */}
      <div className="card mb-4">
        <p className="text-sm font-medium text-gray-700 mb-3">URL вашого XML-фіду для Kasta</p>
        {feedUrl ? (
          <>
            <div className="flex gap-2">
              <input className="input flex-1 font-mono text-xs" value={feedUrl} readOnly />
              <button onClick={copyUrl} className={`btn ${copied ? "btn-primary" : ""} flex-shrink-0`}>
                {copied ? <><Check size={14} /> Скопійовано</> : <><Copy size={14} /> Копіювати</>}
              </button>
            </div>
            <a href={feedUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline mt-2">
              <ExternalLink size={12} /> Відкрити у браузері
            </a>
          </>
        ) : (
          <div className="bg-amber-50 text-amber-800 text-sm rounded-lg px-3 py-3">
            ⏳ Фід ще не згенеровано. Натисніть "Оновити зараз" щоб запустити генерацію.
          </div>
        )}
      </div>

      {/* Stats */}
      {output && (
        <div className="grid grid-cols-3 gap-3 mb-4">
          <div className="card text-center">
            <p className="text-2xl font-semibold text-gray-900">{(output.products_count || 0).toLocaleString("uk-UA")}</p>
            <p className="text-xs text-gray-500 mt-1">Товарів</p>
          </div>
          <div className="card text-center">
            <p className="text-2xl font-semibold text-blue-600">{output.enriched_count || 0}</p>
            <p className="text-xs text-gray-500 mt-1">Збагачено</p>
          </div>
          <div className="card text-center">
            <p className="text-2xl font-semibold text-gray-900">{(output.file_size_mb || 0).toFixed(1)} МБ</p>
            <p className="text-xs text-gray-500 mt-1">Розмір файлу</p>
          </div>
        </div>
      )}

      {/* Kasta connection guide */}
      <div className="card mb-4">
        <h2 className="text-sm font-semibold text-gray-800 mb-4">Як підключити до Kasta HUB</h2>
        <ol className="space-y-4">
          {[
            { n: 1, title: "Відкрийте Kasta HUB", text: "Перейдіть на hub.kasta.ua та увійдіть до свого акаунту постачальника." },
            { n: 2, title: "Знайдіть розділ «Фіди»", text: "У лівому меню виберіть «Товари» → «Прайс-листи» або «Фіди»." },
            { n: 3, title: "Додайте новий фід", text: "Натисніть «Додати прайс» або «+ Новий фід»." },
            { n: 4, title: "Вставте URL фіду", text: "Скопіюйте URL вище та вставте у поле «Посилання на XML фід»." },
            { n: 5, title: "Збережіть і перевірте", text: "Натисніть «Зберегти». Kasta завантажить фід і перевірить формат. Це може зайняти 10–30 хвилин." },
          ].map(({ n, title, text }) => (
            <li key={n} className="flex gap-3">
              <div className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-semibold flex items-center justify-center flex-shrink-0 mt-0.5">{n}</div>
              <div>
                <p className="text-sm font-medium text-gray-900">{title}</p>
                <p className="text-xs text-gray-500 mt-0.5">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      {/* Job history */}
      <div className="card">
        <h2 className="text-sm font-semibold text-gray-700 mb-3">Історія генерацій</h2>
        {jobs.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-4">Ще немає запусків</p>
        ) : (
          <div className="space-y-2">
            {jobs.slice(0, 10).map((j) => (
              <div key={j.id} className="flex items-center gap-3 text-sm py-2 border-b border-gray-50 last:border-0">
                <span className={`w-2 h-2 rounded-full flex-shrink-0 ${j.status === "done" ? "bg-green-500" : j.status === "error" ? "bg-red-500" : "bg-amber-400"}`} />
                <span className="flex-1 text-gray-700">{(j.products_processed || 0).toLocaleString("uk-UA")} товарів</span>
                {j.enriched_count > 0 && <span className="text-xs text-blue-600">{j.enriched_count} збагачено</span>}
                <span className="text-xs text-gray-400">{new Date(j.started_at).toLocaleString("uk-UA")}</span>
                {j.status === "error" && j.error_message && (
                  <span className="text-xs text-red-600 truncate max-w-32" title={j.error_message}>{j.error_message}</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
