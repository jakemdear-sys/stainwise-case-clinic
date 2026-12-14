import { useRef, useState } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Lock, Plus, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { RouteError, RouteNotFound } from "@/components/RouteError";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { createImageUpload, deleteCase, lockAdmin, saveCase, unlockAdmin } from "@/lib/admin.functions";
import { IMAGE_BUCKET, type AdminCase } from "@/lib/case-types";
import { ANCILLARY, DIAGNOSES, HE40_KEY, STAINS, isTestKey } from "@/lib/game";
import { PATTERNS, PATTERN_LABELS, isPattern } from "@/lib/histology";
import { adminQuery, workstationQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin")({
  loader: ({ context }) => context.queryClient.ensureQueryData(adminQuery),
  head: () => ({
    meta: [
      { title: "Case Builder — SignOutDx" },
      { name: "description", content: "Create and edit SignOutDx cases, slides, readouts and answer keys." },
      { property: "og:title", content: "Case Builder — SignOutDx" },
      { property: "og:description", content: "Create and edit SignOutDx cases, slides, readouts and answer keys." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminPage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
const NEW = "new";

function AdminPage() {
  const { data } = useSuspenseQuery(adminQuery);
  return data.unlocked ? (
    <Builder cases={data.cases} previews={data.previews} />
  ) : (
    <Unlock configured={data.configured} />
  );
}

function Unlock({ configured }: { configured: boolean }) {
  const queryClient = useQueryClient();
  const unlock = useServerFn(unlockAdmin);
  const [password, setPassword] = useState("");
  const attempt = useMutation({
    mutationFn: (value: string) => unlock({ data: { password: value } }),
    onSuccess: async (res) => {
      if (!res.ok) {
        toast.error("That password isn't right.");
        return;
      }
      await queryClient.invalidateQueries({ queryKey: adminQuery.queryKey });
    },
    onError: () => toast.error("Could not check the password. Please try again."),
  });

  return (
    <main className="mx-auto w-full max-w-sm px-4 py-16">
      <Lock className="h-6 w-6 text-primary" aria-hidden="true" />
      <h1 className="mt-3 text-xl font-semibold tracking-tight">Case Builder is locked</h1>
      {configured ? (
        <form
          className="mt-5 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (password) attempt.mutate(password);
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="admin-password">Admin password</Label>
            <Input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <Button type="submit" className="w-full" disabled={!password || attempt.isPending}>
            {attempt.isPending ? "Checking…" : "Unlock"}
          </Button>
        </form>
      ) : (
        <p className="mt-2 text-sm text-warning">
          No admin password has been set yet, so the Case Builder can't be opened. Set one in the project's secrets
          under the name ADMIN_PASSWORD.
        </p>
      )}
    </main>
  );
}

function blankCase(sortOrder: number): AdminCase {
  return {
    id: null,
    title: "",
    vignette: "",
    sortOrder,
    pattern: null,
    lowPower: null,
    highPower: null,
    stainImages: {},
    readouts: {},
    imageCredit: "",
    diagnosis: DIAGNOSES[0],
    idealPanel: [],
    teachingNotes: "",
  };
}

function Builder({ cases, previews }: { cases: AdminCase[]; previews: Record<string, string> }) {
  const queryClient = useQueryClient();
  const lock = useServerFn(lockAdmin);
  const [selected, setSelected] = useState<string>(cases[0]?.id ?? NEW);
  const [draftRun, setDraftRun] = useState(0);
  const current = cases.find((c) => c.id === selected);
  const nextSort = Math.max(0, ...cases.map((c) => c.sortOrder)) + 10;

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: adminQuery.queryKey }),
      queryClient.invalidateQueries({ queryKey: workstationQuery.queryKey }),
    ]);
  };
  const lockNow = useMutation({
    mutationFn: () => lock(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminQuery.queryKey }),
  });

  return (
    <main className="grid flex-1 items-start gap-3 p-3 lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="rounded-lg border border-border bg-card p-3.5">
        <h1 className="text-sm font-semibold">Case Builder</h1>
        <p className="mt-1 text-xs text-muted-foreground">Changes go live for residents as soon as you save.</p>
        <Button
          className="mt-3 w-full"
          variant={selected === NEW ? "default" : "secondary"}
          onClick={() => {
            setSelected(NEW);
            setDraftRun((n) => n + 1);
          }}
        >
          <Plus /> New case
        </Button>
        <ul className="mt-3 space-y-1">
          {cases.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => c.id && setSelected(c.id)}
                aria-current={c.id === selected ? "true" : undefined}
                className={cn(
                  "w-full rounded-md border px-2.5 py-2 text-left",
                  c.id === selected ? "border-primary bg-primary/10" : "border-transparent hover:bg-accent",
                )}
              >
                <span className="block truncate text-sm">{c.title}</span>
                <span className="block truncate text-xs text-muted-foreground">{c.diagnosis}</span>
              </button>
            </li>
          ))}
        </ul>
        <Button className="mt-4 w-full" variant="outline" size="sm" onClick={() => lockNow.mutate()}>
          <Lock /> Lock Case Builder
        </Button>
      </aside>

      <Editor
        key={current ? selected : `${NEW}:${draftRun}`}
        initial={current ?? blankCase(nextSort)}
        previews={previews}
        onSaved={async (id) => {
          await refresh();
          setSelected(id);
        }}
        onDeleted={async () => {
          await refresh();
          setSelected(cases.find((c) => c.id !== selected)?.id ?? NEW);
        }}
      />
    </main>
  );
}

function ImageField({
  label,
  path,
  preview,
  onChange,
  onLocalPreview,
}: {
  label: string;
  path: string | null;
  preview: string | undefined;
  onChange: (path: string | null) => void;
  onLocalPreview: (path: string, url: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const slot = useServerFn(createImageUpload);
  const [busy, setBusy] = useState(false);

  const upload = async (file: File) => {
    const ext = file.type === "image/png" ? "png" : file.type === "image/jpeg" ? "jpg" : null;
    if (!ext) {
      toast.error("Use a PNG or JPG image.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error("That image is larger than 20 MB.");
      return;
    }
    setBusy(true);
    try {
      const { path: newPath, token } = await slot({ data: { ext } });
      const { error } = await supabase.storage
        .from(IMAGE_BUCKET)
        .uploadToSignedUrl(newPath, token, file, { contentType: file.type });
      if (error) throw new Error(error.message);
      onLocalPreview(newPath, URL.createObjectURL(file));
      onChange(newPath);
    } catch {
      toast.error(`The ${label} image could not be uploaded.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex items-center gap-2">
      {path && preview ? (
        <img src={preview} alt="" className="h-10 w-14 shrink-0 rounded border border-border object-cover" />
      ) : (
        <div className="h-10 w-14 shrink-0 rounded border border-dashed border-border" />
      )}
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg"
        className="sr-only"
        aria-label={`${label} image file`}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void upload(file);
        }}
      />
      <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => input.current?.click()}>
        <Upload /> {busy ? "Uploading…" : path ? "Replace" : "Upload"}
      </Button>
      {path && (
        <Button type="button" size="sm" variant="ghost" onClick={() => onChange(null)}>
          Remove
        </Button>
      )}
    </div>
  );
}

const TEST_ROWS = [
  ...STAINS.map((s) => ({ ...s, image: true })),
  ...ANCILLARY.map((a) => ({ ...a, image: false })),
];
const block = "rounded-lg border border-border bg-card p-4";
const blockTitle = "mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground";

function Editor({
  initial,
  previews,
  onSaved,
  onDeleted,
}: {
  initial: AdminCase;
  previews: Record<string, string>;
  onSaved: (id: string) => Promise<void>;
  onDeleted: () => Promise<void>;
}) {
  const [draft, setDraft] = useState<AdminCase>(initial);
  const [local, setLocal] = useState<Record<string, string>>({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  const save = useServerFn(saveCase);
  const remove = useServerFn(deleteCase);
  const set = <K extends keyof AdminCase>(key: K, value: AdminCase[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const previewOf = (path: string | null | undefined) => (path ? (local[path] ?? previews[path]) : undefined);
  const addLocal = (path: string, url: string) => setLocal((l) => ({ ...l, [path]: url }));

  const saving = useMutation({
    mutationFn: () =>
      save({
        data: {
          ...draft,
          idealPanel: draft.idealPanel.filter(isTestKey),
        },
      }),
    onSuccess: async (res) => {
      toast.success("Case saved");
      await onSaved(res.id);
    },
    onError: () => toast.error("The case could not be saved. Check the title and vignette, then try again."),
  });
  const deleting = useMutation({
    mutationFn: (id: string) => remove({ data: { id } }),
    onSuccess: async () => {
      toast.success("Case deleted");
      await onDeleted();
    },
    onError: () => toast.error("The case could not be deleted."),
  });

  const setStainImage = (key: string, path: string | null) => {
    const next = { ...draft.stainImages };
    if (path) next[key] = path;
    else delete next[key];
    set("stainImages", next);
  };
  const setReadout = (key: string, text: string) => set("readouts", { ...draft.readouts, [key]: text });
  const togglePanel = (key: string, on: boolean) =>
    set("idealPanel", on ? [...draft.idealPanel.filter((k) => k !== key), key] : draft.idealPanel.filter((k) => k !== key));

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!draft.title.trim() || !draft.vignette.trim()) {
          toast.error("Add a case title and a clinical vignette first.");
          return;
        }
        saving.mutate();
      }}
    >
      <section className={block}>
        <h2 className={blockTitle}>{draft.id ? "Edit case" : "New case"}</h2>
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_120px]">
          <div className="space-y-1.5">
            <Label htmlFor="case-title">Case title (shown to residents — don't give away the diagnosis)</Label>
            <Input id="case-title" value={draft.title} maxLength={200} onChange={(e) => set("title", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="case-order">List position</Label>
            <Input
              id="case-order"
              type="number"
              min={0}
              value={draft.sortOrder}
              onChange={(e) => set("sortOrder", Math.max(0, Math.round(Number(e.target.value) || 0)))}
            />
          </div>
        </div>
        <div className="mt-3 space-y-1.5">
          <Label htmlFor="case-vignette">Clinical vignette</Label>
          <Textarea
            id="case-vignette"
            rows={4}
            value={draft.vignette}
            onChange={(e) => set("vignette", e.target.value)}
          />
        </div>
      </section>

      <section className={block}>
        <h2 className={blockTitle}>H&amp;E slides</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <p className="text-sm font-medium">Low-Power H&amp;E (4x)</p>
            <ImageField
              label="Low-Power H&E"
              path={draft.lowPower}
              preview={previewOf(draft.lowPower)}
              onChange={(p) => set("lowPower", p)}
              onLocalPreview={addLocal}
            />
          </div>
          <div className="space-y-1.5">
            <p className="text-sm font-medium">High-Power H&amp;E (40x)</p>
            <ImageField
              label="High-Power H&E"
              path={draft.highPower}
              preview={previewOf(draft.highPower)}
              onChange={(p) => set("highPower", p)}
              onLocalPreview={addLocal}
            />
          </div>
        </div>
        <div className="mt-3 space-y-1.5">
          <Label htmlFor="readout-he40">High-power description (shown free when the resident examines 40x)</Label>
          <Textarea
            id="readout-he40"
            rows={2}
            value={draft.readouts[HE40_KEY] ?? ""}
            onChange={(e) => setReadout(HE40_KEY, e.target.value)}
          />
        </div>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="case-credit">Image credit / license</Label>
            <Input
              id="case-credit"
              value={draft.imageCredit}
              maxLength={600}
              onChange={(e) => set("imageCredit", e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="case-pattern">Placeholder graphic (used only when no H&amp;E is uploaded)</Label>
            <Select
              value={draft.pattern ?? "none"}
              onValueChange={(v) => set("pattern", isPattern(v) ? v : null)}
            >
              <SelectTrigger id="case-pattern" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                {PATTERNS.map((p) => (
                  <SelectItem key={p} value={p}>
                    {PATTERN_LABELS[p]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </section>

      <section className={block}>
        <h2 className={blockTitle}>Tests: readouts, stain images and Ideal Minimum Panel</h2>
        <ul className="divide-y divide-border">
          {TEST_ROWS.map((t) => (
            <li key={t.key} className="grid gap-2 py-3 md:grid-cols-[150px_minmax(0,1fr)_230px]">
              <div>
                <p className="text-sm font-medium">{t.label}</p>
                <label className="mt-1.5 flex items-center gap-2 text-xs text-muted-foreground">
                  <Checkbox
                    checked={draft.idealPanel.includes(t.key)}
                    onCheckedChange={(v) => togglePanel(t.key, v === true)}
                  />
                  In ideal panel
                </label>
              </div>
              <Textarea
                aria-label={`${t.label} readout`}
                rows={2}
                placeholder="Expected readout text"
                value={draft.readouts[t.key] ?? ""}
                onChange={(e) => setReadout(t.key, e.target.value)}
              />
              {t.image ? (
                <ImageField
                  label={t.label}
                  path={draft.stainImages[t.key] ?? null}
                  preview={previewOf(draft.stainImages[t.key])}
                  onChange={(p) => setStainImage(t.key, p)}
                  onLocalPreview={addLocal}
                />
              ) : (
                <p className="self-center text-xs text-muted-foreground">Text report only</p>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className={block}>
        <h2 className={blockTitle}>Answer key (never shown before sign-out)</h2>
        <div className="space-y-1.5">
          <Label htmlFor="case-diagnosis">Correct diagnosis</Label>
          <Select
            value={draft.diagnosis}
            onValueChange={(v) => set("diagnosis", DIAGNOSES.find((d) => d === v) ?? draft.diagnosis)}
          >
            <SelectTrigger id="case-diagnosis" className="w-full sm:w-80">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DIAGNOSES.map((d) => (
                <SelectItem key={d} value={d}>
                  {d}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="mt-3 space-y-1.5">
          <Label htmlFor="case-notes">Teaching notes for the AI attending</Label>
          <Textarea
            id="case-notes"
            rows={4}
            value={draft.teachingNotes}
            onChange={(e) => set("teachingNotes", e.target.value)}
          />
        </div>
      </section>

      <div className="sticky bottom-0 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card p-3">
        <Button type="submit" disabled={saving.isPending}>
          {saving.isPending ? "Saving…" : "Save case"}
        </Button>
        {draft.id &&
          (confirmDelete ? (
            <>
              <Button
                type="button"
                variant="destructive"
                disabled={deleting.isPending}
                onClick={() => draft.id && deleting.mutate(draft.id)}
              >
                <Trash2 /> Yes, delete this case
              </Button>
              <Button type="button" variant="ghost" onClick={() => setConfirmDelete(false)}>
                Cancel
              </Button>
            </>
          ) : (
            <Button type="button" variant="outline" className="ml-auto" onClick={() => setConfirmDelete(true)}>
              <Trash2 /> Delete case
            </Button>
          ))}
      </div>
    </form>
  );
}
