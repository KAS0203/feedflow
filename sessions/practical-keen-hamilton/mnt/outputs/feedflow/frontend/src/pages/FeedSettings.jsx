import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { feedsApi } from "../api";
import { Save, Trash2, ExternalLink } from "lucide-react";

export default function FeedSettings() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: feed, isLoading } = useQuery({ queryKey: ["feed", id], queryFn: () => feedsApi.get(id) });

  const [form, setForm] = useState(null);
  useEffect(() => { if (feed) setForm({ ...feed }); }, [feed]);

  const update = useMutation({
    mutationFn: () => feedsApi.update(id, {
      ...form,
      price_multiplier: +form.price_multiplier,
      old_price_ratio: +form.old_price_ratio,
      min_price: +form.min_price,
      max_price: +form.max_price,
      update_interval_h: +form.update_interval_h,
    }),
    onSuccess: () => { qc.invalidateQueries(); alert("Збережено!"); },
  });

  const del = useMutation({
    mutationFn: () => feedsApi.delete(id),
    onSuccess: () => { qc.invalidateQueries(); navigate("/feeds"); },
  });

  if (isLoading || !form) return <div className="p-6 text-gray-400 text-sm">Завантаження...</div>;

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const setE = (k) => (e) => set(k)(e.target.type === "checkbox" ? e.target.checked : e.target.value);

  const price = Math.round(1000 * form.price_multiplier);
  const oldPrice = Math.round(price * form.old_price_ratio);

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Налаштування: {feed.name}</h1>
        <div className="flex gap-2">
          <button onClick={() => navigate(`/feeds/${id}/output`)} className="btn"><ExternalLink size={15} /> URL фіду</button>
          <button onClick={() => { if (confirm("Видалити фід?")) del.mutate(); }} className="btn btn-danger"><Trash2 size={15} /> Видалити</button>
        </div>
      </div>

      <div className="space-y-4">
        {/* Basic */}
        <div className="card space-y-4">
          <h2 className="text-sm font-semibold text-gray-700 border-b border-gray-100 pb-2">Підключення</h2>
          <div>
            <label className="block text-sm text-gray-600 mb-1">Назва фіду</label>
            <input className="input" value={form.name} onChange={setE("name")} />
          </div>
          <div>
            <label className="block text-sm text-gray-600 mb-1">URL фіду постачальника</label>
            <input className="input" value={form.url} onChange={setE("url")} />
          </div>
        </div>

        {/* Pricing */}
        <div className="card space-y-4">
          <h2 className="text-sm font-semibold text-gray-700 border-b border-gray-100 pb-2">Ціноутворення</h2>
          <div>
            <label className="block text-sm text-gray-600 mb-2">Коефіцієнт ціни: <strong className="text-blue-600">×{(+form.price_multiplier).toFixed(2)}</strong></label>
            <input type="range" min="80" max="200" step="1" value={Math.round(form.price_multiplier * 100)} onChange={e => set("price_multiplier")(e.target.value / 100)} className="w-full" />
            <div className="flex justify-between text-xs text-gray-400 mt-1"><span>×0.80</span><span>×2.00</span></div>
          </div>
          <div className="bg-blue-50 rounded-lg p-3 text-sm">
            Ціна постачальника <strong>1 000 грн</strong> → Ваша: <strong>{price.toLocaleString("uk-UA")} грн</strong> → Перекреслена: <span className="line-through text-gray-500">{oldPrice.toLocaleString("uk-UA")} грн</span>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-600 mb-1">Мінімальна ціна (грн)</label>
              <input className="input" type="number" value={form.min_price} onChange={setE("min_price")} />
            </div>
            <div>
              <label className="block text-sm text-gray-600 mb-1">Максимальна (0 = без обмежень)</label>
              <input className="input" type="number" value={form.max_price} onChange={setE("max_price")} />
            </div>
          </div>
          <label className="flex items-center gap-3 cursor-pointer">
            <input type="checkbox" checked={form.available_only} onChange={setE("available_only")} className="w-4 h-4" />
            <span className="text-sm text-gray-700">Тільки товари в наявності</span>
          </label>
        </div>

        {/* Enrichment */}
        <div className="card space-y-3">
          <h2 className="text-sm font-semibold text-gray-700 border-b border-gray-100 pb-2">Збагачення</h2>
          <label className="flex items-center justify-between py-2">
            <div>
              <p className="text-sm font-medium text-gray-900">Автоматично збагачувати дані</p>
              <p className="text-xs text-gray-500">Rozetka, Comfy, Brain</p>
            </div>
            <input type="checkbox" checked={form.enrichment_enabled} onChange={setE("enrichment_enabled")} className="w-4 h-4" />
          </label>
          {form.enrichment_enabled && [["rozetka","Rozetka"],["comfy","Comfy.ua"],["brain","Brain.com.ua"]].map(([src, name]) => (
            <label key={src} className="flex items-center justify-between py-2 border-t border-gray-50 cursor-pointer">
              <span className="text-sm text-gray-900">{name}</span>
              <input type="checkbox"
                checked={form.enrichment_sources?.includes(src)}
                onChange={e => set("enrichment_sources")(e.target.checked ? [...(form.enrichment_sources || []), src] : (form.enrichment_sources || []).filter(s => s !== src))}
                className="w-4 h-4"
              />
            </label>
          ))}
          <div>
            <label className="block text-sm text-gray-600 mb-1">Оновлення кожні N годин</label>
            <select className="input" value={form.update_interval_h} onChange={setE("update_interval_h")}>
              <option value={1}>1 година</option>
              <option value={3}>3 години (рекомендовано)</option>
              <option value={6}>6 годин</option>
              <option value={12}>12 годин</option>
              <option value={24}>24 години</option>
            </select>
          </div>
        </div>

        <button onClick={() => update.mutate()} disabled={update.isPending} className="btn btn-primary w-full justify-center">
          <Save size={15} /> {update.isPending ? "Збереження..." : "Зберегти налаштування"}
        </button>
      </div>
    </div>
  );
}
