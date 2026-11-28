"use client";

import { useState } from "react";
import { ArrowRight, Download, FileText, MoreHorizontal, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Checkbox } from "@/shared/ui/checkbox";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/shared/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";
import { EmptyState } from "@/shared/ui/empty-state";
import { Input } from "@/shared/ui/input";
import { Kpi } from "@/shared/ui/kpi";
import { Label } from "@/shared/ui/label";
import { PageHeader } from "@/shared/ui/page-header";
import { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger } from "@/shared/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/shared/ui/sheet";
import { Skeleton } from "@/shared/ui/skeleton";
import { StatusDot } from "@/shared/ui/status-dot";
import { Switch } from "@/shared/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/tabs";
import { Textarea } from "@/shared/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/tooltip";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-border py-8">
      <h2 className="mb-5 text-sm font-semibold text-foreground">{title}</h2>
      {children}
    </section>
  );
}

export default function LabUiPage() {
  const [kpiKey, setKpiKey] = useState(0);

  return (
    <main className="min-h-dvh bg-background">
      <div className="mx-auto max-w-5xl px-6 py-10 lg:px-10">
        <PageHeader
          title="UI-Bausteine"
          description="Alle Primitive des Design Systems v2 auf einer Seite. Nur für die visuelle Prüfung."
          actions={
            <>
              <Button variant="outline">
                <Download />
                Exportieren
              </Button>
              <Button variant="brand">
                <Plus />
                Neu
              </Button>
            </>
          }
          className="pb-8"
        />

        <Section title="Button">
          <div className="flex flex-wrap items-center gap-2">
            <Button>Standard</Button>
            <Button variant="brand">Brand</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="link">Link</Button>
            <Button variant="destructive">
              <Trash2 />
              Löschen
            </Button>
            <Button disabled>Deaktiviert</Button>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button size="sm">Klein · 32</Button>
            <Button>Standard · 36</Button>
            <Button size="lg" variant="brand">
              Groß · 44
              <ArrowRight />
            </Button>
            <Button size="icon-sm" variant="ghost" aria-label="Mehr">
              <MoreHorizontal />
            </Button>
            <Button size="icon" variant="outline" aria-label="Suchen">
              <Search />
            </Button>
          </div>
        </Section>

        <Section title="Formular">
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="lab-name">Firmenname</Label>
              <Input id="lab-name" placeholder="z. B. Müller Tiefbau GmbH" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="lab-err">Website</Label>
              <Input id="lab-err" aria-invalid defaultValue="mueller-tiefbau" />
              <p className="text-xs text-danger">Bitte eine vollständige Adresse angeben.</p>
            </div>
            <div className="grid gap-1.5">
              <Label>Umkreis</Label>
              <Select defaultValue="80">
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="40">40 km</SelectItem>
                  <SelectItem value="80">80 km</SelectItem>
                  <SelectItem value="150">150 km</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="lab-dis">Deaktiviert</Label>
              <Input id="lab-dis" disabled placeholder="Nicht änderbar" />
            </div>
            <div className="grid gap-1.5 sm:col-span-2">
              <Label htmlFor="lab-note">Notiz</Label>
              <Textarea id="lab-note" placeholder="Kurze Notiz zur Ausschreibung" />
            </div>
            <div className="flex items-center gap-6">
              <label className="flex items-center gap-2 text-sm">
                <Checkbox defaultChecked /> Nur offene Fristen
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Switch defaultChecked /> Benachrichtigen
              </label>
            </div>
          </div>
        </Section>

        <Section title="Kennzahlen">
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3" key={kpiKey}>
            <Kpi value={42} label="Passende Ausschreibungen" />
            <Kpi value={18.4} digits={1} unit="Mio. €" label="Geschätztes Volumen" />
            <Kpi value={null} label="Gewonnene Aufträge" hint="Noch keine Angaben" />
          </div>
          <Button size="sm" variant="ghost" className="mt-4" onClick={() => setKpiKey((k) => k + 1)}>
            Erneut hochzählen
          </Button>
        </Section>

        <Section title="Status & Badges">
          <div className="flex flex-wrap items-center gap-5">
            <StatusDot tone="danger">noch 3 Tage</StatusDot>
            <StatusDot tone="warning">noch 14 Tage</StatusDot>
            <StatusDot tone="success">Angebot abgegeben</StatusDot>
            <StatusDot tone="neutral">noch 45 Tage</StatusDot>
            <StatusDot tone="neutral" struck>
              abgelaufen
            </StatusDot>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Badge>Straßenbau</Badge>
            <Badge variant="outline">CPV 45233140</Badge>
            <Badge variant="brand">Neu</Badge>
            <Badge variant="danger">Dringend</Badge>
            <Badge variant="warning">Bald</Badge>
            <Badge variant="success">Gewonnen</Badge>
            <Badge variant="neutral">Entwurf</Badge>
          </div>
        </Section>

        <Section title="Tabs">
          <Tabs defaultValue="all">
            <TabsList>
              <TabsTrigger value="all">Alle</TabsTrigger>
              <TabsTrigger value="new">Neu</TabsTrigger>
              <TabsTrigger value="saved">Gemerkt</TabsTrigger>
            </TabsList>
            <TabsContent value="all" className="pt-2 text-muted-foreground">
              Segmentierte Tabs für Filter innerhalb einer Ansicht.
            </TabsContent>
            <TabsContent value="new" className="pt-2 text-muted-foreground">
              Neue Ausschreibungen seit gestern.
            </TabsContent>
            <TabsContent value="saved" className="pt-2 text-muted-foreground">
              Gemerkte Ausschreibungen.
            </TabsContent>
          </Tabs>
          <Tabs defaultValue="details" className="mt-8">
            <TabsList variant="line">
              <TabsTrigger value="details">Details</TabsTrigger>
              <TabsTrigger value="docs">Unterlagen</TabsTrigger>
              <TabsTrigger value="letter">Anschreiben</TabsTrigger>
            </TabsList>
          </Tabs>
        </Section>

        <Section title="Schwebende Ebenen">
          <div className="flex flex-wrap items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline">
                  Aktionen
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuLabel>Ausschreibung</DropdownMenuLabel>
                <DropdownMenuItem>
                  <FileText />
                  Unterlagen öffnen
                  <DropdownMenuShortcut>⌘O</DropdownMenuShortcut>
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <Plus />
                  Zur Akquise
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive">
                  <Trash2 />
                  Ausblenden
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline">Popover</Button>
              </PopoverTrigger>
              <PopoverContent>
                <PopoverHeader>
                  <PopoverTitle>Bewertung</PopoverTitle>
                  <PopoverDescription>Der Score berücksichtigt Leistungen, Entfernung und Volumen.</PopoverDescription>
                </PopoverHeader>
              </PopoverContent>
            </Popover>

            <Dialog>
              <DialogTrigger asChild>
                <Button variant="outline">Dialog</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Ausschreibung ausblenden?</DialogTitle>
                  <DialogDescription>Sie können ausgeblendete Ausschreibungen später wieder einblenden.</DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <DialogClose asChild>
                    <Button variant="ghost">Abbrechen</Button>
                  </DialogClose>
                  <Button>Ausblenden</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            <Sheet>
              <SheetTrigger asChild>
                <Button variant="outline">Sheet</Button>
              </SheetTrigger>
              <SheetContent>
                <SheetHeader>
                  <SheetTitle>Filter</SheetTitle>
                  <SheetDescription>Grenzen Sie die Liste ein.</SheetDescription>
                </SheetHeader>
                <div className="grid gap-1.5 px-5">
                  <Label htmlFor="lab-q">Suchbegriff</Label>
                  <Input id="lab-q" placeholder="z. B. Kanal" />
                </div>
                <SheetFooter>
                  <Button>Anwenden</Button>
                </SheetFooter>
              </SheetContent>
            </Sheet>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost">Tooltip</Button>
              </TooltipTrigger>
              <TooltipContent>Veröffentlicht am 12.11.2026</TooltipContent>
            </Tooltip>

            <Button variant="ghost" onClick={() => toast.success("Zur Akquise hinzugefügt")}>
              Toast
            </Button>
            <Button
              variant="ghost"
              onClick={() => toast.error("Speichern fehlgeschlagen", { description: "Bitte erneut versuchen." })}
            >
              Fehler-Toast
            </Button>
          </div>
        </Section>

        <Section title="Leerzustand">
          <div className="rounded-lg border border-border bg-card">
            <EmptyState
              icon={<Search />}
              title="Keine Ausschreibungen gefunden."
              description="Erweitern Sie den Umkreis oder entfernen Sie Filter."
              action={<Button variant="outline">Filter zurücksetzen</Button>}
            />
          </div>
        </Section>

        <Section title="Skeleton">
          <div className="rounded-lg border border-border bg-card p-4">
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="mt-2 h-3.5 w-2/5" />
            <Skeleton className="mt-5 h-4 w-1/2" />
            <Skeleton className="mt-2 h-3.5 w-1/3" />
          </div>
        </Section>
      </div>
    </main>
  );
}
