import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { createReferral, submitPost, getReferrerTickets } from "@/lib/referrals.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import { Copy, Sparkles, Link2, BarChart3, Instagram, Twitter, Linkedin, ShieldCheck } from "lucide-react";

export const Route = createFileRoute("/")({
  component: Index,
});

function Index() {
  const create = useServerFn(createReferral);
  const submit = useServerFn(submitPost);
  const fetchTickets = useServerFn(getReferrerTickets);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [postUrl, setPostUrl] = useState("");
  const [platform, setPlatform] = useState<"instagram_story" | "x" | "linkedin">("instagram_story");
  const [submitting, setSubmitting] = useState(false);
  const [dashboard, setDashboard] = useState<UserDashboard | null>(null);

  const link = code
    ? `${typeof window !== "undefined" ? window.location.origin : "https://refer.zuup.dev"}/r/${code}`
    : "";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setLoading(true);
    try {
      const res = await create({ data: { email } });
      setCode(res.code);
      toast.success("Your referral link is ready!");
      try {
        const d = await fetchTickets({ data: { email } });
        setDashboard(d as UserDashboard);
      } catch {}
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to create referral link");
    } finally {
      setLoading(false);
    }
  };

  const copy = () => {
    navigator.clipboard.writeText(link);
    toast.success("Link copied");
  };

  const handleSubmitPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !postUrl) return;
    setSubmitting(true);
    try {
      await submit({ data: { email, platform, url: postUrl } });
      toast.success("Submitted! Pending verification.");
      setPostUrl("");
      try {
        const d = await fetchTickets({ data: { email } });
        setDashboard(d as UserDashboard);
      } catch {}
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to submit");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen text-foreground" style={{ background: "var(--gradient-bg)" }}>
      <Toaster />
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-2">
          <img src="/zuup-logo.png" alt="Zuup" className="h-8 w-8" />
          <span className="text-xl font-bold tracking-tight">
            Zuup <span className="text-primary">Refer</span>
          </span>
        </div>
        <Link to="/admin" className="text-sm text-muted-foreground hover:text-foreground">
          Admin
        </Link>
      </header>

      <main className="mx-auto max-w-3xl px-6 pt-12 pb-24 text-center">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-card/60 px-4 py-1.5 text-xs font-medium text-muted-foreground backdrop-blur">
          <Sparkles className="h-3.5 w-3.5 text-primary" />
          Beta · Available for faraway.zuup.dev
        </div>

        <h1 className="text-5xl font-bold leading-tight tracking-tight sm:text-7xl">
          Refer friends.{" "}
          <span
            className="bg-clip-text text-transparent"
            style={{ backgroundImage: "var(--gradient-hero)" }}
          >
            Get credit.
          </span>
        </h1>
        <p className="mx-auto mt-6 max-w-xl text-lg text-muted-foreground">
          Drop your email, get a unique link, and every friend you send to{" "}
          <span className="text-foreground">faraway.zuup.dev</span> counts toward your tally.
        </p>

        {!code ? (
          <form
            onSubmit={handleSubmit}
            className="mx-auto mt-10 flex max-w-md flex-col gap-3 sm:flex-row"
          >
            <Input
              type="email"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-12 bg-card text-base"
            />
            <Button
              type="submit"
              disabled={loading}
              className="h-12 px-6 text-base font-semibold"
              style={{ background: "var(--gradient-hero)", boxShadow: "var(--shadow-glow)" }}
            >
              {loading ? "Generating…" : "Generate link"}
            </Button>
          </form>
        ) : (
          <div className="mx-auto mt-10 max-w-4xl space-y-6 text-left">
            <div className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
              <div className="rounded-2xl border border-border bg-card p-6 shadow-[0_20px_60px_rgba(0,0,0,0.18)]">
                <div className="mb-4 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  <Link2 className="h-3.5 w-3.5" /> Your referral link
                </div>
                <div className="flex items-center gap-2">
                  <code className="flex-1 truncate rounded-xl border border-border bg-background px-4 py-3 text-sm">
                    {link}
                  </code>
                  <Button onClick={copy} size="icon" variant="secondary">
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
                <p className="mt-3 text-xs text-muted-foreground">
                  Each click that lands on faraway.zuup.dev = <span className="text-primary font-semibold">1 ticket</span>.
                </p>
              </div>

              <div className="rounded-2xl border border-primary/30 bg-primary/10 p-6">
                <div className="text-xs font-medium uppercase tracking-wider text-primary/80">Current tickets</div>
                <div className="mt-3 text-5xl font-black tracking-tight text-primary">
                  {dashboard?.tickets ?? 0}
                </div>
                <div className="mt-2 text-sm text-muted-foreground">
                  Direct clicks + verified posts
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold">Your submissions</div>
                  <div className="text-xs text-muted-foreground">Status updates for every post you sent in.</div>
                </div>
                <div className="text-xs text-muted-foreground">
                  {dashboard?.submissions?.length ? `${dashboard.submissions.length} item(s)` : "No submissions yet"}
                </div>
              </div>

              <div className="overflow-hidden rounded-xl border border-border">
                <table className="w-full text-sm">
                  <thead className="bg-secondary text-left text-xs uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">Platform</th>
                      <th className="px-4 py-3">Link</th>
                      <th className="px-4 py-3">Tickets</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Submitted</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(dashboard?.submissions ?? []).map((s) => (
                      <tr key={s.id} className="border-t border-border">
                        <td className="px-4 py-3 capitalize">{s.platform.replace("_", " ")}</td>
                        <td className="px-4 py-3">
                          <a
                            href={s.url ?? "#"}
                            target="_blank"
                            rel="noreferrer"
                            className="break-all text-primary hover:underline"
                          >
                            {s.url ?? "—"}
                          </a>
                        </td>
                        <td className="px-4 py-3 font-semibold text-primary">+{s.tickets}</td>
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
                        <td className="px-4 py-3 text-muted-foreground">
                          {new Date(s.created_at).toLocaleDateString()}
                        </td>
                      </tr>
                    ))}
                    {(dashboard?.submissions ?? []).length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                          No post submissions yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card p-6">
              <div className="mb-3 text-sm font-semibold">Earn more tickets — submit a post</div>
              <div className="mb-4 grid grid-cols-3 gap-2">
                {([
                  { id: "instagram_story", label: "IG Story", tickets: 5, icon: Instagram },
                  { id: "x", label: "X / Twitter", tickets: 3, icon: Twitter },
                  { id: "linkedin", label: "LinkedIn", tickets: 3, icon: Linkedin },
                ] as const).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPlatform(p.id)}
                    className={`rounded-lg border p-3 text-center transition ${
                      platform === p.id
                        ? "border-primary bg-primary/10"
                        : "border-border hover:bg-secondary"
                    }`}
                  >
                    <p.icon className="mx-auto mb-1 h-4 w-4" />
                    <div className="text-xs font-medium">{p.label}</div>
                    <div className="text-xs text-primary">+{p.tickets} tickets</div>
                  </button>
                ))}
              </div>
              <form onSubmit={handleSubmitPost} className="flex gap-2">
                <Input
                  type="url"
                  required
                  placeholder="Paste your post link…"
                  value={postUrl}
                  onChange={(e) => setPostUrl(e.target.value)}
                  className="bg-background"
                />
                <Button
                  type="submit"
                  disabled={submitting}
                  style={{ background: "var(--gradient-hero)" }}
                >
                  {submitting ? "…" : "Submit"}
                </Button>
              </form>
              <div className="mt-3 flex items-start gap-2 rounded-md bg-secondary/50 p-3 text-xs text-muted-foreground">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-primary" />
                <span>
                  Don't act smart — posts are re-verified every 4 hours, 8 times total, to prevent
                  scams. Take it down and you lose the tickets.
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">
              If you think this is a mistake or want to challenge a decision, ping Jagrit on Slack:
              <a
                href="https://join.slack.com/t/zuupgroup/shared_invite/zt-3x4ni7dch-pZrIMWrngGrv_3I6nlkGdQ"
                target="_blank"
                rel="noreferrer"
                className="ml-2 text-primary hover:underline"
              >
                Join Slack
              </a>
            </div>
          </div>
        )}

        <div className="mt-20 grid gap-6 text-left sm:grid-cols-3">
          {[
            { icon: Link2, t: "1 referral = 1 ticket", d: "Every visit on faraway.zuup.dev counts." },
            { icon: Instagram, t: "IG Story = 5 tickets", d: "Share to your story, drop the link." },
            { icon: BarChart3, t: "X & LinkedIn = 3", d: "Post about Zuup on either platform." },
          ].map(({ icon: Icon, t, d }) => (
            <div key={t} className="rounded-xl border border-border bg-card/60 p-5 backdrop-blur">
              <Icon className="mb-3 h-5 w-5 text-primary" />
              <div className="font-semibold">{t}</div>
              <div className="mt-1 text-sm text-muted-foreground">{d}</div>
            </div>
          ))}
        </div>
      </main>

      <footer className="border-t border-border py-6 text-center text-xs text-muted-foreground">
        Made by Jagrit · Zuup
      </footer>
    </div>
  );
}

type UserDashboard = {
  tickets: number;
  code: string | null;
  created_at: string | null;
  submissions: Array<{
    id: string;
    platform: string;
    url: string | null;
    tickets: number;
    status: string;
    created_at: string;
  }>;
};
