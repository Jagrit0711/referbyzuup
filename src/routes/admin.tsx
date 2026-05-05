import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { adminLogin, adminStats, adminUpdateSubmission, adminExportSubmissionsCSV } from "@/lib/referrals.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";

export const Route = createFileRoute("/admin")({
  component: AdminPage,
});

type Stats = Awaited<ReturnType<typeof adminStats>>;

function AdminPage() {
  const login = useServerFn(adminLogin);
  const fetchStats = useServerFn(adminStats);
  const exportCsv = useServerFn(adminExportSubmissionsCSV);
  const updateSub = useServerFn(adminUpdateSubmission);
  const [page, setPage] = useState<number>(1);
  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    const t = localStorage.getItem("zuup_admin_token");
    if (t) setToken(t);
  }, []);

  const reload = (t: string) =>
    fetchStats({ data: { token: t } })
      .then(setStats)
      .catch(() => {
        localStorage.removeItem("zuup_admin_token");
        setToken(null);
      });

  useEffect(() => {
    if (!token) return;
    reload(token);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { token: t } = await login({ data: { email, password } });
      localStorage.setItem("zuup_admin_token", t);
      setToken(t);
    } catch {
      toast.error("Invalid credentials");
    }
  };

  if (!token) {
    return (
      <div
        className="flex min-h-screen items-center justify-center px-6"
        style={{ background: "var(--gradient-bg)" }}
      >
        <Toaster />
        <form
          onSubmit={handleLogin}
          className="w-full max-w-sm space-y-4 rounded-xl border border-border bg-card p-8"
        >
          <div className="flex items-center gap-2">
            <img src="/zuup-logo.png" alt="Zuup" className="h-7 w-7" />
            <h1 className="text-xl font-bold">Admin sign in</h1>
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="pw">Password</Label>
            <Input id="pw" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          <Button
            type="submit"
            className="w-full"
            style={{ background: "var(--gradient-hero)" }}
          >
            Sign in
          </Button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen text-foreground" style={{ background: "var(--gradient-bg)" }}>
      <Toaster />
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-2">
          <img src="/zuup-logo.png" alt="Zuup" className="h-8 w-8" />
          <span className="text-xl font-bold">
            Zuup <span className="text-primary">Admin</span>
          </span>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            localStorage.removeItem("zuup_admin_token");
            setToken(null);
            setStats(null);
          }}
        >
          Sign out
        </Button>
      </header>

      <main className="mx-auto max-w-6xl px-6 pb-16">
        <h1 className="mb-8 text-3xl font-bold">Dashboard</h1>
        <div className="mb-8 grid gap-4 sm:grid-cols-3">
          <Stat label="Total referrers" value={stats?.totalReferrers ?? 0} />
          <Stat label="Total clicks" value={stats?.totalClicks ?? 0} />
          <Stat label="Total tickets" value={stats?.totalTickets ?? 0} />
        </div>

        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">Referrers</h2>
        <div className="mb-10 overflow-hidden rounded-xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-secondary text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Joined</th>
                <th className="px-4 py-3 text-right">Clicks</th>
                <th className="px-4 py-3 text-right">Tickets</th>
              </tr>
            </thead>
            <tbody>
              {(stats?.rows ?? []).map((r) => (
                <tr key={r.id} className="border-t border-border">
                  <td className="px-4 py-3">{r.email}</td>
                  <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{r.code}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {new Date(r.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3 text-right text-muted-foreground">{r.clicks}</td>
                  <td className="px-4 py-3 text-right font-semibold text-primary">{r.tickets}</td>
                </tr>
              ))}
              {stats?.rows.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                    No referrers yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Post submissions</h2>
          <div className="flex items-center gap-2">
            <div className="text-xs text-muted-foreground">Showing {Math.min(((page - 1) * 50) + 1, (stats?.submissions?.length ?? 0))}-{Math.min(page * 50, (stats?.submissions?.length ?? 0))} of {stats?.submissions?.length ?? 0}</div>
            <Button
              size="sm"
              variant="secondary"
              onClick={async () => {
                try {
                  const res = await exportCsv({ data: { token: token! } });
                  const blob = new Blob([res.csv], { type: "text/csv" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = "submissions.csv";
                  document.body.appendChild(a);
                  a.click();
                  a.remove();
                  URL.revokeObjectURL(url);
                  toast.success("CSV exported");
                } catch (err) {
                  toast.error("Export failed");
                }
              }}
            >
              Export CSV
            </Button>
          </div>
        </div>
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-secondary text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Platform</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">URL</th>
                <th className="px-4 py-3">Tickets</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {((stats?.submissions ?? []).slice((page - 1) * 50, page * 50)).map((s) => (
                <tr key={s.id} className="border-t border-border">
                  <td className="px-4 py-3 capitalize">{s.platform.replace("_", " ")}</td>
                  <td className="px-4 py-3">{s.email ?? "—"}</td>
                  <td className="px-4 py-3">
                    <a
                      href={s.url ?? "#"}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary hover:underline"
                    >
                      {s.url ? new URL(s.url).hostname : "—"}
                    </a>
                  </td>
                  <td className="px-4 py-3">{s.tickets}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs ${
                        s.status === "verified"
                          ? "bg-primary/20 text-primary"
                          : s.status === "rejected"
                            ? "bg-destructive/20 text-destructive"
                            : "bg-secondary text-muted-foreground"
                      }`}
                    >
                      {s.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={async () => {
                        await updateSub({ data: { token: token!, id: s.id, status: "verified" } });
                        reload(token!);
                      }}
                    >
                      Verify
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={async () => {
                        await updateSub({ data: { token: token!, id: s.id, status: "rejected" } });
                        reload(token!);
                      }}
                    >
                      Reject
                    </Button>
                  </td>
                </tr>
              ))}
              {(stats?.submissions ?? []).length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                    No submissions yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="mt-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Button size="sm" variant="ghost" onClick={() => setPage(Math.max(1, page - 1))}>
              Previous
            </Button>
            <div className="text-sm text-muted-foreground">Page {page}</div>
            <Button size="sm" variant="ghost" onClick={() => setPage(page + 1)}>
              Next
            </Button>
          </div>
          <div className="text-sm text-muted-foreground">Items per page: 50</div>
        </div>
      </main>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-border bg-card p-6">
      <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="mt-2 text-4xl font-bold text-primary">{value}</div>
    </div>
  );
}