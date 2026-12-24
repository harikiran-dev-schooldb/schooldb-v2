import type { ColumnDef } from "@tanstack/react-table";
import { FeePlanActions } from "./components/FeePlanActions";
import { compareAcademicClasses } from "@/lib/roster-order";

type FeePlan = {
  id: string;
  name: string;
  description: string | null;
  active: boolean;
  appliesToAllClasses: boolean;

  academicYear?: {
    id: string;
    name: string;
  };

  classes?: {
    id: string;
    class?: {
      id: string;
      name: string;
    };
  }[];

  items?: {
    id: string;
    frequency: string;
    amount: string;
    mandatory: boolean;
    feeCategory?: {
      id: string;
      name: string;
    };
  }[];
};

export const feePlanColumns: ColumnDef<FeePlan>[] = [
  {
    accessorKey: "name",
    header: "Fee Plan",
  },
  {
    id: "classes",
    accessorFn: plan => plan.appliesToAllClasses ? "All Classes" : (plan.classes?.map(item => item.class?.name).filter((name): name is string => Boolean(name)).sort(compareAcademicClasses).join(", ") || ""),
    sortingFn: (first, second, id) => compareAcademicClasses(first.getValue<string>(id).split(",")[0], second.getValue<string>(id).split(",")[0]),
    enableHiding: true,
    header: "Classes",
    cell: ({ row }) => {
      const plan = row.original;

      if (plan.appliesToAllClasses) {
        return "All Classes";
      }

      return (
        plan.classes
          ?.map((item) => item.class?.name)
          .filter(Boolean)
          .join(", ") || "-"
      );
    },
  },
  {
    id: "items",
    accessorFn: plan => plan.items?.length ?? 0,
    enableHiding: true,
    header: "Fee Items",
    cell: ({ row }) => {
      return row.original.items?.length ?? 0;
    },
  },
  {
    accessorKey: "active",
    header: "Status",
    cell: ({ row }) => (row.original.active ? "Active" : "Inactive"),
  },

  {
    id: "actions",
    header: "",
    cell: ({ row }) => (
      <FeePlanActions
        feePlanId={row.original.id}
        active={row.original.active}
        feePlanName={row.original.name}
      />
    ),
  },
];
