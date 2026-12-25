import { Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Models from "./pages/Models";
import ApiKeys from "./pages/ApiKeys";
import Playground from "./pages/Playground";
import SystemMonitor from "./pages/SystemMonitor";
import Compare from "./pages/Compare";
import FineTune from "./pages/FineTune";
import ModelInspector from "./pages/ModelInspector";
import DatasetManager from "./pages/DatasetManager";
import Memory from "./pages/Memory";
import Profile from "./pages/Profile";
import Assistant from "./pages/Assistant";
import WebScraper from "./pages/WebScraper";

function PrivateRoute({ children }) {
  const { isLoggedIn } = useAuth();
  return isLoggedIn ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        element={
          <PrivateRoute>
            <Layout />
          </PrivateRoute>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="models" element={<Models />} />
        <Route path="keys" element={<ApiKeys />} />
        <Route path="playground" element={<Playground />} />
        <Route path="monitor" element={<SystemMonitor />} />
        <Route path="compare" element={<Compare />} />
        <Route path="finetune" element={<FineTune />} />
        <Route path="inspector" element={<ModelInspector />} />
        <Route path="datasets" element={<DatasetManager />} />
        <Route path="memory" element={<Memory />} />
        <Route path="profile" element={<Profile />} />
        <Route path="assistant" element={<Assistant />} />
        <Route path="scraper" element={<WebScraper />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
