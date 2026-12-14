import { useState } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check, CheckCircle2, CircleDashed, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { DebriefDialog } from "@/components/DebriefDialog";
import { MicroscopeViewer, type ViewerTab } from "@/components/MicroscopeViewer";
import { RouteError, RouteNotFound } from "@/components/RouteError";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { CaseResult, Debrief, PlayCase } from "@/lib/case-types";
import { signOutCase } from "@/lib/cases.functions";
import {
  ANCILLARY,
  ANCILLARY_COST,
  DIAGNOSES,
  HE40_KEY,
  STAIN_COST,
  STAINS,
  START_BUDGET,
  canOrder,
  remainingBudget,
  testCost,
  testLabel,
  type Diagnosis,
  type TestKey,
} from "@/lib/game";
import { workstationQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/workstation")({
  validateSearch: (s: Record<string, unknown>): { case?: string } => {
    const c = s["case"];
    return typeof c === "string" ? { case: c } : {};
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(workstationQuery),
  head: () => ({
    meta: [
      { title: "Workstation — SignOutDx" },
      { name: "description", content: "Work up and sign out lymph node cases on the SignOutDx workstation." },
      { property: "og:title", content: "Workstation — SignOutDx" },
      { property: "og:description", content: "Work up and sign out lymph node cases on the SignOutDx workstation." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Workstation,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function Workstation() {
  const { data } = useSuspenseQuery(workstationQuery);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [run, setRun] = useState(0);

  const current = data.cases.find((c) => c.id === search.case) ?? data.cases[0];
  if (!current) {
    return (
      <main className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="text-xl font-semibold">No cases yet</h1>
        <p className="mt-2 text-sm text-muted-foreground">Add a case in the Admin / Case Builder tab to start playing.</p>
      </main>
    );
  }
  const open = (id: string) => {
    setRun((n) => n + 1);
    void navigate({ to: ".", search: { case: id } });
  };
  const next = data.cases[(data.cases.indexOf(current) + 1) % data.cases.length] ?? current;

  return (
    <CaseSession
      key={`${current.id}:${run}`}
      current={current}
      cases={data.cases}
      results={data.results}
      onOpen={open}
      onNext={() => open(next.id)}
    />
  );
}

const panel = "rounded-lg border border-border bg-card p-3.5";
const panelTitle = "mb-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground";

function BudgetGauge({ budget }: { budget: number }) {
  const tone = budget > 50 ? "ok" : budget > 25 ? "warn" : "low";
  return (
    <section aria-labelledby="budget-title" className={panel}>
      <h2 id="budget-title" className={panelTitle}>
        Lab budget
      </h2>
      <div className="flex items-baseline gap-1.5">
        <span
          data-testid="budget-value"
          className={cn(
            "font-mono text-4xl font-medium tabular-nums",
            tone === "ok" && "text-success",
            tone === "warn" && "text-warning",
            tone === "low" && "text-destructive",
          )}
        >
          {budget}
        </span>
        <span className="text-sm text-muted-foreground">/ {START_BUDGET} pts</span>
      </div>
      <div
        role="meter"
        aria-label="Lab budget remaining"
        aria-valuemin={0}
        aria-valuemax={START_BUDGET}
        aria-valuenow={budget}
        className="mt-2 h-2 overflow-hidden rounded-full bg-muted"
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-300",
            tone === "ok" && "bg-success",
            tone === "warn" && "bg-warning",
            tone === "low" && "bg-destructive",
          )}
          style={{ width: `${(budget / START_BUDGET) * 100}%` }}
        />
      </div>
      <p
        className={cn(
          "mt-2 text-xs",
          tone === "ok" && "text-muted-foreground",
          tone === "warn" && "text-warning",
          tone === "low" && "text-destructive",
        )}
      >
        {tone === "ok"
          ? `Stains ${STAIN_COST} pts · Flow / FISH ${ANCILLARY_COST} pts`
          : budget < STAIN_COST
            ? "Budget exhausted. Sign out with what you have."
            : tone === "warn"
              ? "Half the budget is gone. Order deliberately."
              : "Budget nearly spent."}
      </p>
    </section>
  );
}

function OrderButton({
  label,
  cost,
  done,
  disabled,
  onClick,
  wide,
}: {
  label: string;
  cost: number;
  done: boolean;
  disabled: boolean;
  onClick: () => void;
  wide?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={done}
      disabled={done || disabled}
      onClick={onClick}
      className={cn(
        "flex min-h-11 items-center justify-between gap-1.5 rounded-md border px-2.5 py-1.5 text-left text-sm transition-colors",
        wide && "col-span-full",
        done
          ? "border-success/60 bg-success/10 text-success"
          : "border-border bg-secondary text-foreground hover:border-primary hover:bg-accent disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:border-border disabled:hover:bg-secondary",
      )}
    >
      <span className="min-w-0 leading-tight">{label}</span>
      {done ? (
        <Check className="h-4 w-4 shrink-0" aria-label="ordered" />
      ) : (
        <span className="shrink-0 font-mono text-xs text-muted-foreground">{cost === 0 ? "free" : `−${cost}`}</span>
      )}
    </button>
  );
}

function CaseSession({
  current,
  cases,
  results,
  onOpen,
  onNext,
}: {
  current: PlayCase;
  cases: PlayCase[];
  results: Record<string, CaseResult>;
  onOpen: (id: string) => void;
  onNext: () => void;
}) {
  const [ordered, setOrdered] = useState<TestKey[]>([]);
  const [he40, setHe40] = useState(false);
  const [active, setActive] = useState("he4");
  const [diagnosis, setDiagnosis] = useState<Diagnosis | "">("");
  const [debrief, setDebrief] = useState<Debrief | null>(null);
  const [debriefOpen, setDebriefOpen] = useState(false);
  const queryClient = useQueryClient();
  const submit = useServerFn(signOutCase);

  const signOut = useMutation({
    mutationFn: (dx: Diagnosis) => submit({ data: { caseId: current.id, diagnosis: dx, ordered } }),
    onSuccess: (result) => {
      setDebrief(result);
      setDebriefOpen(true);
      queryClient.setQueryData(workstationQuery.queryKey, (old) =>
        old ? { ...old, results: { ...old.results, [current.id]: result.result } } : old,
      );
    },
    onError: () => toast.error("The case could not be signed out. Please try again."),
  });

  const budget = remainingBudget(ordered);
  const locked = debrief !== null || signOut.isPending;
  // Placeholder stain graphics are only for starter cases without uploaded slides.
  const usePlaceholder = current.pattern !== null && !current.lowPower;
  const hasStainView = (key: string) => Boolean(current.stainImages[key]) || usePlaceholder;

  const tabs: ViewerTab[] = [
    { key: "he4", label: "H&E 4x", kind: "he", baseMag: 4, src: current.lowPower, pattern: usePlaceholder ? current.pattern : null, view: "he4" },
  ];
  if (he40) {
    tabs.push({ key: "he40", label: "H&E 40x", kind: "he", baseMag: 40, src: current.highPower, pattern: usePlaceholder ? current.pattern : null, view: "he40" });
  }
  for (const s of STAINS) {
    if (ordered.includes(s.key) && hasStainView(s.key)) {
      tabs.push({ key: s.key, label: s.label, kind: "ihc", baseMag: 4, src: current.stainImages[s.key] ?? null, pattern: usePlaceholder ? current.pattern : null, view: s.key });
    }
  }

  const order = (key: TestKey) => {
    if (locked || !canOrder(ordered, key)) return;
    setOrdered([...ordered, key]);
    if (hasStainView(key) && STAINS.some((s) => s.key === key)) setActive(key);
  };

  const reports = [...ordered].reverse();

  return (
    <main className="grid flex-1 items-start gap-3 p-3 lg:grid-cols-[280px_minmax(0,1fr)_350px]">
      {/* Left: clinical & case tray */}
      <div className="space-y-3">
        <section aria-labelledby="tray-title" className={panel}>
          <h2 id="tray-title" className={panelTitle}>
            Case tray
          </h2>
          <ul className="space-y-1.5">
            {cases.map((c) => {
              const r = results[c.id];
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => onOpen(c.id)}
                    aria-current={c.id === current.id ? "true" : undefined}
                    className={cn(
                      "grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md border px-2.5 py-2 text-left transition-colors",
                      c.id === current.id
                        ? "border-primary bg-primary/10"
                        : "border-transparent hover:border-border hover:bg-accent",
                    )}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm">{c.title}</span>
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        {r?.everCorrect ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                            <span className="text-success">Solved</span>
                          </>
                        ) : r ? (
                          <>
                            <CircleDashed className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
                            <span className="text-warning">Attempted</span>
                          </>
                        ) : (
                          "Not started"
                        )}
                      </span>
                    </span>
                    <span className="text-right font-mono text-xs text-muted-foreground">
                      {r ? (
                        <>
                          best <span className="text-sm text-foreground">{r.bestScore}</span>
                        </>
                      ) : (
                        "—"
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section aria-labelledby="vignette-title" className={panel}>
          <h2 id="vignette-title" className={panelTitle}>
            Clinical vignette
          </h2>
          <p className="text-sm font-medium">{current.title}</p>
          <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-foreground/85">{current.vignette}</p>
        </section>

        <BudgetGauge budget={budget} />
      </div>

      {/* Center: virtual microscope */}
      <section aria-label="Virtual microscope" className={cn(panel, "min-w-0")}>
        <MicroscopeViewer tabs={tabs} active={active} onActiveChange={setActive} credit={current.imageCredit} />
      </section>

      {/* Right: workup & sign-out console */}
      <div className="space-y-3">
        <section aria-labelledby="workup-title" className={panel}>
          <h2 id="workup-title" className={panelTitle}>
            Workup
          </h2>
          <div className="grid">
            <OrderButton
              label="Examine High-Power H&E (40x)"
              cost={0}
              done={he40}
              disabled={locked}
              onClick={() => {
                setHe40(true);
                setActive("he40");
              }}
            />
          </div>

          <h3 className="mb-1.5 mt-4 text-xs text-muted-foreground">IHC stains · {STAIN_COST} pts each</h3>
          <div className="grid grid-cols-3 gap-1.5">
            {STAINS.map((s) => (
              <OrderButton
                key={s.key}
                label={s.label}
                cost={STAIN_COST}
                done={ordered.includes(s.key)}
                disabled={locked || !canOrder(ordered, s.key)}
                onClick={() => order(s.key)}
                wide={s.key === "KL_ISH"}
              />
            ))}
          </div>

          <h3 className="mb-1.5 mt-4 text-xs text-muted-foreground">Flow cytometry / FISH · {ANCILLARY_COST} pts each</h3>
          <div className="grid gap-1.5">
            {ANCILLARY.map((a) => (
              <OrderButton
                key={a.key}
                label={a.label}
                cost={ANCILLARY_COST}
                done={ordered.includes(a.key)}
                disabled={locked || !canOrder(ordered, a.key)}
                onClick={() => order(a.key)}
              />
            ))}
          </div>
        </section>

        <section aria-labelledby="signout-title" className={cn(panel, "border-primary/40")}>
          <h2 id="signout-title" className={panelTitle}>
            Submit final diagnosis
          </h2>
          {debrief ? (
            <div className="space-y-2">
              <p className="text-sm">
                Signed out as <span className="font-medium">{debrief.submitted}</span> ·{" "}
                <span className={debrief.correct ? "text-success" : "text-destructive"}>
                  {debrief.correct ? "Correct" : "Incorrect"}
                </span>
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="secondary" onClick={() => setDebriefOpen(true)}>
                  View debrief
                </Button>
                <Button variant="outline" onClick={() => onOpen(current.id)}>
                  <RotateCcw /> Replay case
                </Button>
              </div>
              <Button className="w-full" onClick={onNext}>
                Next Case
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              <Select
                value={diagnosis}
                onValueChange={(v) => setDiagnosis(DIAGNOSES.find((d) => d === v) ?? "")}
                disabled={signOut.isPending}
              >
                <SelectTrigger aria-label="Final diagnosis" className="w-full">
                  <SelectValue placeholder="Select a diagnosis" />
                </SelectTrigger>
                <SelectContent>
                  {DIAGNOSES.map((d) => (
                    <SelectItem key={d} value={d}>
                      {d}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                className="w-full"
                disabled={diagnosis === "" || signOut.isPending}
                onClick={() => diagnosis !== "" && signOut.mutate(diagnosis)}
              >
                {signOut.isPending ? "Attending is reviewing…" : "Sign Out Case"}
              </Button>
            </div>
          )}
        </section>

        <section aria-labelledby="reports-title" className={panel}>
          <h2 id="reports-title" className={panelTitle}>
            Reports
          </h2>
          {!he40 && reports.length === 0 ? (
            <p className="text-sm text-muted-foreground">Results appear here as you examine and order tests.</p>
          ) : (
            <ul className="space-y-2">
              {reports.map((key) => (
                <li key={key} className="rounded-md border border-border bg-background p-2.5">
                  <p className="flex items-center justify-between font-mono text-xs text-success">
                    {testLabel(key)}
                    <span className="text-muted-foreground">−{testCost(key)} pts</span>
                  </p>
                  <p className="mt-1 whitespace-pre-line text-sm leading-relaxed">
                    {current.readouts[key] ?? "No readout was recorded for this test."}
                  </p>
                </li>
              ))}
              {he40 && (
                <li className="rounded-md border border-border bg-background p-2.5">
                  <p className="font-mono text-xs text-primary">{testLabel(HE40_KEY)}</p>
                  <p className="mt-1 whitespace-pre-line text-sm leading-relaxed">
                    {current.readouts[HE40_KEY] ?? "No high-power description was recorded for this case."}
                  </p>
                </li>
              )}
            </ul>
          )}
        </section>
      </div>

      {debrief && (
        <DebriefDialog
          debrief={debrief}
          caseTitle={current.title}
          open={debriefOpen}
          onOpenChange={setDebriefOpen}
          onNext={onNext}
        />
      )}
    </main>
  );
}
