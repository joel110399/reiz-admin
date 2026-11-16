"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Activity, BadgeDollarSign, Download, Hourglass, Mail, Moon } from "lucide-react";

import { KpiStatCard } from "@/components/dashboard/kpi-stat-card";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiJson } from "@/lib/api-client";
import { formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";

type Feature = { key: string; label: string; plan: string; tracked: boolean };

type UsageRow = {
  id: number;
  name: string;
  slug: string | null;
  is_active: boolean;
  parent_id: number | null;
  age_days: number;
  owner_id: number;
  owner_name: string;
  owner_email: string;
  owner_phone: string;
  plan: string;
  plan_label: string;
  subscription_status: string;
  access: "paid" | "trial" | "limited";
  paywalls_on: number;
  activity: number;
  last_activity_at: string | null;
  used_features: string[];
  suggested_plan: string;
  suggested_plan_label: string;
  bookings: number;
  bookings_app: number;
  bookings_web: number;
  bookings_client_app: number;
  active_days: number;
  new_clients: number;
  sales: number;
  expenses: number;
  messages: number;
  team: number;
};

type UsageResponse = { days: number; features: Feature[]; results: UsageRow[] };

type Filter = "cobrar" | "todos" | "pagando" | "sin_uso";

const ACCESS_LABEL: Record<UsageRow["access"], string> = {
  paid: "Paga",
  trial: "Prueba",
  limited: "Gratis limitado",
};

function matches(row: UsageRow, filter: Filter): boolean {
  if (filter === "cobrar") return row.access !== "paid" && row.activity > 0;
  if (filter === "pagando") return row.access === "paid";
  if (filter === "sin_uso") return row.activity === 0 && row.bookings === 0;
  return true;
}

function downloadCsv(rows: UsageRow[], labels: Map<string, string>, days: number) {
  const header = [
    "ID", "Negocio", "Dueño", "Correo", "Teléfono", "Acceso", "Plan", "Días en Reiz",
    "Actividad", "Citas", "Citas desde la app", "Citas web", "Ventas", "Gastos",
    "Clientes nuevos", "Mensajes", "Días con citas", "Equipo", "Funciones de pago que usa",
    "Plan sugerido",
  ];
  const lines = rows.map((r) => [
    r.id, r.name, r.owner_name, r.owner_email, r.owner_phone, ACCESS_LABEL[r.access],
    r.plan_label, r.age_days, r.activity, r.bookings, r.bookings_app, r.bookings_web,
    r.sales, r.expenses, r.new_clients, r.messages, r.active_days, r.team,
    r.used_features.map((k) => labels.get(k) ?? k).join(" / "), r.suggested_plan_label,
  ]);
  const csv = [header, ...lines]
    .map((line) => line.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","))
    .join("\n");
  const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `uso-negocios-${days}d.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function UsoPage() {
  const [days, setDays] = React.useState("30");
  const [filter, setFilter] = React.useState<Filter>("cobrar");
  const [search, setSearch] = React.useState("");

  const { data, isLoading, error } = useQuery({
    queryKey: ["business-usage", days],
    queryFn: () => apiJson<UsageResponse>(`/api/businesses/staff/usage/?days=${days}`),
  });

  const all = React.useMemo(() => data?.results ?? [], [data]);
  const labels = React.useMemo(
    () => new Map((data?.features ?? []).map((f) => [f.key, f.label])),
    [data]
  );
  const untracked = (data?.features ?? []).filter((f) => !f.tracked).map((f) => f.label);

  const rows = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return all.filter(
      (r) =>
        matches(r, filter) &&
        (!q ||
          r.name.toLowerCase().includes(q) ||
          r.owner_name.toLowerCase().includes(q) ||
          r.owner_email.toLowerCase().includes(q))
    );
  }, [all, filter, search]);

  const counts = {
    cobrar: all.filter((r) => matches(r, "cobrar")).length,
    pagando: all.filter((r) => matches(r, "pagando")).length,
    sin_uso: all.filter((r) => matches(r, "sin_uso")).length,
    activos: all.filter((r) => r.activity > 0).length,
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Activity}
        title="Uso de la app"
        description="Qué negocios usan más Reiz y qué funciones de pago ya aprovechan. Sirve para decidir a quién avisarle que terminó su prueba."
        actions={
          <>
            <Select value={days} onValueChange={(v) => setDays(v ?? "30")}>
              <SelectTrigger className="w-40">
                <SelectValue>{(v: string) => `Últimos ${v} días`}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7">Últimos 7 días</SelectItem>
                <SelectItem value="30">Últimos 30 días</SelectItem>
                <SelectItem value="90">Últimos 90 días</SelectItem>
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="sm"
              disabled={!rows.length}
              onClick={() => downloadCsv(rows, labels, Number(days))}
            >
              <Download className="mr-1 size-4" />
              CSV
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiStatCard
          title="Usan la app"
          subtitle={`Con actividad en ${days} días`}
          value={isLoading ? "—" : counts.activos}
          icon={Activity}
        />
        <KpiStatCard
          title="Para cobrar"
          subtitle="Usan la app y no pagan"
          value={isLoading ? "—" : counts.cobrar}
          icon={Hourglass}
        />
        <KpiStatCard
          title="Pagando"
          subtitle="Suscripción vigente"
          value={isLoading ? "—" : counts.pagando}
          icon={BadgeDollarSign}
        />
        <KpiStatCard
          title="Sin uso"
          subtitle="Ni citas ni ventas"
          value={isLoading ? "—" : counts.sin_uso}
          icon={Moon}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
          <TabsList>
            <TabsTrigger value="cobrar">Para cobrar ({counts.cobrar})</TabsTrigger>
            <TabsTrigger value="pagando">Pagando ({counts.pagando})</TabsTrigger>
            <TabsTrigger value="sin_uso">Sin uso ({counts.sin_uso})</TabsTrigger>
            <TabsTrigger value="todos">Todos ({all.length})</TabsTrigger>
          </TabsList>
        </Tabs>
        <Input
          className="w-full sm:w-64"
          placeholder="Buscar negocio o dueño"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {error ? (
        <p className="text-destructive text-sm">
          No se pudo cargar el uso: {(error as Error).message}
        </p>
      ) : isLoading ? (
        <Skeleton className="h-64 w-full rounded-xl" />
      ) : rows.length === 0 ? (
        <p className="text-muted-foreground rounded-xl border border-dashed p-8 text-center text-sm">
          Ningún negocio en esta lista.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">#</TableHead>
                <TableHead>Negocio</TableHead>
                <TableHead>Acceso</TableHead>
                <TableHead className="text-right">Actividad</TableHead>
                <TableHead className="text-right">Citas</TableHead>
                <TableHead className="text-right">Ventas</TableHead>
                <TableHead className="text-right">Mensajes</TableHead>
                <TableHead>Última actividad</TableHead>
                <TableHead>Funciones de pago que usa</TableHead>
                <TableHead>Plan sugerido</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r, i) => (
                <TableRow key={r.id}>
                  <TableCell className="text-muted-foreground tabular-nums">{i + 1}</TableCell>
                  <TableCell>
                    <Link
                      href={`/dashboard/negocios/${r.id}`}
                      className="font-medium hover:underline"
                    >
                      {r.name}
                    </Link>
                    <p className="text-muted-foreground text-xs">
                      {r.owner_name || r.owner_email} · {r.age_days} días en Reiz
                      {r.parent_id ? " · sucursal" : ""}
                    </p>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={r.access === "paid" ? "default" : "outline"}
                      className={cn(
                        r.access === "trial" &&
                          "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                      )}
                    >
                      {r.access === "paid" ? r.plan_label : ACCESS_LABEL[r.access]}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">
                    {r.activity}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {r.bookings}
                    <p className="text-muted-foreground text-xs">
                      {r.bookings_app} app · {r.bookings_web} web
                    </p>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{r.sales}</TableCell>
                  <TableCell className="text-right tabular-nums">{r.messages}</TableCell>
                  <TableCell className="text-sm whitespace-nowrap">
                    {r.last_activity_at ? formatRelative(r.last_activity_at) : "Nunca"}
                    <p className="text-muted-foreground text-xs">
                      {r.active_days} {r.active_days === 1 ? "día" : "días"} con citas
                    </p>
                  </TableCell>
                  <TableCell>
                    <div className="flex max-w-64 flex-wrap gap-1">
                      {r.used_features.length ? (
                        r.used_features.map((k) => (
                          <Badge key={k} variant="secondary">
                            {labels.get(k) ?? k}
                          </Badge>
                        ))
                      ) : (
                        <span className="text-muted-foreground text-xs">Ninguna</span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-sm">
                    {r.suggested_plan === "free" ? "—" : r.suggested_plan_label}
                  </TableCell>
                  <TableCell>
                    <Link
                      href={`/dashboard/correos?user=${r.owner_id}`}
                      className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "size-8")}
                      aria-label={`Enviar correo a ${r.name}`}
                      title="Enviar correo"
                    >
                      <Mail className="size-4" />
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <p className="text-muted-foreground max-w-3xl text-xs leading-relaxed">
        Actividad suma lo que el negocio hizo a mano en el periodo: citas creadas desde la app,
        ventas, gastos, clientes nuevos y pagos de nómina. Las reservas web y los mensajes
        automáticos se muestran aparte. El plan sugerido es el más bajo que cubre las funciones
        de pago que ya usa.
        {untracked.length
          ? ` No se mide: ${untracked.join(", ")}. Son pantallas de consulta y no dejan registro.`
          : ""}
      </p>
    </div>
  );
}
