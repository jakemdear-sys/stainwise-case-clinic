import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getAdminData } from "./admin.functions";
import { getWorkstation } from "./cases.functions";
import type { Profile } from "./profile";

export const workstationQuery = queryOptions({
  queryKey: ["workstation"],
  queryFn: () => getWorkstation(),
});

export const adminQuery = queryOptions({
  queryKey: ["admin"],
  queryFn: () => getAdminData(),
});

export const profileQuery = (userId: string) =>
  queryOptions({
    queryKey: ["profile", userId],
    queryFn: async (): Promise<Profile | null> => {
      const { data, error } = await supabase
        .from("profiles")
        .select("display_name, pgy_year")
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw new Error("Could not load your profile");
      return data ? { displayName: data.display_name, pgyYear: data.pgy_year } : null;
    },
  });
