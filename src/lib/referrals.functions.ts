import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

function genCode() {
  return Math.random().toString(36).slice(2, 8) + Math.random().toString(36).slice(2, 6);
}

export const createReferral = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ email: z.string().email().max(255) }).parse(input),
  )
  .handler(async ({ data }) => {
    const email = data.email.toLowerCase().trim();
    const existing = await supabaseAdmin
      .from("referrers")
      .select("code")
      .eq("email", email)
      .maybeSingle();
    if (existing.data) return { code: existing.data.code };

    let code = genCode();
    for (let i = 0; i < 5; i++) {
      const ins = await supabaseAdmin.from("referrers").insert({ email, code }).select("code").single();
      if (!ins.error) return { code: ins.data.code };
      code = genCode();
    }
    throw new Error("Failed to create referral code");
  });

const TICKETS = { referral: 1, instagram_story: 5, x: 3, linkedin: 3 } as const;
type Platform = keyof typeof TICKETS;

export const submitPost = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        email: z.string().email().max(255),
        platform: z.enum(["instagram_story", "x", "linkedin"]),
        url: z.string().url().max(500),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const email = data.email.toLowerCase().trim();
    const ref = await supabaseAdmin.from("referrers").select("id").eq("email", email).maybeSingle();
    if (!ref.data) throw new Error("Generate your referral link first.");
    await supabaseAdmin.from("submissions").insert({
      referrer_id: ref.data.id,
      platform: data.platform,
      url: data.url,
      tickets: TICKETS[data.platform as Platform],
      status: "pending",
    });
    return { ok: true };
  });

export const adminLogin = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ email: z.string().email(), password: z.string().min(1) }).parse(input),
  )
  .handler(async ({ data }) => {
    const email = data.email.trim().toLowerCase();
    const password = data.password.trim();
    const ok = email === "jagrit@zuup.dev" && password === "110034@jag";
    if (!ok) throw new Error("Invalid credentials");
    return { token: "zuup-admin-" + Date.now() };
  });

export const adminStats = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ token: z.string() }).parse(input),
  )
  .handler(async ({ data }) => {
    if (!data.token.startsWith("zuup-admin-")) throw new Error("Unauthorized");
    const referrers = await supabaseAdmin
      .from("referrers")
      .select("id, email, code, created_at")
      .order("created_at", { ascending: false });
    const clicks = await supabaseAdmin
      .from("referral_clicks")
      .select("referrer_id");
    const subs = await supabaseAdmin
      .from("submissions")
      .select("id, referrer_id, platform, url, tickets, status, created_at, referrers(email)")
      .order("created_at", { ascending: false });

    const counts = new Map<string, number>();
    (clicks.data ?? []).forEach((c) => counts.set(c.referrer_id, (counts.get(c.referrer_id) ?? 0) + 1));

    const ticketsByRef = new Map<string, number>();
    (subs.data ?? []).forEach((s) => {
      // referral clicks are 1 ticket each
    });
    (clicks.data ?? []).forEach((c) =>
      ticketsByRef.set(c.referrer_id, (ticketsByRef.get(c.referrer_id) ?? 0) + 1),
    );
    (subs.data ?? [])
      .filter((s) => s.status === "verified")
      .forEach((s) =>
        ticketsByRef.set(s.referrer_id, (ticketsByRef.get(s.referrer_id) ?? 0) + s.tickets),
      );

    const rows = (referrers.data ?? []).map((r) => ({
      ...r,
      clicks: counts.get(r.id) ?? 0,
      tickets: ticketsByRef.get(r.id) ?? 0,
    }));
    const mappedSubs = (subs.data ?? []).map((s: any) => ({
      id: s.id,
      referrer_id: s.referrer_id,
      platform: s.platform,
      url: s.url,
      tickets: s.tickets,
      status: s.status,
      created_at: s.created_at,
      email: s.referrers?.email ?? null,
    }));

    return {
      totalReferrers: rows.length,
      totalClicks: clicks.data?.length ?? 0,
      totalTickets: Array.from(ticketsByRef.values()).reduce((a, b) => a + b, 0),
      rows,
      submissions: mappedSubs,
    };
  });

export const adminUpdateSubmission = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        token: z.string(),
        id: z.string().uuid(),
        status: z.enum(["verified", "rejected", "pending"]),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    if (!data.token.startsWith("zuup-admin-")) throw new Error("Unauthorized");
    await supabaseAdmin.from("submissions").update({ status: data.status }).eq("id", data.id);
    return { ok: true };
  });

export const adminExportSubmissionsCSV = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ token: z.string() }).parse(input))
  .handler(async ({ data }) => {
    if (!data.token.startsWith("zuup-admin-")) throw new Error("Unauthorized");
    const subs = await supabaseAdmin
      .from("submissions")
      .select("id, referrer_id, platform, url, tickets, status, created_at, referrers(email)")
      .order("created_at", { ascending: false });

    const rows = (subs.data ?? []).map((s: any) => ({
      email: s.referrers?.email ?? "",
      platform: s.platform,
      url: s.url ?? "",
      tickets: s.tickets ?? 0,
      status: s.status ?? "",
      created_at: s.created_at ?? "",
    }));

    const escape = (v: any) => {
      if (v == null) return "";
      const str = String(v);
      if (str.includes(",") || str.includes('\n') || str.includes('"')) {
        return '"' + str.replace(/"/g, '""') + '"';
      }
      return str;
    };

    const header = ["email", "platform", "url", "tickets", "status", "created_at"].join(",");
    const csv = [header]
      .concat(rows.map((r) => [r.email, r.platform, r.url, r.tickets, r.status, r.created_at].map(escape).join(",")))
      .join("\n");

    return { csv };
  });

export const getReferrerTickets = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ email: z.string().email().max(255) }).parse(input))
  .handler(async ({ data }) => {
    const email = data.email.toLowerCase().trim();
    const ref = await supabaseAdmin.from("referrers").select("id").eq("email", email).maybeSingle();
    if (!ref.data?.id) return { tickets: 0 };
    const refId = ref.data.id;

    const clicks = await supabaseAdmin.from("referral_clicks").select("id").eq("referrer_id", refId);
    const subs = await supabaseAdmin
      .from("submissions")
      .select("tickets, status")
      .eq("referrer_id", refId)
      .in("status", ["verified"]);

    const clickTickets = (clicks.data ?? []).length;
    const subTickets = (subs.data ?? []).reduce((a: number, s: any) => a + (s.tickets ?? 0), 0);
    return { tickets: clickTickets + subTickets };
  });

export const trackReferralClick = createServerFn({ method: "POST" })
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