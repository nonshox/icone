"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { toast } from "sonner";

import { useT } from "@/lib/i18n/use-t";

/** The one sign-out implementation used by the profile menu. */
export function useSignOut() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const t = useT();
  const [pending, setPending] = useState(false);

  const signOut = useCallback(async () => {
    setPending(true);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("logout failed");
      queryClient.clear();
      toast.success(t("auth.signOutDone"));
      router.replace("/");
      router.refresh();
    } catch {
      toast.error(t("auth.signOutFailed"));
      setPending(false);
    }
  }, [queryClient, router, t]);

  return { signOut, pending };
}
