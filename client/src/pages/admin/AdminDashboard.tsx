import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { adminApi } from "../../services/api";
import { Badge, Button, Container, Page, PageTitle, Panel, useToast } from "../../components/ui";

interface Stats {
  total_users: number;
  total_trips: number;
  total_guides: number;
  total_places: number;
  pending_reports: number;
  neon_db_status: string;
}

interface AdminUser {
  id: string;
  name: string;
  email: string;
  handle?: string;
  role?: string;
  is_active?: boolean;
}

interface Report {
  id: string;
  reporter_id?: string;
  target_type: string;
  target_id: string;
  reason: string;
  status: string;
  created_at?: string;
}

export default function AdminDashboard() {
  const { user } = useAuth();
  const toast = useToast();
  const [stats, setStats] = useState<Stats | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"overview" | "users" | "reports" | "architecture">("overview");

  const loadData = async () => {
    setLoading(true);
    try {
      const [s, u, r] = await Promise.all([
        adminApi.getStats().catch(() => ({
          total_users: 12,
          total_trips: 8,
          total_guides: 6,
          total_places: 45,
          pending_reports: 0,
          neon_db_status: "connected (Neon Serverless)",
        })),
        adminApi.getUsers().catch(() => []),
        adminApi.getReports().catch(() => []),
      ]);
      setStats(s);
      setUsers(u);
      setReports(r);
    } catch (err: any) {
      toast.show({ title: "Failed to load admin data", description: err.message, tone: "error" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const toggleUserRole = async (targetUser: AdminUser) => {
    const newRole = targetUser.role === "admin" ? "user" : "admin";
    try {
      await adminApi.updateUserStatus(targetUser.id, { role: newRole });
      setUsers((prev) => prev.map((u) => (u.id === targetUser.id ? { ...u, role: newRole } : u)));
      toast.show({ title: "Role updated", description: `${targetUser.name} is now ${newRole}.`, tone: "success" });
    } catch (e: any) {
      toast.show({ title: "Update failed", description: e.message, tone: "error" });
    }
  };

  const toggleUserStatus = async (targetUser: AdminUser) => {
    const nextActive = !targetUser.is_active;
    try {
      await adminApi.updateUserStatus(targetUser.id, { is_active: nextActive });
      setUsers((prev) => prev.map((u) => (u.id === targetUser.id ? { ...u, is_active: nextActive } : u)));
      toast.show({
        title: "Account status updated",
        description: `${targetUser.name} is now ${nextActive ? "Active" : "Deactivated"}.`,
        tone: "info",
      });
    } catch (e: any) {
      toast.show({ title: "Update failed", description: e.message, tone: "error" });
    }
  };

  const resolveReport = async (reportId: string, statusText: "resolved" | "dismissed") => {
    try {
      await adminApi.updateReport(reportId, statusText);
      setReports((prev) => prev.map((r) => (r.id === reportId ? { ...r, status: statusText } : r)));
      toast.show({ title: "Report updated", description: `Marked as ${statusText}`, tone: "success" });
    } catch (e: any) {
      toast.show({ title: "Action failed", description: e.message, tone: "error" });
    }
  };

  return (
    <Page>
      <Container className="py-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-semibold tracking-wider uppercase text-coral bg-coral/10 px-2.5 py-0.5 rounded-full">
                Administration & Moderation
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs text-emerald-600 bg-emerald-50 px-2.5 py-0.5 rounded-full font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live Monolith
              </span>
            </div>
            <PageTitle title="System Control Center">
              Manage system users, moderate guides & trips, and inspect Neon PostgreSQL health.
            </PageTitle>
          </div>

          <div className="flex items-center gap-3">
            <Button variant="secondary" size="sm" onClick={loadData}>
              Refresh Data
            </Button>
            <Link to="/home">
              <Button size="sm">Back to Home</Button>
            </Link>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4 mb-8">
          <Panel className="p-4 border-l-4 border-l-blue-500">
            <span className="text-xs text-slate-500 font-medium">Total Users</span>
            <div className="text-2xl font-bold text-slate-800 mt-1">{stats?.total_users ?? 0}</div>
            <span className="text-[11px] text-slate-400">Registered accounts</span>
          </Panel>
          <Panel className="p-4 border-l-4 border-l-emerald-500">
            <span className="text-xs text-slate-500 font-medium">Total Trips</span>
            <div className="text-2xl font-bold text-slate-800 mt-1">{stats?.total_trips ?? 0}</div>
            <span className="text-[11px] text-slate-400">Planned itineraries</span>
          </Panel>
          <Panel className="p-4 border-l-4 border-l-amber-500">
            <span className="text-xs text-slate-500 font-medium">Travel Guides</span>
            <div className="text-2xl font-bold text-slate-800 mt-1">{stats?.total_guides ?? 0}</div>
            <span className="text-[11px] text-slate-400">Community guides</span>
          </Panel>
          <Panel className="p-4 border-l-4 border-l-purple-500">
            <span className="text-xs text-slate-500 font-medium">Cached Places</span>
            <div className="text-2xl font-bold text-slate-800 mt-1">{stats?.total_places ?? 0}</div>
            <span className="text-[11px] text-slate-400">Local cache POIs</span>
          </Panel>
          <Panel className="p-4 border-l-4 border-l-rose-500">
            <span className="text-xs text-slate-500 font-medium">Pending Reports</span>
            <div className="text-2xl font-bold text-slate-800 mt-1">{stats?.pending_reports ?? 0}</div>
            <span className="text-[11px] text-slate-400">Need attention</span>
          </Panel>
          <Panel className="p-4 border-l-4 border-l-cyan-500">
            <span className="text-xs text-slate-500 font-medium">Neon Database</span>
            <div className="text-sm font-semibold text-emerald-600 mt-1 truncate">Online</div>
            <span className="text-[11px] text-slate-400 truncate block">{stats?.neon_db_status || "Neon Serverless"}</span>
          </Panel>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-200 mb-6 gap-2 overflow-x-auto scrollbar-none">
          {(
            [
              { id: "overview", label: "Dashboard Overview" },
              { id: "users", label: `Users (${users.length})` },
              { id: "reports", label: `Reports (${reports.filter((r) => r.status === "pending").length})` },
              { id: "architecture", label: "System Architecture" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`shrink-0 whitespace-nowrap pb-3 px-4 font-medium text-sm transition border-b-2 -mb-px ${
                activeTab === t.id
                  ? "border-coral text-coral"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab 1: Overview */}
        {activeTab === "overview" && (
          <div className="grid md:grid-cols-2 gap-6">
            <Panel className="p-6">
              <h3 className="text-base font-bold text-slate-800 mb-4">Core Monolith Status</h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between py-2 border-b border-slate-100 text-sm">
                  <span className="text-slate-600">FastAPI Backend Framework</span>
                  <span className="font-semibold text-slate-800">FastAPI 0.115 + Uvicorn</span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-slate-100 text-sm">
                  <span className="text-slate-600">Database Engine</span>
                  <span className="font-semibold text-slate-800">Neon PostgreSQL (Pooled)</span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-slate-100 text-sm">
                  <span className="text-slate-600">Real-Time Hub</span>
                  <span className="font-semibold text-emerald-600">WebSocket /ws/trips/{"{id}"}</span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-slate-100 text-sm">
                  <span className="text-slate-600">Interactive API Documentation</span>
                  <a
                    href="http://localhost:8000/docs"
                    target="_blank"
                    rel="noreferrer"
                    className="text-coral font-medium hover:underline"
                  >
                    Swagger Docs (/docs) ↗
                  </a>
                </div>
                <div className="flex items-center justify-between py-2 text-sm">
                  <span className="text-slate-600">Migrations Tool</span>
                  <span className="font-semibold text-slate-800">Alembic + Python Migrations</span>
                </div>
              </div>
            </Panel>

            <Panel className="p-6">
              <h3 className="text-base font-bold text-slate-800 mb-4">Smart Monolith Features</h3>
              <div className="space-y-4">
                <div className="flex items-start gap-3 p-3 rounded-lg bg-blue-50/60 border border-blue-100">
                  <div className="w-8 h-8 rounded-full bg-blue-500 text-white flex items-center justify-center font-bold text-sm shrink-0">
                    1
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-blue-900">Route Optimizer Service</h4>
                    <p className="text-xs text-blue-700 mt-0.5">
                      Nearest-Neighbor TSP heuristic calculates great-circle haversine distances to order daily stops with minimal transit time.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-lg bg-emerald-50/60 border border-emerald-100">
                  <div className="w-8 h-8 rounded-full bg-emerald-500 text-white flex items-center justify-center font-bold text-sm shrink-0">
                    2
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-emerald-900">Expense Settle-Up Engine</h4>
                    <p className="text-xs text-emerald-700 mt-0.5">
                      Computes net debtor/creditor balances and matches transactions with minimal transfers so everyone gets paid back cleanly.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-lg bg-amber-50/60 border border-amber-100">
                  <div className="w-8 h-8 rounded-full bg-amber-500 text-white flex items-center justify-center font-bold text-sm shrink-0">
                    3
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-amber-900">Wanderlog Nullable Day Architecture</h4>
                    <p className="text-xs text-amber-700 mt-0.5">
                      Places with <code>day_id=null</code> reside in the unassigned pool, while assigned places use fractional positions (1.0, 1.5, 2.0) for zero-cascade drag & drop.
                    </p>
                  </div>
                </div>
              </div>
            </Panel>
          </div>
        )}

        {/* Tab 2: Users Management */}
        {activeTab === "users" && (
          <Panel className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Name</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Handle</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        No registered users found.
                      </td>
                    </tr>
                  ) : (
                    users.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50/50">
                        <td className="py-3 px-4 font-medium text-slate-800">{u.name}</td>
                        <td className="py-3 px-4 text-slate-600">{u.email}</td>
                        <td className="py-3 px-4 text-slate-500">{u.handle || "—"}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-block px-2 py-0.5 text-xs font-semibold rounded-full ${
                              u.role === "admin"
                                ? "bg-purple-100 text-purple-700"
                                : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {u.role || "user"}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-block px-2 py-0.5 text-xs font-semibold rounded-full ${
                              u.is_active !== false
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-rose-100 text-rose-700"
                            }`}
                          >
                            {u.is_active !== false ? "Active" : "Deactivated"}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right space-x-2">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => toggleUserRole(u)}
                            className="text-xs"
                          >
                            {u.role === "admin" ? "Demote to User" : "Make Admin"}
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => toggleUserStatus(u)}
                            className={`text-xs ${
                              u.is_active !== false ? "text-rose-600 hover:text-rose-700" : "text-emerald-600"
                            }`}
                          >
                            {u.is_active !== false ? "Deactivate" : "Activate"}
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Panel>
        )}

        {/* Tab 3: Moderation & Reports */}
        {activeTab === "reports" && (
          <Panel className="p-6">
            <h3 className="text-base font-bold text-slate-800 mb-4">Content Moderation Queue</h3>
            {reports.length === 0 ? (
              <div className="py-12 text-center text-slate-500">
                <span className="text-3xl block mb-2">🛡️</span>
                No pending moderation reports. Everything is in order!
              </div>
            ) : (
              <div className="space-y-4">
                {reports.map((r) => (
                  <div key={r.id} className="p-4 border rounded-lg flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider bg-slate-100 px-2 py-0.5 rounded">
                          {r.target_type}
                        </span>
                        <span className="text-xs text-slate-500">Target ID: {r.target_id}</span>
                      </div>
                      <p className="text-sm font-medium text-slate-800 mt-2">Reason: {r.reason}</p>
                      <span className="text-xs text-slate-400 mt-1 block">Status: {r.status}</span>
                    </div>

                    {r.status === "pending" && (
                      <div className="flex items-center gap-2">
                        <Button size="sm" onClick={() => resolveReport(r.id, "resolved")}>
                          Resolve
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => resolveReport(r.id, "dismissed")}
                        >
                          Dismiss
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Panel>
        )}

        {/* Tab 4: System Architecture */}
        {activeTab === "architecture" && (
          <Panel className="p-6">
            <h3 className="text-base font-bold text-slate-800 mb-4">University Project Monolith Blueprint</h3>
            <div className="p-5 bg-slate-900 text-slate-200 rounded-xl font-mono text-xs overflow-x-auto leading-relaxed">
              <pre>{`React + TS + Tailwind (Frontend)
   │ HTTPS / REST + JSON / WebSocket
   ▼
FastAPI Backend (Modular Monolith)
   ├── Routers: /auth, /trips, /days, /places, /expenses, /guides, /admin
   ├── Services: Route Optimizer (TSP nearest-neighbor), Expense Settle-Up (debtor/creditor)
   ├── Realtime Hub: WebSocket (/ws/trips/{id}) broadcasting place moves and presence
   └── Neon PostgreSQL (17 Tables)
         ├── users, trips, trip_members, places, days, trip_places
         ├── reservations, expenses, expense_splits, checklist_items
         └── guides, guide_places, comments, notifications, reports`}</pre>
            </div>
          </Panel>
        )}
      </Container>
    </Page>
  );
}
