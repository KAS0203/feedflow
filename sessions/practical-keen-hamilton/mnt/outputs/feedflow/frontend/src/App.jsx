import { useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useAuthStore } from "./store";
import { authApi } from "./api";

import Layout from "./components/Layout";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Feeds from "./pages/Feeds";
import FeedWizard from "./pages/FeedWizard";
import FeedSettings from "./pages/FeedSettings";
import OutputFeed from "./pages/OutputFeed";
import Billing from "./pages/Billing";

function RequireAuth({ children }) {
  const { user, isLoading } = useAuthStore();
  if (isLoading) return <div className="flex items-center justify-center h-screen text-gray-400">Завантаження...</div>;
  return user ? children : <Navigate to="/login" replace />;
}

export default function App() {
  const { setUser } = useAuthStore();

  useEffect(() => {
    const token = localStorage.getItem("access_token");
    if (token) {
      authApi.me().then(setUser).catch(() => setUser(null));
    } else {
      setUser(null);
    }
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/" element={<RequireAuth><Layout /></RequireAuth>}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="feeds" element={<Feeds />} />
          <Route path="feeds/new" element={<FeedWizard />} />
          <Route path="feeds/:id" element={<FeedSettings />} />
          <Route path="feeds/:id/output" element={<OutputFeed />} />
          <Route path="billing" element={<Billing />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
