import { Outlet } from "react-router-dom";
import Sidebar from "./Sidebar";

export default function Layout() {
  return (
    <div className="flex min-h-screen bg-noise">
      <Sidebar />
      <main className="flex-1 overflow-auto bg-dots">
        {/* Ambient glow blobs */}
        <div className="fixed top-0 right-0 w-[600px] h-[600px] bg-indigo-500/[0.03] rounded-full blur-[150px] pointer-events-none" />
        <div className="fixed bottom-0 left-1/3 w-[500px] h-[500px] bg-purple-500/[0.02] rounded-full blur-[150px] pointer-events-none" />

        <div className="relative max-w-[1200px] mx-auto px-8 py-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
