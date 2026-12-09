import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

function getAdminSigningSecret(): string {
  const secret = process.env.ADMIN_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new Error("Server admin signing secret is not configured");
  return secret;
}

async function signAdminToken(email: string): Promise<string> {
  const exp = Date.now() + 1000 * 60 * 60 * 12; // 12h
  const payload = btoa(JSON.stringify({ email, exp }));
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(getAdminSigningSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sigBuf = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  const sig = Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `${payload}.${sig}`;
}

async function verifyAdminToken(token: string): Promise<void> {
  const parts = token.split(".");
  if (parts.length !== 2) throw new Error("Unauthorized");
  const [payload, sigHex] = parts;
  if (!payload || !sigHex || !/^[0-9a-f]+$/i.test(sigHex) || sigHex.length % 2 !== 0) {
    throw new Error("Unauthorized");
  }
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(getAdminSigningSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const sigBytes = new Uint8Array(sigHex.match(/[\da-f]{2}/gi)!.map((h) => parseInt(h, 16)));
  const valid = await crypto.subtle.verify("HMAC", key, sigBytes, new TextEncoder().encode(payload));
  if (!valid) throw new Error("Unauthorized");
  const parsed = JSON.parse(atob(payload)) as { email?: string; exp?: number };
  if (!parsed.exp || Date.now() > parsed.exp) throw new Error("Session expired");
}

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
    const password = data.password;
    const configuredEmail = (process.env.ADMIN_EMAIL || "jagrit@zuup.dev").trim().toLowerCase();
    const configuredPassword = process.env.ADMIN_PASSWORD;
    if (!configuredPassword) {
      throw new Error("ADMIN_PASSWORD is not configured on the server");
    }
    const ok = email === configuredEmail && password === configuredPassword;
    if (!ok) throw new Error("Invalid credentials");
    return { token: await signAdminToken(email) };
  });

export const adminStats = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ token: z.string() }).parse(input),
  )
  .handler(async ({ data }) => {
    await verifyAdminToken(data.token);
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
    await verifyAdminToken(data.token);
    await supabaseAdmin.from("submissions").update({ status: data.status }).eq("id", data.id);
    return { ok: true };
  });

export const adminExportReferrersCSV = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ token: z.string() }).parse(input))
  .handler(async ({ data }) => {
    await verifyAdminToken(data.token);
    const referrers = await supabaseAdmin
      .from("referrers")
      .select("id, email, code, created_at")
      .order("created_at", { ascending: false });
    const clicks = await supabaseAdmin
      .from("referral_clicks")
      .select("referrer_id");
    const subs = await supabaseAdmin
      .from("submissions")
      .select("referrer_id, tickets, status")
      .order("created_at", { ascending: false });

    const clickCounts = new Map<string, number>();
    (clicks.data ?? []).forEach((c) => {
      clickCounts.set(c.referrer_id, (clickCounts.get(c.referrer_id) ?? 0) + 1);
    });

    const postTicketsByRef = new Map<string, number>();
    (subs.data ?? [])
      .filter((s) => s.status === "verified")
      .forEach((s) => {
        postTicketsByRef.set(s.referrer_id, (postTicketsByRef.get(s.referrer_id) ?? 0) + (s.tickets ?? 0));
      });

    const escape = (v: any) => {
      if (v == null) return "";
      const str = String(v);
      if (str.includes(",") || str.includes('\n') || str.includes('"')) {
        return '"' + str.replace(/"/g, '""') + '"';
      }
      return str;
    };

    const rows = (referrers.data ?? []).map((r) => {
      const directTickets = clickCounts.get(r.id) ?? 0;
      const postTickets = postTicketsByRef.get(r.id) ?? 0;
      const totalTickets = directTickets + postTickets;
      return {
        email: r.email,
        code: r.code,
        direct_link: `https://faraway.zuup.dev/r/${r.code}`,
        created_at: r.created_at,
        direct_tickets: directTickets,
        post_tickets: postTickets,
        total_tickets: totalTickets,
      };
    });

    const header = ["email", "code", "direct_link", "created_at", "direct_tickets", "post_tickets", "total_tickets"].join(",");
    const csv = [header]
      .concat(rows.map((r) => [r.email, r.code, r.direct_link, r.created_at, r.direct_tickets, r.post_tickets, r.total_tickets].map(escape).join(",")))
      .join("\n");

    return { csv };
  });

export const getReferrerTickets = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ email: z.string().email().max(255) }).parse(input))
  .handler(async ({ data }) => {
    const email = data.email.toLowerCase().trim();
    const ref = await supabaseAdmin.from("referrers").select("id").eq("email", email).maybeSingle();
    if (!ref.data?.id) return { tickets: 0, submissions: [], code: null };
    const refId = ref.data.id;

    const referrer = await supabaseAdmin
      .from("referrers")
      .select("code, created_at")
      .eq("id", refId)
      .maybeSingle();
    const clicks = await supabaseAdmin.from("referral_clicks").select("id").eq("referrer_id", refId);
    const subs = await supabaseAdmin
      .from("submissions")
      .select("id, platform, url, tickets, status, created_at")
      .eq("referrer_id", refId)
      .in("status", ["verified"]);

    const clickTickets = (clicks.data ?? []).length;
    const subTickets = (subs.data ?? []).reduce((a: number, s: any) => a + (s.tickets ?? 0), 0);
    const allSubs = await supabaseAdmin
      .from("submissions")
      .select("id, platform, url, tickets, status, created_at")
      .eq("referrer_id", refId)
      .order("created_at", { ascending: false });

    return {
      tickets: clickTickets + subTickets,
      code: referrer.data?.code ?? null,
      created_at: referrer.data?.created_at ?? null,
      submissions: allSubs.data ?? [],
    };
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