import { createFileRoute, Link } from "@tanstack/react-router";
import { Gauge, Microscope, Stethoscope } from "lucide-react";
import { Brand } from "@/components/Brand";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SignOutDx — Hematopathology Sign-Out Simulator" },
      {
        name: "description",
        content:
          "A sign-out simulator for pathology residents: read the slide, order only the stains you need, and get an attending debrief.",
      },
      { property: "og:title", content: "SignOutDx — Hematopathology Sign-Out Simulator" },
      {
        property: "og:description",
        content: "Read the slide, order only the stains you need, and get an attending debrief.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const POINTS = [
  {
    icon: Microscope,
    title: "Virtual microscope",
    text: "Zoom and pan low- and high-power H&E, then unlock each stain you order as its own view.",
  },
  {
    icon: Gauge,
    title: "100-point lab budget",
    text: "Stains cost 15 points, flow cytometry and FISH cost 25. Every unnecessary order shows on your score.",
  },
  {
    icon: Stethoscope,
    title: "Attending debrief",
    text: "Sign out the case and get accuracy, stewardship and teaching pearls tailored to your workup.",
  },
];

function Index() {
  const { user } = useAuth();
  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex items-center justify-between border-b border-border px-5 py-3">
        <Brand />
        <Link
          to={user ? "/workstation" : "/auth"}
          className="rounded-md border border-border px-3 py-1.5 text-sm text-foreground hover:bg-accent"
        >
          {user ? "Open workstation" : "Sign in"}
        </Link>
      </header>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-5 py-16">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">
          Lymph node sign-out · small B-cell differential
        </p>
        <h1 className="mt-4 max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
          Make the diagnosis. Spend the lab budget like it's yours.
        </h1>
        <p className="mt-5 max-w-2xl text-lg text-muted-foreground">
          SignOutDx puts pathology residents at a digital workstation with a slide, a clinical vignette and 100 points
          of testing. Order what you need, sign out the case, and hear what the attending thinks.
        </p>
        <div className="mt-8">
          <Link
            to={user ? "/workstation" : "/auth"}
            className="inline-flex items-center rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            {user ? "Open the workstation" : "Sign in to start"}
          </Link>
        </div>
        <ul className="mt-14 grid gap-4 sm:grid-cols-3">
          {POINTS.map((p) => (
            <li key={p.title} className="rounded-lg border border-border bg-card p-5">
              <p.icon className="h-5 w-5 text-success" aria-hidden="true" />
              <h2 className="mt-3 text-sm font-semibold">{p.title}</h2>
              <p className="mt-1.5 text-sm text-muted-foreground">{p.text}</p>
            </li>
          ))}
        </ul>
      </main>
      <footer className="border-t border-border px-5 py-4 text-xs text-muted-foreground">
        For education only. Not for clinical diagnosis.
      </footer>
    </div>
  );
}
