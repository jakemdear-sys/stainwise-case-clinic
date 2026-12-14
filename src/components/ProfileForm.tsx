import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { PGY_YEARS, profileSchema, type Profile } from "@/lib/profile";
import { profileQuery } from "@/lib/queries";

export function ProfileForm({
  userId,
  initial,
  onSaved,
}: {
  userId: string;
  initial: Profile | null;
  onSaved?: () => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(initial?.displayName ?? "");
  const [year, setYear] = useState(initial ? String(initial.pgyYear) : "");
  const [error, setError] = useState("");

  const save = useMutation({
    mutationFn: async (profile: Profile) => {
      const { error: saveError } = await supabase.from("profiles").upsert({
        user_id: userId,
        display_name: profile.displayName,
        pgy_year: profile.pgyYear,
        updated_at: new Date().toISOString(),
      });
      if (saveError) throw new Error(saveError.message);
      return profile;
    },
    onSuccess: (profile) => {
      queryClient.setQueryData(profileQuery(userId).queryKey, profile);
      toast.success("Profile saved");
      onSaved?.();
    },
    onError: () => toast.error("Could not save your profile. Please try again."),
  });

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const parsed = profileSchema.safeParse({ displayName: name, pgyYear: Number(year) });
        if (!parsed.success) {
          setError(year === "" ? "Choose your PGY year" : (parsed.error.issues[0]?.message ?? "Check your details"));
          return;
        }
        setError("");
        save.mutate(parsed.data);
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="profile-name">Display name</Label>
        <Input
          id="profile-name"
          value={name}
          maxLength={80}
          autoComplete="name"
          placeholder="Dr. Dana Ortiz"
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="profile-year">Training year</Label>
        <Select value={year} onValueChange={setYear}>
          <SelectTrigger id="profile-year" className="w-full">
            <SelectValue placeholder="Choose your PGY year" />
          </SelectTrigger>
          <SelectContent>
            {PGY_YEARS.map((y) => (
              <SelectItem key={y} value={String(y)}>
                PGY-{y}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={save.isPending}>
        {save.isPending ? "Saving…" : "Save profile"}
      </Button>
    </form>
  );
}
