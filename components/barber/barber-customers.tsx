"use client";

import { useState } from "react";
import { Phone, Send } from "lucide-react";

import { T } from "@/components/i18n/t";
import { useT } from "@/lib/i18n/use-t";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  useBarberCustomer,
  useBarberCustomers,
  type CustomerBookingRow,
  type CustomerDetail,
} from "@/lib/api/barber-queries";
import { formatDate, formatPrice } from "@/lib/domain/time";

import { Empty, FormError, LoadingRows, message, panelClass, StatusBadge } from "./barber-ui";

function Detail({ detail }: { detail: CustomerDetail }) {
  const t = useT();
  const rows: CustomerBookingRow[] = detail.bookings ?? [];

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <p className="text-xs text-muted-foreground">
            <T k="work.customers.visits" />
          </p>
          {/* Same rule as the list column: real visits, not every booking. */}
          <p className="text-lg font-semibold tabular-nums">{detail.customer.visits}</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">
            <T k="work.customers.last" />
          </p>
          <p className="text-lg font-semibold">{detail.last ? formatDate(detail.last) : "—"}</p>
        </div>
      </div>

      {rows.length === 0 ? (
        <Empty>{t("work.customers.noVisits")}</Empty>
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>
                  <T k="common.date" />
                </TableHead>
                <TableHead>
                  <T k="common.time" />
                </TableHead>
                <TableHead>
                  <T k="work.customers.service" />
                </TableHead>
                <TableHead>
                  <T k="common.status" />
                </TableHead>
                <TableHead className="text-right">
                  <T k="common.price" />
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((booking) => (
                <TableRow key={booking.id}>
                  <TableCell className="font-medium">{formatDate(booking.date)}</TableCell>
                  <TableCell className="tabular-nums">{booking.time}</TableCell>
                  <TableCell>{booking.service}</TableCell>
                  <TableCell>
                    <StatusBadge status={booking.status} />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatPrice(booking.price)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

export function BarberCustomers() {
  const customers = useBarberCustomers();
  const t = useT();
  const [selected, setSelected] = useState("");
  const detail = useBarberCustomer(selected);

  return (
    <div className="space-y-6">
      <Card className={panelClass}>
        <CardContent className="overflow-x-auto">
          {customers.isPending ? (
            <LoadingRows />
          ) : customers.isError ? (
            <FormError text={message(customers.error, t("work.loadError"))} />
          ) : !customers.data || customers.data.length === 0 ? (
            <Empty>{t("work.customers.empty")}</Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>
                    <T k="common.member" />
                  </TableHead>
                  <TableHead>
                    <T k="settings.telegram" />
                  </TableHead>
                  <TableHead className="text-right">
                    <T k="work.customers.visits" />
                  </TableHead>
                  <TableHead>
                    <T k="work.customers.last" />
                  </TableHead>
                  <TableHead className="text-right">
                    <T k="work.agenda.actions" />
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {customers.data.map((customer) => (
                  <TableRow key={customer.id}>
                    <TableCell className="font-medium">{customer.name}</TableCell>
                    <TableCell className="text-muted-foreground">
                      <div className="flex items-center gap-1">
                        {customer.telegram ? (
                          <a
                            href={customer.telegram}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="Telegram"
                            title="Telegram"
                            className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                          >
                            <Send className="size-3.5" aria-hidden />
                          </a>
                        ) : null}
                        {customer.phone ? (
                          <a
                            href={`tel:${customer.phone.replace(/[^\d+]/g, "")}`}
                            aria-label={t("booking.call")}
                            title={t("booking.call")}
                            className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                          >
                            <Phone className="size-3.5" aria-hidden />
                          </a>
                        ) : null}
                        {!customer.telegram && !customer.phone ? "—" : null}
                      </div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{customer.visits}</TableCell>
                    <TableCell>{customer.last ? formatDate(customer.last) : "—"}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        size="sm"
                        variant={selected === customer.id ? "default" : "outline"}
                        onClick={() => setSelected(selected === customer.id ? "" : customer.id)}
                      >
                        <T
                          k={selected === customer.id ? "common.close" : "work.customers.history"}
                        />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {selected ? (
        <Card className={panelClass}>
          <CardHeader>
            <CardTitle>{detail.data?.name ?? t("common.member")}</CardTitle>
            <CardDescription>
              <T k="work.customers.detailHint" />
            </CardDescription>
          </CardHeader>
          <CardContent>
            {detail.isPending ? (
              <LoadingRows />
            ) : detail.isError ? (
              <FormError text={message(detail.error, t("work.loadError"))} />
            ) : detail.data ? (
              <Detail detail={detail.data} />
            ) : (
              <Empty>{t("work.customers.noVisits")}</Empty>
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
