import { useEffect } from "react";
import { Routes, Route } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import Navbar from "./components/Navbar";
import HomePage from "./pages/HomePage";
import ProductPage from "./pages/ProductPage";
import LoginPage from "./pages/LoginPage";
import { useAuthStore } from "./store/useAuthStore";

export default function App() {
  const verificarSesion = useAuthStore((s) => s.verificarSesion);

  useEffect(() => {
    verificarSesion();
  }, [verificarSesion]);

  return (
    <div className="min-h-screen bg-base-200">
      <Navbar />
      <Toaster position="top-center" />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/product/:id" element={<ProductPage />} />
        <Route path="/login" element={<LoginPage />} />
      </Routes>
    </div>
  );
}
