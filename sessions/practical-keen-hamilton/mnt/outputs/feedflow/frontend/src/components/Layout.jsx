import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { LayoutDashboard, Rss, Plus, CreditCard, LogOut, Settings } from "lucide-react";
import { useAuthStore } from "../store";
import { useQuery } from "@tanstack/react-query";
import { statsApi } from "../api";

export default function Layout() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const { data: stats } = useQuery({ queryKey: ["stats"], queryFn: statsApi.summary });

  const planColors = { free: "bg-gray-100 text-gray-700", basic: "bg-blue-100 text-blue-700", pro: "bg-purple-100 text-purple-700", enterprise: "bg-amber-100 text-amber-700" };
  const planName = stats?.plan || "free";
  const maxProducts = stats?.plan_max_products || 500;
  const used = stats?.total_products || 0;
  const pct = Math.min(100, Math.round(used / maxProducts * 100));

  function doLogout() { logout(); navigate("/login"); }

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <aside className="w-52 flex-shrink-0 bg-white border-r border-gray-200 flex flex-col">
        <div className="px-4 py-5 border-b border-gray-100">
          <span className="text-xl font-semibold"><span className="text-blue-600">Feed</span>Flow</span>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          <p className="text-xs font-medium text-gray-400 px-3 pt-2 pb-1 uppercase tracking-wide">Головне</p>
          <NavLink to="/dashboard" className={({ isActive }) => `sidebar-item ${isActive ? "active" : ""}`}>
            <LayoutDashboard size={16} /> Дашборд
          </NavLink>
          <NavLink to="/feeds" className={({ isActive }) => `sidebar-item ${isActive ? "active" : ""}`}>
            <Rss size={16} /> Фіди
          </NavLink>
          <NavLink to="/feeds/new" className={({ isActive }) => `sidebar-item ${isActive ? "active" : ""}`}>
            <Plus size={16} /> Додати фід
          </NavLink>
          <p className="text-xs font-medium text-gray-400 px-3 pt-4 pb-1 uppercase tracking-wide">Аккаунт</p>
          <NavLink to="/billing" className={({ isActive }) => `sidebar-item ${isActive ? "active" : ""}`}>
            <CreditCard size={16} /> Тарифи
          </NavLink>
        </nav>

        {/* Plan usage */}
        <div className="m-3 p-3 bg-gray-50 rounded-xl border border-gray-200">
          <div className="flex items-center justify-between mb-1">
            <span className={`badge ${planColors[planName]}`}>{planName.toUpperCase()}</span>
            <span className="text-xs text-gray-500">{used.toLocaleString("uk-UA")} / {maxProducts.toLocaleString("uk-UA")}</span>
          </div>
          <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
            <div className={`h-full rounded-full transition-all ${pct >= 90 ? "bg-red-500" : "bg-blue-500"}`} style={{ width: `${pct}%` }} />
          </div>
          {pct >= 90 && <p className="text-xs text-red-600 mt-1">Ліміт майже вичерпано</p>}
        </div>

        <div className="p-3 border-t border-gray-100">
          <div className="flex items-center gap-2 px-2 py-1 text-sm text-gray-600">
            <div className="w-7 h-7 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 text-xs font-medium">
              {(user?.name || user?.email || "U")[0].toUpperCase()}
            </div>
            <span className="flex-1 truncate text-xs">{user?.email}</span>
            <button onClick={doLogout} className="text-gray-400 hover:text-red-500" title="Вийти">
              <LogOut size={14} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}
