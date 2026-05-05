import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const trackAndRedirect = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => z.object({ code: z.string() }).parse(input))
  .handler(async ({ data }) => {
    const ref = await supabaseAdmin
      .from("referrers")
      .select("id")
      .eq("code", data.code)
      .maybeSingle();
    if (ref.data?.id) {
      await supabaseAdmin.from("referral_clicks").insert({ referrer_id: ref.data.id });
    }
    return { ok: true };
  });

export const Route = createFileRoute("/r/$code")({
  loader: async ({ params }) => {
    await trackAndRedirect({ data: { code: params.code } }).catch(() => {});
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