import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { feedsApi } from "../api";
import { Check, ChevronRight } from "lucide-react";

const STEPS = ["Підключення", "Ціноутворення", "Збагачення"];

export default function FeedWizard() {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({
    name: "", url: "",
    price_multiplier: 1.0, old_price_ratio: 1.15,
    min_price: 100, max_price: 0, available_only: true,
    enrichment_enabled: true,
    enrichment_sources: ["rozetka", "comfy", "brain"],
    update_interval_h: 3,
  });
  const [testResult, setTestResult] = useState(null);
  const [testLoading, setTestLoading] = useState(false);
  const navigate = useNavigate();
  const qc = useQueryClient();

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const setE = (k) => (e) => set(k)(e.target.type === "checkbox" ? e.target.checked : e.target.value);

  const create = useMutation({
    mutationFn: () => feedsApi.create({ ...form, price_multiplier: +form.price_multiplier, old_price_ratio: +form.old_price_ratio, min_price: +form.min_price, max_price: +form.max_price }),
    onSuccess: async (feed) => {
      await feedsApi.run(feed.id);
      qc.invalidateQueries();
      navigate(`/feeds/${feed.id}/output`);
    },
  });

  async function testConnection() {
    if (!form.url) return;
    setTestLoading(true);
    try {
      const tmp = await feedsApi.create({ ...form, name: form.name || "test" });
      const res = await feedsApi.test(tmp.id);
      await feedsApi.delete(tmp.id);
      setTestResult(res);
    } catch { setTestResult({ ok: false, error: "Не вдалося підключитись" }); }
    finally { setTestLoading(false); }
  }

  const price = Math.round(1000 * form.price_multiplier);
  const oldPrice = Math.round(price * form.old_price_ratio);

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <h1 className="text-xl font-semibold text-gray-900 mb-6">Додати фід постачальника</h1>

      {/* Steps */}
      <div className="flex items-center gap-2 mb-8">
        {STEPS.map((s, i) => (
          <div key={i} className="flex items-center gap-2 flex-1">
            <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium flex-shrink-0
              ${i < step ? "bg-green-100 text-green-700" : i === step ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-400"}`}>
              {i < step ? <Check size={13} /> : i + 1}
            </div>
            <span className={`text-sm ${i === step ? "font-medium text-gray-900" : i < step ? "text-green-700" : "text-gray-400"}`}>{s}</span>
            {i < STEPS.length - 1 && <div className={`flex-1 h-px mx-2 ${i < step ? "bg-green-300" : "bg-gray-200"}`} />}
          </div>
        ))}
      </div>

      <div className="card">
        {step === 0 && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm text-gray-600 mb-1">Назва фіду</label>
              <input className="input" value={form.name} onChange={setE("name")} placeholder="Наприклад: Кієвтехніка" />
            </div>
            <div>
              <label className="block text-sm text-gray-600 mb-1">URL фіду постачальника</label>
              <div className="flex gap-2">
                <input className="input flex-1" value={form.url} onChange={setE("url")} placeholder="https://example.com/feed.xml" />
                <button className="btn" onClick={testConnection} disabled={testLoading || !form.url}>
                  {testLoading ? "Перевірка..." : "Перевірити"}
                </button>
              </div>
            </div>
            {testResult && (
              <div className={`text-sm px-3 py-2 rounded-lg ${testResult.ok ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"}`}>
                {testResult.ok ? `✓ Доступно · ${testResult.size_mb} MB · статус ${testResult.status_code}` : `✗ ${testResult.error}`}
              </div>
            )}
          </div>
        )}

        {step === 1 && (
          <div className="space-y-5">
            <div>
              <label className="block text-sm text-gray-600 mb-2">Коефіцієнт ціни: <strong className="text-blue-600">×{(+form.price_multiplier).toFixed(2)}</strong></label>
              <input type="range" min="80" max="200" step="1" value={Math.round(form.price_multiplier * 100)} onChange={e => set("price_multiplier")(e.target.value / 100)} className="w-full" />
              <div className="flex justify-between text-xs text-gray-400 mt-1"><span>×0.80</span><span>×2.00</span></div>
            </div>
            <div className="bg-blue-50 rounded-lg p-3 text-sm">
              Ціна постачальника <strong>1 000 грн</strong> → Ваша ціна: <strong>{price.toLocaleString("uk-UA")} грн</strong> → Перекреслена: <span className="line-through text-gray-500">{oldPrice.toLocaleString("uk-UA")} грн</span>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-gray-600 mb-1">Мінімальна ціна (грн)</label>
                <input className="input" type="number" value={form.min_price} onChange={setE("min_price")} />
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">Максимальна ціна (0 = без обмежень)</label>
                <input className="input" type="number" value={form.max_price} onChange={setE("max_price")} />
              </div>
            </div>
            <label className="flex items-center gap-3 cursor-pointer">
              <input type="checkbox" checked={form.available_only} onChange={setE("available_only")} className="w-4 h-4" />
              <span className="text-sm text-gray-700">Тільки товари в наявності</span>
            </label>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <label className="flex items-center justify-between py-3 border-b border-gray-100">
              <div>
                <p className="text-sm font-medium text-gray-900">Автоматично збагачувати дані</p>
                <p className="text-xs text-gray-500 mt-0.5">Додавати характеристики з Rozetka, Comfy, Brain</p>
              </div>
              <input type="checkbox" checked={form.enrichment_enabled} onChange={setE("enrichment_enabled")} className="w-4 h-4" />
            </label>
            {form.enrichment_enabled && (
              <>
                {[["rozetka","Rozetka","Основне джерело · API · ~20 характеристик"],["comfy","Comfy.ua","Резервне · HTML · якщо Rozetka не знайшла"],["brain","Brain.com.ua","Резервне · HTML · якщо Comfy не знайшла"]].map(([src, name, desc]) => (
                  <label key={src} className="flex items-center justify-between py-3 border-b border-gray-100 cursor-pointer">
                    <div>
                      <p className="text-sm font-medium text-gray-900">{name}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{desc}</p>
                    </div>
                    <input type="checkbox"
                      checked={form.enrichment_sources.includes(src)}
                      onChange={e => set("enrichment_sources")(e.target.checked ? [...form.enrichment_sources, src] : form.enrichment_sources.filter(s => s !== src))}
                      className="w-4 h-4"
                    />
                  </label>
                ))}
                <div className="bg-amber-50 text-amber-800 text-sm rounded-lg px-3 py-2">
                  ⏱ Перший запуск займе 3–6 годин. Наступні — значно швидше завдяки кешу.
                </div>
              </>
            )}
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
        )}

        <div className="flex justify-between mt-6 pt-4 border-t border-gray-100">
          {step > 0 ? <button className="btn" onClick={() => setStep(s => s - 1)}>← Назад</button> : <div />}
          {step < STEPS.length - 1 ? (
            <button className="btn btn-primary" onClick={() => setStep(s => s + 1)} disabled={step === 0 && !form.url}>
              Далі <ChevronRight size={15} />
            </button>
          ) : (
            <button className="btn btn-primary" onClick={() => create.mutate()} disabled={create.isPending}>
              {create.isPending ? "Запускаємо..." : "🚀 Запустити генерацію"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
