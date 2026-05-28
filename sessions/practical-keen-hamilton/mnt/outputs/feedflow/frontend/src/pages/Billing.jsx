import { useQuery } from "@tanstack/react-query";
import { statsApi } from "../api";
import { Check } from "lucide-react";

const PLANS = [
  {
    id: "free",
    name: "Free",
    price: "0 грн",
    period: "назавжди",
    color: "border-gray-200",
    btnClass: "btn",
    features: ["До 500 товарів", "1 фід", "Оновлення раз на 24 год", "Базовий XML для Kasta"],
    disabled: false,
  },
  {
    id: "basic",
    name: "Basic",
    price: "499 грн",
    period: "місяць",
    color: "border-blue-200",
    btnClass: "btn btn-primary",
    features: ["До 5 000 товарів", "3 фіди", "Оновлення кожні 6 год", "Збагачення з Rozetka", "Email-підтримка"],
    recommended: true,
  },
  {
    id: "pro",
    name: "Pro",
    price: "999 грн",
    period: "місяць",
    color: "border-purple-200",
    btnClass: "btn",
    features: ["До 50 000 товарів", "10 фідів", "Оновлення кожні 3 год", "Збагачення: Rozetka + Comfy + Brain", "Фіди для Rozetka, Prom.ua", "Пріоритетна підтримка"],
  },
  {
    id: "enterprise",
    name: "Enterprise",
    price: "Індивідуально",
    period: "",
    color: "border-amber-200",
    btnClass: "btn",
    features: ["Необмежені товари", "Необмежені фіди", "Оновлення кожну годину", "Всі джерела збагачення", "Власний домен для URL фіду", "Виділений менеджер"],
  },
];

export default function Billing() {
  const { data: stats } = useQuery({ queryKey: ["stats"], queryFn: statsApi.summary });
  const currentPlan = stats?.plan || "free";

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="mb-8 text-center">
        <h1 className="text-2xl font-semibold text-gray-900 mb-2">Тарифні плани</h1>
        <p className="text-gray-500 text-sm">Оберіть план, що підходить для вашого бізнесу</p>
      </div>

      <div className="grid grid-cols-4 gap-4">
        {PLANS.map((plan) => {
          const isCurrent = plan.id === currentPlan;
          return (
            <div key={plan.id} className={`card relative border-2 flex flex-col ${plan.color} ${isCurrent ? "ring-2 ring-blue-400" : ""}`}>
              {plan.recommended && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-blue-600 text-white text-xs font-medium px-3 py-0.5 rounded-full">
                  Популярний
                </div>
              )}
              {isCurrent && (
                <div className="absolute -top-3 right-3 bg-green-500 text-white text-xs font-medium px-3 py-0.5 rounded-full">
                  Поточний
                </div>
              )}
              <div className="mb-4">
                <h2 className="text-lg font-semibold text-gray-900">{plan.name}</h2>
                <div className="mt-1">
                  <span className="text-2xl font-bold text-gray-900">{plan.price}</span>
                  {plan.period && <span className="text-sm text-gray-400"> / {plan.period}</span>}
                </div>
              </div>

              <ul className="space-y-2 flex-1 mb-6">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm text-gray-600">
                    <Check size={14} className="text-green-500 flex-shrink-0 mt-0.5" />
                    {f}
                  </li>
                ))}
              </ul>

              <button
                className={`${plan.btnClass} w-full justify-center`}
                disabled={isCurrent}
                onClick={() => alert("Оплата незабаром! Напишіть нам на support@feedflow.ua")}
              >
                {isCurrent ? "Активний план" : plan.id === "enterprise" ? "Зв'язатись" : "Обрати план"}
              </button>
            </div>
          );
        })}
      </div>

      <div className="mt-8 card bg-gray-50">
        <h3 className="text-sm font-medium text-gray-700 mb-2">Поточне використання</h3>
        <div className="flex items-center gap-4 text-sm text-gray-600">
          <span>Товарів: <strong>{(stats?.total_products || 0).toLocaleString("uk-UA")} / {(stats?.plan_max_products || 500).toLocaleString("uk-UA")}</strong></span>
          <span>Фідів: <strong>{stats?.feeds_count || 0}</strong></span>
          <span>План: <strong className="uppercase">{currentPlan}</strong></span>
        </div>
      </div>

      <p className="text-center text-xs text-gray-400 mt-6">
        Питання? Пишіть на <a href="mailto:support@feedflow.ua" className="text-blue-600 hover:underline">support@feedflow.ua</a>
      </p>
    </div>
  );
}
