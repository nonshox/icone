"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { T } from "@/components/i18n/t";
import { useT } from "@/lib/i18n/use-t";
import { usePolling } from "@/lib/store/realtime";

import { Empty, ErrorState, LoadingRows } from "./admin-ui";

type SupportMessage = {
  id: string;
  user: string;
  name: string;
  phone: string;
  message: string;
  status: "open" | "closed";
  note: string;
  created: string;
};

export function SupportView() {
  const t = useT();
  const qc = useQueryClient();
  const [filter, setFilter] = useState<"open" | "closed">("open");
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const q = useQuery({
    queryKey: ["admin", "support"],
    queryFn: async () => {
      const res = await fetch("/api/admin/support", { credentials: "same-origin" });
      const body = await res.json();
      if (!res.ok || !body?.ok) throw new Error(body?.error?.message || "Failed");
      return (body.messages ?? []) as SupportMessage[];
    },
    staleTime: 10_000,
    refetchInterval: usePolling(15_000),
    refetchOnWindowFocus: true,
  });

  const m = useMutation({
    mutationFn: async (input: {
      id: string;
      status?: "open" | "closed";
      reply?: string;
      note?: string;
    }) => {
      const res = await fetch("/api/admin/support", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.ok) throw new Error(body?.error?.message || "Failed");
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin", "support"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : t("admin.saveError")),
  });

  const rows = (q.data ?? []).filter((r) => r.status === filter);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {(["open", "closed"] as const).map((v) => (
          <Button
            key={v}
            type="button"
            size="sm"
            variant={filter === v ? "default" : "outline"}
            onClick={() => setFilter(v)}
          >
            {v === "open" ? t("admin.filter.open") : t("admin.filter.closed")}
          </Button>
        ))}
      </div>

      {q.isPending ? <LoadingRows /> : null}
      {q.isError ? (
        <ErrorState
          error={q.error}
          fallback={t("admin.loadError")}
          onRetry={() => void q.refetch()}
        />
      ) : null}

      <div className="grid gap-3">
        {rows.map((row) => {
          const reply = drafts[row.id] ?? "";
          return (
            <Card key={row.id} className="border-border/70 ">
              <CardHeader className="space-y-2 pb-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <CardTitle className="text-sm font-medium">
                      {row.name || t("common.user")}
                    </CardTitle>
                    <p className="text-xs text-muted-foreground">{row.phone || row.user}</p>
                  </div>
                  <Badge variant={row.status === "open" ? "default" : "secondary"}>
                    {row.status}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm whitespace-pre-wrap break-words">{row.message}</p>
                {row.note ? (
                  <p className="text-xs text-muted-foreground">Note: {row.note}</p>
                ) : null}
                <p className="text-xs text-muted-foreground">
                  {new Date(row.created).toLocaleString()}
                </p>

                {row.status === "open" ? (
                  <div className="space-y-2">
                    <Textarea
                      value={reply}
                      onChange={(e) => setDrafts((d) => ({ ...d, [row.id]: e.target.value }))}
                      placeholder="Reply to the user..."
                      rows={3}
                      maxLength={1000}
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        disabled={m.isPending || !reply.trim()}
                        onClick={() =>
                          m.mutate(
                            { id: row.id, reply: reply.trim(), status: "closed" },
                            {
                              onSuccess: () => {
                                setDrafts((d) => ({ ...d, [row.id]: "" }));
                                toast.success(t("padmin.tickets.replied"));
                              },
                            },
                          )
                        }
                      >
                        <T k="padmin.tickets.reply" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={m.isPending}
                        onClick={() => m.mutate({ id: row.id, status: "closed" })}
                      >
                        {t("admin.action.close")}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={m.isPending}
                    onClick={() => m.mutate({ id: row.id, status: "open" })}
                  >
                    {t("admin.action.reopen")}
                  </Button>
                )}
              </CardContent>
            </Card>
          );
        })}
        {!q.isPending && rows.length === 0 ? <Empty>{t("admin.support.empty")}</Empty> : null}
      </div>
    </div>
  );
}
