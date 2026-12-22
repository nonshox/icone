"use client";

import { useState } from "react";
import { toast } from "sonner";

import { message as errorMessage } from "@/components/ui/app-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { T } from "@/components/i18n/t";
import { useT } from "@/lib/i18n/use-t";

export function SupportForm() {
  const t = useT();
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const text = message.trim();
    if (!text) return;
    setPending(true);
    try {
      const res = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.ok) throw new Error(body?.error?.message || "Failed");
      setMessage("");
      toast.success(t("common.saved"));
    } catch (err) {
      toast.error(errorMessage(err, t("common.error")));
    } finally {
      setPending(false);
    }
  }

  return (
    <Card className="border-border/70 ">
      <CardHeader>
        <CardTitle className="text-base">
          <T k="support.title" />
        </CardTitle>
        <CardDescription>
          <T k="support.desc" />
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-4">
          <Textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={t("support.desc")}
            rows={6}
            maxLength={1000}
            required
            className="resize-y min-h-[140px]"
          />
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted-foreground">
              <T k="support.response.hint" />
            </p>
            <Button type="submit" disabled={pending || !message.trim()} className="sm:w-auto">
              {pending ? t("common.loading") : t("support.submit")}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
