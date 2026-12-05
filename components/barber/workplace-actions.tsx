"use client";

import { Plus, X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { AppointmentEditor } from "@/components/barber/appointment-editor";
import { T } from "@/components/i18n/t";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useT } from "@/lib/i18n/use-t";

/** One booking action on the workplace; the same editor as the old calendar. */
export function WorkplaceActions() {
  const t = useT();
  const params = useSearchParams();
  const deepLink = Boolean(params.get("start") || params.get("source"));
  const [open, setOpen] = useState(deepLink);

  return (
    <>
      <Button type="button" size="sm" onClick={() => setOpen(true)}>
        <Plus aria-hidden />
        <T k="walkin.register" />
      </Button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="flex w-full max-w-[560px] flex-col gap-0 p-0">
          <SheetHeader>
            <SheetTitle>
              <T k="walkin.title" />
            </SheetTitle>
            <SheetClose
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("common.close")}
                />
              }
            >
              <X aria-hidden />
            </SheetClose>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <AppointmentEditor onClose={() => setOpen(false)} />
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
