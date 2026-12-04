"use client";

import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, rectSortingStrategy, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Loader2, Pencil, Plus, Trash2, UploadCloud, X } from "lucide-react";
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { toast } from "sonner";

import { ImageUpload } from "@/components/upload/image-upload";
import { T } from "@/components/i18n/t";
import { imageUrl } from "@/lib/client/files";
import { useT } from "@/lib/i18n/use-t";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  useBarberPortfolio,
  useCreateBarberPortfolio,
  useDeleteBarberPortfolio,
  useReorderBarberPortfolio,
  useUpdateBarberPortfolio,
  useUploadImage,
  type PortfolioInput,
  type PortfolioItem,
} from "@/lib/api/barber-queries";
import { cn } from "@/lib/utils";

import { Empty, FormError, LoadingRows, message, panelClass, ToggleRow } from "./barber-ui";

const BLANK = { url: "", note: "", group: "", featured: false, public: true };

function PhotoCard({
  item, t, onEdit, onDelete, deleting, dragHandle, overlay = false,
}: {
  item: PortfolioItem; t: (k: string) => string; onEdit?: () => void; onDelete?: () => void; deleting?: boolean; dragHandle?: React.ReactNode; overlay?: boolean;
}) {
  return (
    <div className={cn("rounded-2xl border border-border bg-card p-2 transition-shadow", overlay ? "scale-[1.02] shadow-2xl ring-1 ring-primary/20" : "shadow-sm")}>
      <div className="relative overflow-hidden rounded-xl bg-muted">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={imageUrl(item.url)} alt={item.note || t("work.portfolio.untitled")} className="aspect-[4/5] w-full object-cover" draggable={false} />
        {dragHandle ? <div className="absolute top-2 left-2">{dragHandle}</div> : null}
      </div>
      <div className="mt-3 flex items-start justify-between gap-2 px-1">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{item.note || t("work.portfolio.untitled")}</p>
          <div className="mt-1 flex flex-wrap gap-1">
            {item.featured ? <Badge variant="secondary"><T k="work.portfolio.featured" /></Badge> : null}
            {item.group ? <Badge variant="outline">{item.group}</Badge> : null}
            {!item.public ? <Badge variant="secondary"><T k="work.portfolio.private" /></Badge> : null}
          </div>
        </div>
        {!overlay ? (
          <div className="flex shrink-0 gap-1">
            <Button type="button" size="icon-sm" variant="ghost" aria-label={`${t("common.edit")} ${item.note || t("work.portfolio.untitled")}`} onClick={onEdit}><Pencil aria-hidden /></Button>
            <Button type="button" size="icon-sm" variant="destructive" aria-label={`${t("common.remove")} ${item.note || t("work.portfolio.untitled")}`} disabled={deleting} onClick={onDelete}><Trash2 aria-hidden /></Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function SortablePhoto({ item, t, onEdit, onDelete, deleting }: { item: PortfolioItem; t: (k: string) => string; onEdit: () => void; onDelete: () => void; deleting: boolean }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={cn(isDragging && "z-0 opacity-30")}>
      <PhotoCard
        item={item} t={t} onEdit={onEdit} onDelete={onDelete} deleting={deleting}
        dragHandle={
          <button type="button" className="inline-flex size-8 items-center justify-center rounded-lg bg-background/85 text-foreground shadow-sm backdrop-blur touch-none hover:bg-background" aria-label={t("work.portfolio.drag")} {...attributes} {...listeners}>
            <GripVertical className="size-4" aria-hidden />
          </button>
        }
      />
    </div>
  );
}

export function BarberPortfolio() {
  const portfolio = useBarberPortfolio();
  const create = useCreateBarberPortfolio();
  const update = useUpdateBarberPortfolio();
  const remove = useDeleteBarberPortfolio();
  const reorder = useReorderBarberPortfolio();
  const upload = useUploadImage();
  const t = useT();
  const fileRef = useRef<HTMLInputElement>(null);

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(BLANK);
  const [editing, setEditing] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(0);
  const [uploadTotal, setUploadTotal] = useState(0);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [localOrder, setLocalOrder] = useState<string[] | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
  );

  const items = portfolio.data ?? [];
  const orderedItems = localOrder ? (localOrder.map((id) => items.find((i) => i.id === id)).filter(Boolean) as PortfolioItem[]) : items;
  const activeItem = activeId ? items.find((i) => i.id === activeId) ?? null : null;

  function set<K extends keyof typeof BLANK>(key: K, value: (typeof BLANK)[K]) { setForm((c) => ({ ...c, [key]: value })); }
  function reset() { setForm(BLANK); setEditing(null); setFormError(null); }
  function openCreate() { reset(); setOpen(true); }
  function edit(item: PortfolioItem) {
    setEditing(item.id);
    setForm({ url: item.url, note: item.note, group: item.group, featured: item.featured, public: item.public });
    setFormError(null);
    setOpen(true);
  }

  async function addFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;
    setFormError(null);
    setUploadTotal(files.length);
    setUploading(0);
    let added = 0;
    for (const file of files) {
      try {
        const uploaded = await upload.mutateAsync({ file, folder: "portfolio" });
        await create.mutateAsync({ url: uploaded.id, note: "", group: "", featured: false, public: true });
        added += 1; setUploading(added);
      } catch (error) { setFormError(message(error, t("work.toast.failed"))); break; }
    }
    setUploadTotal(0); setUploading(0);
    if (added > 0) toast.success(t("work.toast.added"));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    if (!form.url.trim()) { setFormError(t("work.portfolio.imageRequired")); return; }
    const input: PortfolioInput = { url: form.url.trim(), note: form.note.trim(), group: form.group.trim(), featured: form.featured, public: form.public };
    const done = () => { toast.success(t(editing ? "work.toast.updated" : "work.toast.added")); setOpen(false); reset(); };
    const failed = (error: unknown) => { const text = message(error, t("work.toast.failed")); setFormError(text); toast.error(text); };
    if (editing) update.mutate({ ...input, id: editing }, { onSuccess: done, onError: failed });
    else create.mutate(input, { onSuccess: done, onError: failed });
  }

  function onDragStart(event: DragStartEvent) { setActiveId(String(event.active.id)); }
  function onDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    setActiveId(null);
    if (!over || active.id === over.id) return;
    const oldIndex = orderedItems.findIndex((i) => i.id === active.id);
    const newIndex = orderedItems.findIndex((i) => i.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    const next = arrayMove(orderedItems, oldIndex, newIndex).map((i) => i.id);
    setLocalOrder(next);
    reorder.mutate(next, { onSuccess: () => setLocalOrder(null), onError: (error) => { setLocalOrder(null); toast.error(message(error, t("work.toast.failed"))); } });
  }

  const pending = create.isPending || update.isPending || upload.isPending;

  return (
    <div className="space-y-6">
      <Card className={panelClass}>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <CardTitle><T k="work.portfolio.addTitle" /></CardTitle>
              <CardDescription><T k="work.portfolio.hint" /></CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/*" multiple className="sr-only" onChange={addFiles} />
              <Button type="button" disabled={pending} onClick={() => fileRef.current?.click()}>
                {upload.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <UploadCloud className="size-4" aria-hidden />}
                <T k="work.portfolio.addPhotos" />
              </Button>
              <Button type="button" variant="outline" onClick={openCreate}>
                <Plus className="size-4" aria-hidden />
                <T k="work.portfolio.manualAdd" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-xs leading-relaxed text-muted-foreground"><T k="work.portfolio.addPhotosHint" /></p>
          {uploadTotal > 0 ? <p role="status" className="mt-2 text-xs text-muted-foreground tabular-nums"><T k="upload.uploading" /> {uploading}/{uploadTotal}</p> : null}
          {formError && !open ? <div className="mt-3"><FormError text={formError} /></div> : null}
        </CardContent>
      </Card>

      <Card className={panelClass}>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardDescription>{portfolio.data?.length ?? 0} <T k="barber.recentWork" /></CardDescription>
            {orderedItems.length > 1 ? <p className="text-xs text-muted-foreground"><T k="work.portfolio.dragHint" /></p> : null}
          </div>
        </CardHeader>
        <CardContent>
          {portfolio.isPending ? (
            <LoadingRows />
          ) : portfolio.isError ? (
            <FormError text={message(portfolio.error, t("work.loadError"))} />
          ) : orderedItems.length === 0 ? (
            <Empty>{t("work.portfolio.empty")}</Empty>
          ) : (
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={onDragStart} onDragEnd={onDragEnd}>
              <SortableContext items={orderedItems.map((i) => i.id)} strategy={rectSortingStrategy}>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {orderedItems.map((item) => (
                    <SortablePhoto
                      key={item.id} item={item} t={t} deleting={remove.isPending}
                      onEdit={() => edit(item)}
                      onDelete={() => remove.mutate(item.id, { onSuccess: () => toast.success(t("work.toast.removed")), onError: (error) => toast.error(message(error, t("work.toast.failed"))) })}
                    />
                  ))}
                </div>
              </SortableContext>
              <DragOverlay dropAnimation={{ duration: 180, easing: "cubic-bezier(0.2, 0, 0, 1)" }}>
                {activeItem ? <PhotoCard item={activeItem} t={t} overlay /> : null}
              </DragOverlay>
            </DndContext>
          )}
        </CardContent>
      </Card>

      <Sheet open={open} onOpenChange={(v) => { setOpen(v); if (!v) reset(); }}>
        <SheetContent className="flex w-full max-w-[560px] flex-col gap-0 p-0">
          <SheetHeader>
            <div className="min-w-0">
              <SheetTitle><T k={editing ? "work.portfolio.editTitle" : "work.portfolio.manualAdd"} /></SheetTitle>
              <SheetDescription><T k="work.portfolio.hint" /></SheetDescription>
            </div>
            <SheetClose render={<Button type="button" variant="ghost" size="icon-sm" aria-label={t("common.close")} />}>
              <X aria-hidden />
            </SheetClose>
          </SheetHeader>
          <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
              <ImageUpload id="portfolio-image" folder="portfolio" label={<T k="work.portfolio.image" />} value={form.url} onChange={(id) => set("url", id)} />
              <div className="space-y-1.5">
                <Label htmlFor="portfolio-note"><T k="common.note" /></Label>
                <Input id="portfolio-note" value={form.note} maxLength={128} onChange={(event) => set("note", event.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="portfolio-group"><T k="work.portfolio.group" /></Label>
                <Input id="portfolio-group" value={form.group} maxLength={64} onChange={(event) => set("group", event.target.value)} />
                <p className="text-xs text-muted-foreground"><T k="work.portfolio.groupHint" /></p>
              </div>
              <div>
                <ToggleRow id="portfolio-featured" label={t("work.portfolio.featured")} checked={form.featured} onChange={(value) => set("featured", value)} />
                <ToggleRow id="portfolio-public" label={t("work.portfolio.public")} checked={form.public} onChange={(value) => set("public", value)} />
              </div>
              <FormError text={formError} />
            </div>
            <SheetFooter>
              <Button type="submit" disabled={pending} className="w-full">
                {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : editing ? <Pencil className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}
                <T k={editing ? "common.save" : "work.portfolio.addAction"} />
              </Button>
              {editing ? <Button type="button" variant="ghost" onClick={() => { setOpen(false); reset(); }} disabled={pending}><T k="common.cancel" /></Button> : null}
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
