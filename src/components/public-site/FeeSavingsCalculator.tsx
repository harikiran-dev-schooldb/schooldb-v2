"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, IndianRupee, ShieldCheck, TrendingDown } from "lucide-react";

function formatInr(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function FeeSavingsCalculator() {
  const [students, setStudents] = useState(500);
  const [annualFee, setAnnualFee] = useState(25000);
  const [onlineShare, setOnlineShare] = useState(70);
  const [gatewayFeePct, setGatewayFeePct] = useState(2.3);

  const metrics = useMemo(() => {
    const totalAnnualFees = students * annualFee;
    const onlineVolume = totalAnnualFees * (onlineShare / 100);
    const annualGatewayCost = onlineVolume * (gatewayFeePct / 100);
    const threeYearSavings = annualGatewayCost * 3;
    return { totalAnnualFees, onlineVolume, annualGatewayCost, threeYearSavings };
  }, [students, annualFee, onlineShare, gatewayFeePct]);

  return (
    <section
      id="savings-calculator"
      className="scroll-mt-24 border-y border-slate-200 bg-gradient-to-br from-[#F0FDF9] via-white to-[#EEF2FF] px-4 py-16 sm:px-6 lg:px-8 lg:py-20"
    >
      <div className="mx-auto max-w-6xl">
        <div data-public-reveal className="max-w-2xl">
          <p className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold uppercase tracking-[0.14em] text-emerald-700">
            <IndianRupee className="size-3.5" />
            Fee Gateway Savings Calculator
          </p>
          <h2 className="mt-4 text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">
            Stop losing ~2% on every school fee payment.
          </h2>
          <p className="mt-3 text-base leading-7 text-slate-600">
            See how much your school keeps every year using SchoolDB&apos;s built-in{" "}
            <strong className="text-slate-900">Direct UPI (₹0 fee)</strong> instead of a
            standard payment gateway charging 1.95% + GST.
          </p>
        </div>

        <div data-public-reveal className="mt-10 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="space-y-6 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-8">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="calc-students" className="font-semibold text-slate-800">
                  Total students
                </label>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-bold tabular-nums text-slate-900">
                  {students.toLocaleString("en-IN")}
                </span>
              </div>
              <input
                id="calc-students"
                type="range"
                min={100}
                max={5000}
                step={50}
                value={students}
                onChange={(e) => setStudents(Number(e.target.value))}
                className="w-full accent-[#2345C8]"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="calc-fee" className="font-semibold text-slate-800">
                  Average annual fee per student
                </label>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-bold tabular-nums text-slate-900">
                  {formatInr(annualFee)}
                </span>
              </div>
              <input
                id="calc-fee"
                type="range"
                min={5000}
                max={150000}
                step={1000}
                value={annualFee}
                onChange={(e) => setAnnualFee(Number(e.target.value))}
                className="w-full accent-[#2345C8]"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="calc-online" className="font-semibold text-slate-800">
                  Share of fees paid online
                </label>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-bold tabular-nums text-slate-900">
                  {onlineShare}%
                </span>
              </div>
              <input
                id="calc-online"
                type="range"
                min={20}
                max={100}
                step={5}
                value={onlineShare}
                onChange={(e) => setOnlineShare(Number(e.target.value))}
                className="w-full accent-[#2345C8]"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="calc-rate" className="font-semibold text-slate-800">
                  Current gateway fee (incl. 18% GST)
                </label>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-bold tabular-nums text-slate-900">
                  {gatewayFeePct.toFixed(2)}%
                </span>
              </div>
              <input
                id="calc-rate"
                type="range"
                min={0.5}
                max={3.0}
                step={0.05}
                value={gatewayFeePct}
                onChange={(e) => setGatewayFeePct(Number(e.target.value))}
                className="w-full accent-[#2345C8]"
              />
              <p className="text-xs text-slate-500">
                Typical Indian PG rate is 1.95% + 18% GST ≈ 2.30%.
              </p>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-4 rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-600 to-teal-700 p-6 text-white shadow-lg sm:p-8">
            <div className="space-y-5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-emerald-100">
                <ShieldCheck className="size-4" />
                With SchoolDB Direct UPI (₹0)
              </div>

              <div>
                <p className="text-sm text-emerald-100">Estimated savings per year</p>
                <p className="mt-1 text-4xl font-black tracking-tight tabular-nums sm:text-5xl">
                  {formatInr(metrics.annualGatewayCost)}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-2xl bg-white/10 p-4 text-sm backdrop-blur-xs">
                <div>
                  <p className="text-xs text-emerald-100">Online fee volume</p>
                  <p className="mt-1 font-bold tabular-nums">
                    {formatInr(metrics.onlineVolume)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-emerald-100">3-year savings</p>
                  <p className="mt-1 font-bold tabular-nums">
                    {formatInr(metrics.threeYearSavings)}
                  </p>
                </div>
              </div>

              <p className="flex items-center gap-2 text-xs leading-5 text-emerald-50">
                <TrendingDown className="size-4 shrink-0" />
                Even optional Cashfree or Easebuzz checkout can be toggled on/off anytime by your Super Admin.
              </p>
            </div>

            <Link
              href="#demo"
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-white px-5 text-sm font-bold text-emerald-800 shadow-sm transition hover:bg-emerald-50"
            >
              Book a demo &amp; switch to ₹0 Direct UPI
              <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
