"use client";

import { Loader2, LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";

import { T } from "@/components/i18n/t";
import { Button } from "@/components/ui/button";
import { message } from "@/components/ui/app-state";
import { useT } from "@/lib/i18n/use-t";

export function SignOutButton() {
  const t = useT();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);

  async function signOut() {
    setPending(true);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("logout failed");

      queryClient.clear();
      toast.success(t("auth.signOutDone"), {
        description: t("auth.signOutDoneBody"),
      });
      router.replace("/");
      router.refresh();
    } catch (error) {
      toast.error(t("auth.signOutFailed"), {
        description: message(error, t("auth.signOutFailedBody")),
      });
      setPending(false);
    }
  }

  return (
    <Button
      type="button"
      variant="destructive"
      size="sm"
      onClick={signOut}
      disabled={pending}
      className="h-9 gap-2 rounded-xl"
    >
      {pending ? (
        <Loader2 className="size-4 animate-spin" aria-hidden />
      ) : (
        <LogOut className="size-4" aria-hidden />
      )}
      <T k={pending ? "auth.signingOut" : "nav.signOut"} />
    </Button>
  );
}
