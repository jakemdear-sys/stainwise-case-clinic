import { CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Debrief } from "@/lib/case-types";
import { START_BUDGET, testLabel } from "@/lib/game";
import { cn } from "@/lib/utils";

function Chip({ tone, children }: { tone: "good" | "warn" | "bad"; children: React.ReactNode }) {
  return (
    <li
      className={cn(
        "rounded border px-2 py-0.5 font-mono text-xs",
        tone === "good" && "border-success/50 bg-success/10 text-success",
        tone === "warn" && "border-warning/60 bg-warning/10 text-warning",
        tone === "bad" && "border-destructive/60 bg-destructive/10 text-destructive",
      )}
    >
      {children}
    </li>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-md border border-border bg-background px-3 py-2">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="font-mono text-2xl font-medium tabular-nums">{value}</p>
      <p className="text-xs text-muted-foreground">{sub}</p>
    </div>
  );
}

export function DebriefDialog({
  debrief,
  caseTitle,
  open,
  onOpenChange,
  onNext,
}: {
  debrief: Debrief;
  caseTitle: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onNext: () => void;
}) {
  const { score } = debrief;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Attending debrief</DialogTitle>
          <DialogDescription>{caseTitle}</DialogDescription>
        </DialogHeader>

        <section aria-labelledby="debrief-accuracy" className="space-y-2">
          <h3 id="debrief-accuracy" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Diagnostic accuracy
          </h3>
          <div
            className={cn(
              "flex items-start gap-3 rounded-md border px-3 py-2.5",
              debrief.correct ? "border-success/50 bg-success/10" : "border-destructive/60 bg-destructive/10",
            )}
          >
            {debrief.correct ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden="true" />
            ) : (
              <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" aria-hidden="true" />
            )}
            <div className="min-w-0 text-sm">
              <p className={cn("font-semibold", debrief.correct ? "text-success" : "text-destructive")}>
                {debrief.correct ? "Correct" : "Incorrect"}
              </p>
              <p className="text-muted-foreground">
                You signed out: <span className="text-foreground">{debrief.submitted}</span>
              </p>
              {!debrief.correct && (
                <p className="text-muted-foreground">
                  Correct diagnosis: <span className="text-foreground">{debrief.answer}</span>
                </p>
              )}
            </div>
          </div>
        </section>

        <section aria-labelledby="debrief-stewardship" className="space-y-3">
          <h3 id="debrief-stewardship" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Stewardship efficiency score
          </h3>
          <div className="grid grid-cols-3 gap-2">
            <Stat label="Efficiency" value={`${score.efficiency}`} sub="out of 100" />
            <Stat label="Budget left" value={`${score.remainingBudget}`} sub={`of ${START_BUDGET} points`} />
            <Stat label="Case score" value={`${score.total}`} sub={`best ${debrief.result.bestScore}`} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="mb-1.5 text-xs text-muted-foreground">You ordered</p>
              {debrief.ordered.length === 0 ? (
                <p className="text-sm text-muted-foreground">No tests — morphology only.</p>
              ) : (
                <ul className="flex flex-wrap gap-1.5">
                  {debrief.ordered.map((k) => (
                    <Chip key={k} tone={score.wasted.includes(k) ? "warn" : "good"}>
                      {testLabel(k)}
                      {score.wasted.includes(k) ? " · redundant" : ""}
                    </Chip>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <p className="mb-1.5 text-xs text-muted-foreground">Ideal Minimum Panel</p>
              <ul className="flex flex-wrap gap-1.5">
                {debrief.idealPanel.map((k) => (
                  <Chip key={k} tone={score.missing.includes(k) ? "bad" : "good"}>
                    {testLabel(k)}
                    {score.missing.includes(k) ? " · not ordered" : ""}
                  </Chip>
                ))}
              </ul>
            </div>
          </div>
          {debrief.comment && <p className="text-sm">{debrief.comment}</p>}
        </section>

        <section aria-labelledby="debrief-pearls" className="space-y-2">
          <h3 id="debrief-pearls" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Attending teaching pearls
          </h3>
          <ul className="list-disc space-y-1.5 pl-5 text-sm marker:text-primary">
            {debrief.pearls.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
          {!debrief.fromAi && (
            <p className="text-xs text-warning">
              The AI attending couldn't be reached, so these are the case's stored teaching notes.
            </p>
          )}
        </section>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Review the slide
          </Button>
          <Button onClick={onNext}>Next Case</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
