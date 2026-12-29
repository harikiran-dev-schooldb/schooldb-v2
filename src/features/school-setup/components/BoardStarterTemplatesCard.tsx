"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCircle2, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  BOARD_STARTER_TEMPLATES,
  type BoardStarterTemplate,
} from "../board-templates";

export function BoardStarterTemplatesCard({ schoolSlug }: { schoolSlug: string }) {
  const router = useRouter();
  const [selected, setSelected] = useState<BoardStarterTemplate | null>(null);
  const [applying, setApplying] = useState(false);

  async function applyTemplate(template: BoardStarterTemplate) {
    setApplying(true);
    try {
      const response = await fetch("/api/v1/school-setup/apply-template", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          schoolSlug,
          templateKey: template.key,
        }),
      });
      const result = (await response.json()) as {
        success: boolean;
        message?: string;
        data?: {
          academicYearCreated: boolean;
          syllabusCreated: boolean;
          branchesCreated: number;
          classesCreated: number;
          sectionsCreated: number;
          subjectsCreated: number;
          periodsCreated: number;
          feeCategoriesCreated: number;
        };
      };

      if (!response.ok || !result.success || !result.data) {
        throw new Error(result.message || "Unable to apply starter template.");
      }

      const d = result.data;
      const totalNew =
        (d.academicYearCreated ? 1 : 0) +
        (d.syllabusCreated ? 1 : 0) +
        d.branchesCreated +
        d.classesCreated +
        d.sectionsCreated +
        d.subjectsCreated +
        d.periodsCreated +
        d.feeCategoriesCreated;

      if (totalNew === 0) {
        toast.info(`${template.name} structure is already set up — nothing new to add.`);
      } else {
        toast.success(
          `${template.name} applied: ${d.classesCreated} classes, ${d.sectionsCreated} sections, ${d.subjectsCreated} subjects, ${d.periodsCreated} periods, ${d.feeCategoriesCreated} fee categories added.`,
        );
      }

      setSelected(null);
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to apply starter template.",
      );
    } finally {
      setApplying(false);
    }
  }

  return (
    <>
      <Card className="premium-card overflow-hidden rounded-3xl border-primary/15">
        <CardContent className="p-0">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/60 bg-primary/[0.03] p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
                <Sparkles className="size-5" />
              </div>
              <div>
                <h2 className="font-bold">Quick-start board templates</h2>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  Launch a school in one click. Adds missing active year, syllabus, branches, PRE KG–X classes, sections A &amp; B, core subjects, 8 periods, and fee categories without duplicating existing records.
                </p>
              </div>
            </div>
            <Badge variant="outline" className="gap-1">
              <CheckCircle2 className="size-3.5 text-emerald-600" />
              Safe to re-run
            </Badge>
          </div>

          <div className="grid gap-3 p-5 sm:p-6 md:grid-cols-3">
            {BOARD_STARTER_TEMPLATES.map((template) => (
              <div
                key={template.key}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-border/75 bg-card p-4 transition hover:border-primary/35 hover:shadow-xs"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-foreground">
                      {template.name}
                    </h3>
                    <Badge className="border-primary/20 bg-secondary/60 text-[11px] text-primary">
                      {template.classes.length} classes
                    </Badge>
                  </div>
                  <p className="text-xs leading-5 text-muted-foreground">
                    {template.tagline}
                  </p>
                  <p className="text-[11px] font-medium text-muted-foreground">
                    {template.subjects.length} subjects · {template.periods.length} periods ·{" "}
                    {template.feeCategories.length} fee categories
                  </p>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  className="w-full rounded-xl"
                  disabled={applying}
                  onClick={() => setSelected(template)}
                >
                  Apply {template.name} template
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <AlertDialog
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open && !applying) setSelected(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Apply {selected?.name} starter template?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Missing branches, classes (PRE KG to X), sections (A &amp; B), core
              subjects, 8 daily periods, and fee categories will be created for
              this school. Existing records will not be modified or deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={applying}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={applying || !selected}
              onClick={(event) => {
                event.preventDefault();
                if (selected) void applyTemplate(selected);
              }}
            >
              {applying ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
              {applying ? "Applying…" : "Apply template"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
