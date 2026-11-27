import {
  ArrowDownToLine,
  ArrowUpRight,
  ChartNoAxesCombined,
  ClipboardList,
  Package,
  ShoppingBag,
  Wallet,
} from "lucide-react";

const summaryCards = [
  { label: "Stock received", detail: "Today's incoming products", icon: Package },
  { label: "Products sold", detail: "Today's sales quantity", icon: ShoppingBag },
  { label: "To return", detail: "Remaining stock today", icon: ArrowDownToLine },
  { label: "Sales revenue", detail: "Today's recorded sales", icon: Wallet },
];

export default function DashboardPage() {
  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium uppercase tracking-[0.12em] text-orange-700">Today&apos;s overview</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">
            Good morning
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-stone-500 sm:text-base">
            Here&apos;s your bakery sales overview for today.
          </p>
        </div>
        <div className="inline-flex w-fit items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm text-stone-600 shadow-sm">
          <span className="size-2 rounded-full bg-emerald-500" />
          Daily overview
        </div>
      </section>

      <section aria-label="Today's summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map(({ label, detail, icon: Icon }) => (
          <article key={label} className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm shadow-stone-200/40">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-stone-500">{label}</p>
                <p className="mt-4 text-3xl font-semibold tracking-tight text-stone-900">—</p>
              </div>
              <div className="rounded-xl bg-orange-50 p-2.5 text-orange-700">
                <Icon aria-hidden="true" className="size-5" />
              </div>
            </div>
            <p className="mt-3 text-xs text-stone-400">{detail}</p>
          </article>
        ))}
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.55fr_1fr]">
        <article className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm shadow-stone-200/40 sm:p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-semibold text-stone-900">Sales activity</h2>
              <p className="mt-1 text-sm text-stone-500">A quick look at your daily performance</p>
            </div>
            <div className="rounded-xl bg-stone-50 p-2.5 text-stone-500">
              <ChartNoAxesCombined aria-hidden="true" className="size-5" />
            </div>
          </div>
          <div className="mt-6 flex min-h-56 flex-col items-center justify-center rounded-xl border border-dashed border-stone-200 bg-stone-50/70 px-6 text-center">
            <div className="rounded-full bg-white p-3 text-stone-400 shadow-sm">
              <ChartNoAxesCombined aria-hidden="true" className="size-5" />
            </div>
            <p className="mt-3 text-sm font-medium text-stone-700">Your activity will appear here</p>
            <p className="mt-1 max-w-sm text-sm leading-5 text-stone-500">
              Once daily sales are recorded, this space will show your sales trend.
            </p>
          </div>
        </article>

        <article className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm shadow-stone-200/40 sm:p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-semibold text-stone-900">Recent sales</h2>
              <p className="mt-1 text-sm text-stone-500">The latest shop visits</p>
            </div>
            <div className="rounded-xl bg-stone-50 p-2.5 text-stone-500">
              <ClipboardList aria-hidden="true" className="size-5" />
            </div>
          </div>
          <div className="mt-6 flex min-h-56 flex-col items-center justify-center rounded-xl border border-dashed border-stone-200 px-6 text-center">
            <ShoppingBag aria-hidden="true" className="size-6 text-stone-300" />
            <p className="mt-3 text-sm font-medium text-stone-700">No sales recorded yet</p>
            <p className="mt-1 max-w-xs text-sm leading-5 text-stone-500">
              Sales entries will show here after they are added.
            </p>
          </div>
        </article>
      </section>

      <section className="rounded-2xl border border-orange-100 bg-orange-50/70 p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-stone-900">Ready to get started?</p>
            <p className="mt-1 text-sm text-stone-600">Choose a section from the menu to manage your bakery day.</p>
          </div>
          <div className="flex flex-wrap gap-2 text-sm font-medium">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-2 text-stone-600 shadow-sm">
              Products <ArrowUpRight aria-hidden="true" className="size-3.5" />
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-2 text-stone-600 shadow-sm">
              Daily stock <ArrowUpRight aria-hidden="true" className="size-3.5" />
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
