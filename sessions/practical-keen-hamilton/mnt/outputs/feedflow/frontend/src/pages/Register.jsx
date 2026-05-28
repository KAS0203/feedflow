import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { authApi } from "../api";
import { useAuthStore } from "../store";

export default function Register() {
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { setUser } = useAuthStore();
  const navigate = useNavigate();

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setLoading(true); setError("");
    try {
      const tokens = await authApi.register(form);
      localStorage.setItem("access_token", tokens.access_token);
      localStorage.setItem("refresh_token", tokens.refresh_token);
      const me = await authApi.me();
      setUser(me);
      navigate("/feeds/new");
    } catch (err) {
      setError(err.response?.data?.detail || "Помилка реєстрації");
    } finally { setLoading(false); }
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-semibold"><span className="text-blue-600">Feed</span>Flow</h1>
          <p className="text-gray-500 mt-1 text-sm">Безкоштовна реєстрація</p>
        </div>
        <div className="card">
          <h2 className="text-lg font-medium mb-5">Створити акаунт</h2>
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="block text-sm text-gray-600 mb-1">Ваше ім'я</label>
              <input className="input" value={form.name} onChange={set("name")} placeholder="Артем" />
            </div>
            <div>
              <label className="block text-sm text-gray-600 mb-1">Email</label>
              <input className="input" type="email" value={form.email} onChange={set("email")} placeholder="your@email.com" required />
            </div>
            <div>
              <label className="block text-sm text-gray-600 mb-1">Пароль</label>
              <input className="input" type="password" value={form.password} onChange={set("password")} placeholder="мінімум 8 символів" minLength={8} required />
            </div>
            {error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}
            <button type="submit" disabled={loading} className="btn btn-primary w-full justify-center">
              {loading ? "Реєстрація..." : "Зареєструватись безкоштовно"}
            </button>
          </form>
          <p className="text-center text-sm text-gray-500 mt-4">
            Вже є акаунт? <Link to="/login" className="text-blue-600 hover:underline">Увійти</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
