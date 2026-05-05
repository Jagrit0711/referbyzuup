import { createFileRoute } from "@tanstack/react-router";
import { trackReferralClick } from "@/lib/referrals.functions";

export const Route = createFileRoute("/r/$code")({
  loader: async ({ params }) => {
    await trackReferralClick({ data: { code: params.code } }).catch(() => {});
    return { code: params.code };
  },
  component: RedirectPage,
});

function RedirectPage() {
  const { code } = Route.useLoaderData();
  if (typeof window !== "undefined") {
    window.location.replace(`https://faraway.zuup.dev/?ref=${encodeURIComponent(code)}`);
  }
  return (
    <div className="flex min-h-screen items-center justify-center bg-background text-foreground">
      <p className="text-muted-foreground">Redirecting to faraway.zuup.dev…</p>
    </div>
  );
}