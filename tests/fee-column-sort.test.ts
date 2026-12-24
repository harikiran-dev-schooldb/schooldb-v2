import assert from "node:assert/strict";
import test from "node:test";
import { nextColumnSort, sortColumnRows } from "../src/lib/column-sort.ts";
import { parseFeeColumnSort, paymentOrderBy, outstandingSortColumns, PAYMENT_SORT_COLUMNS } from "../src/features/fees/fee-table-sort.ts";

test("fee header cycles ascending, descending and original order", () => {
  const asc = nextColumnSort(null, "amount");
  const desc = nextColumnSort(asc, "amount");
  assert.deepEqual(asc, { column: "amount", direction: "asc" });
  assert.deepEqual(desc, { column: "amount", direction: "desc" });
  assert.equal(nextColumnSort(desc, "amount"), null);
  assert.deepEqual(nextColumnSort(desc, "student"), { column: "student", direction: "asc" });
});

test("fee amounts sort numerically before pagination and retain missing values last", () => {
  const rows = [{ amount: 100 }, { amount: null }, { amount: 2 }, { amount: 10 }];
  const columns = { amount: (r: typeof rows[number]) => r.amount };
  assert.deepEqual(sortColumnRows(rows, { column: "amount", direction: "asc" }, columns).slice(0, 2).map(r => r.amount), [2, 10]);
  assert.deepEqual(sortColumnRows(rows, { column: "amount", direction: "desc" }, columns).map(r => r.amount), [100, 10, 2, null]);
  assert.deepEqual(rows.map(r => r.amount), [100, null, 2, 10]);
  assert.deepEqual(sortColumnRows(rows, null, columns), rows);
});

test("fee dates and class names use chronological and academic ordering", () => {
  const rows = [{ date: new Date("2027-01-01"), class: "X" }, { date: new Date("2026-12-01"), class: "LKG" }, { date: new Date("2026-01-01"), class: "II" }];
  assert.deepEqual(sortColumnRows(rows, { column: "date", direction: "asc" }, { date: r => r.date }).map(r => r.class), ["II", "LKG", "X"]);
  assert.deepEqual(sortColumnRows(rows, { column: "class", direction: "asc" }, { class: r => r.class }).map(r => r.class), ["LKG", "II", "X"]);
});

test("outstanding balance uses numeric decimal values and clamps overpayments", () => {
  const row = (payable: string, paid: string) => ({ name: "Term 1", dueDate: new Date(), payableAmount: { toString: () => payable }, paidAmount: { toString: () => paid }, status: "DUE", studentFeeItem: { feeCategory: { name: "Tuition" }, studentFee: { studentEnrollment: { student: { fullName: "A" }, class: { name: "X" } } } } });
  const rows = [row("100", "90"), row("2", "0"), row("20", "25")];
  assert.deepEqual(sortColumnRows(rows, { column: "outstanding", direction: "asc" }, outstandingSortColumns).map(outstandingSortColumns.outstanding), [0, 2, 10]);
});

test("fee API sorting validates allowlisted columns and directions", () => {
  assert.equal(parseFeeColumnSort(new URLSearchParams(), PAYMENT_SORT_COLUMNS), null);
  assert.deepEqual(parseFeeColumnSort(new URLSearchParams("sortBy=amount&sortOrder=desc"), PAYMENT_SORT_COLUMNS), { column: "amount", direction: "desc" });
  assert.throws(() => parseFeeColumnSort(new URLSearchParams("sortBy=__proto__"), PAYMENT_SORT_COLUMNS));
  assert.throws(() => parseFeeColumnSort(new URLSearchParams("sortBy=amount&sortOrder=invalid"), PAYMENT_SORT_COLUMNS));
  assert.throws(() => paymentOrderBy({ column: "__proto__", direction: "asc" }));
});

test("payment API sorts globally with deterministic tie breakers", () => {
  assert.deepEqual(paymentOrderBy(null), [{ paymentDate: "desc" }, { id: "desc" }]);
  assert.deepEqual(paymentOrderBy({ column: "amount", direction: "asc" }), [{ amount: "asc" }, { id: "asc" }]);
  assert.deepEqual(paymentOrderBy({ column: "allocationCount", direction: "desc" }), [{ allocations: { _count: "desc" } }, { id: "asc" }]);
});
