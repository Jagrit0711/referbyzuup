import { Outlet, Link, createRootRoute, HeadContent, Scripts } from "@tanstack/react-router";
import { useEffect } from "react";

import appCss from "../styles.css?url";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Zuup Refer — Beta" },
      { name: "description", content: "Refer friends and track your impact." },
      { name: "author", content: "Jagrit Zuup" },
      { property: "og:title", content: "Zuup Refer — Beta" },
      { property: "og:description", content: "Refer friends and track your impact." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:site", content: "@Lovable" },
      { name: "twitter:title", content: "Zuup Refer — Beta" },
      { name: "twitter:description", content: "Refer friends and track your impact." },
      { property: "og:image", content: "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/7b08a003-95c3-47a7-8181-ca1317f9edfd/id-preview-a8ad7f86--95bc8ca6-45f9-4935-a8f3-6945875d4a39.lovable.app-1777916904019.png" },
      { name: "twitter:image", content: "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/7b08a003-95c3-47a7-8181-ca1317f9edfd/id-preview-a8ad7f86--95bc8ca6-45f9-4935-a8f3-6945875d4a39.lovable.app-1777916904019.png" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/zuup-logo.png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  useEffect(() => {
    // eslint-disable-next-line no-console
    console.log(
      "%cmade by jagrit zuup",
      "background:#ff3366;color:white;padding:6px 12px;border-radius:6px;font-weight:bold;font-size:14px;",
    );
  }, []);
  return (
    <main className="min-h-screen bg-[#08090d] px-6 py-16 text-white sm:px-10">
      <div className="mx-auto flex min-h-[70vh] max-w-3xl items-center">
        <section className="w-full rounded-[2rem] border border-[#ff3d7f]/35 bg-[radial-gradient(circle_at_12%_0%,rgba(255,61,127,.18),transparent_42%),#11131b] p-8 shadow-[0_24px_90px_rgba(0,0,0,.45)] sm:p-14">
          <p className="text-xs font-bold uppercase tracking-[.24em] text-[#ff8eb5]">Zuup Refer</p>
          <h1 className="mt-5 max-w-xl text-4xl font-semibold tracking-[-.04em] sm:text-6xl">We’re rebuilding this service.</h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-white/65 sm:text-lg">Referral links are paused while we move the experience into the current Zuup identity and privacy system. No referral records are being deleted.</p>
          <a href="https://zuup.dev/services" className="mt-8 inline-flex rounded-xl bg-[#ff3d7f] px-5 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5">Explore Zuup services</a>
        </section>
      </div>
    </main>
  );
}

