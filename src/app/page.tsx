import Link from "next/link";

const FEATURES = [
  {
    title: "Clients & deals",
    body: "A CRM that knows which clients are exports and which are domestic, with a stage-weighted pipeline in every currency.",
  },
  {
    title: "Proposals & eSign",
    body: "Send proposals, track expiry, and collect typed e-signatures fingerprinted against tampering.",
  },
  {
    title: "Projects, tasks & time",
    body: "Plan delivery, run a timer, and watch budget burn and effective hourly rate update live.",
  },
  {
    title: "Export-ready invoices",
    body: "Zero-rated under your LUT with the right declaration, purpose code and INR value. CGST/SGST or IGST for Indian clients.",
  },
  {
    title: "FIRA & FX tracking",
    body: "Every foreign payment needs a FIRA. CoLocal chases the missing ones and books your real FX gain or loss.",
  },
  {
    title: "Financials & runway",
    body: "Revenue, expenses, margin and a 60-day cash forecast that learns how late each client actually pays.",
  },
  { title: "Team chat & notes", body: "Channels, notes and OKRs next to the work, not in another tab." },
  {
    title: "Automations",
    body: "Rules for overdue invoices, LUT renewals, missing FIRAs and expiring proposals, surfaced every morning.",
  },
  {
    title: "AI assistant",
    body: "Turn a client's email into a draft invoice, or ask how your month went. Personal details are stripped first.",
  },
];

const STEPS = [
  {
    n: "01",
    title: "Add a client",
    body: "Pick their country and currency. CoLocal decides the GST treatment for you.",
  },
  {
    n: "02",
    title: "Do the work",
    body: "Projects, tasks, meetings in their timezone, time tracking, contracts.",
  },
  {
    n: "03",
    title: "Invoice & get paid",
    body: "Export invoice under LUT, compare payout routes, record the FIRA. Done.",
  },
];

export default function Landing() {
  return (
    <div className="relative overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="animate-drift absolute -left-40 -top-40 h-[34rem] w-[34rem] rounded-full bg-[radial-gradient(circle_at_center,#fdba74_0%,transparent_65%)] opacity-60 blur-2xl" />
        <div className="animate-drift absolute -right-32 top-24 h-[30rem] w-[30rem] rounded-full bg-[radial-gradient(circle_at_center,#93c5fd_0%,transparent_65%)] opacity-50 blur-2xl [animation-delay:-6s]" />
        <div className="animate-drift absolute left-1/3 top-[42rem] h-[26rem] w-[26rem] rounded-full bg-[radial-gradient(circle_at_center,#fca5a5_0%,transparent_65%)] opacity-35 blur-2xl [animation-delay:-12s]" />
      </div>

      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <Link href="/" className="font-display text-3xl tracking-tight">
          CoLocal
        </Link>
        <nav aria-label="Primary" className="flex items-center gap-6 text-sm">
          <a href="#features" className="hidden hover:underline sm:inline">
            Features
          </a>
          <a href="#compliance" className="hidden hover:underline sm:inline">
            Export compliance
          </a>
          <Link
            href="/workspace"
            className="rounded-full bg-ink px-4 py-2 font-medium text-white hover:bg-ink/90"
          >
            Open workspace
          </Link>
        </nav>
      </header>

      <main id="main">
        <section className="mx-auto max-w-6xl px-6 pb-24 pt-16 text-center sm:pt-28">
          <p className="mx-auto inline-flex items-center gap-2 rounded-full border border-line bg-white/70 px-4 py-1.5 text-xs font-medium text-muted backdrop-blur">
            Built for Indian freelancers & agencies with clients abroad
          </p>
          <h1 className="mx-auto mt-8 max-w-4xl font-display text-5xl leading-[1.05] tracking-tight sm:text-7xl">
            Work locally. <span className="italic text-accent">Bill globally.</span> Stay compliant.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted">
            CoLocal is one workspace for your clients, projects, contracts and money, and the only one that
            handles LUT invoices, FIRAs, purpose codes and FX for you.
          </p>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <Link
              href="/workspace"
              className="rounded-full bg-ink px-6 py-3 text-sm font-medium text-white hover:bg-ink/90"
            >
              Try the live demo
            </Link>
            <a
              href="#compliance"
              className="rounded-full border border-line bg-white/70 px-6 py-3 text-sm font-medium backdrop-blur hover:bg-white"
            >
              See how compliance works
            </a>
          </div>
          <p className="mt-4 text-xs text-muted">No sign-up. Your data stays in your browser.</p>
        </section>

        <section aria-labelledby="problem" className="mx-auto max-w-6xl px-6 pb-24">
          <div className="grid gap-8 rounded-3xl border border-line bg-white/70 p-8 backdrop-blur sm:grid-cols-3 sm:p-12">
            <h2 id="problem" className="font-display text-4xl leading-tight sm:col-span-1">
              Foreign clients pay well. The paperwork doesn’t.
            </h2>
            <ul className="grid gap-6 text-sm sm:col-span-2 sm:grid-cols-2">
              <li>
                <p className="font-semibold">Missing FIRAs</p>
                <p className="mt-1 text-muted">
                  Every export receipt needs one. Most freelancers find the gaps at filing time.
                </p>
              </li>
              <li>
                <p className="font-semibold">Expired LUTs</p>
                <p className="mt-1 text-muted">Lapse once and your next export invoice owes 18% IGST.</p>
              </li>
              <li>
                <p className="font-semibold">Hidden FX costs</p>
                <p className="mt-1 text-muted">
                  Platforms differ by 2–7% on the same payment. Few people compare.
                </p>
              </li>
              <li>
                <p className="font-semibold">Ten disconnected tools</p>
                <p className="mt-1 text-muted">
                  CRM, docs, timers, invoices, spreadsheets, chat. None of them talk to each other.
                </p>
              </li>
            </ul>
          </div>
        </section>

        <section id="features" aria-labelledby="features-title" className="mx-auto max-w-6xl px-6 pb-24">
          <h2 id="features-title" className="max-w-2xl font-display text-5xl leading-tight">
            Everything your client business runs on.
          </h2>
          <div className="mt-12 grid gap-px overflow-hidden rounded-3xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="bg-paper p-8">
                <h3 className="text-base font-semibold">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{f.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="compliance" aria-labelledby="compliance-title" className="bg-ink py-24 text-white">
          <div className="mx-auto grid max-w-6xl gap-12 px-6 lg:grid-cols-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-orange-300">
                Export compliance engine
              </p>
              <h2 id="compliance-title" className="mt-4 font-display text-5xl leading-tight">
                The rules, worked out for you.
              </h2>
              <p className="mt-6 text-white/75">
                Every rule CoLocal applies is plain, tested code: the AI explains things, but never decides
                your tax treatment.
              </p>
            </div>
            <dl className="grid gap-6 sm:grid-cols-2">
              {[
                [
                  "Zero-rated under LUT",
                  "Foreign client + valid LUT means no IGST, and the declaration is printed for you.",
                ],
                [
                  "One-year payment rule",
                  "Warns at 270 days and flags breaches at 365, before IGST and interest apply.",
                ],
                ["FIRA chaser", "Paid but no FIRA after 15 days? It's on your dashboard."],
                [
                  "Payout comparator",
                  "SWIFT, Wise, Payoneer, PayPal or Skydo: see the rupees that actually land.",
                ],
              ].map(([t, d]) => (
                <div key={t} className="rounded-2xl border border-white/15 p-6">
                  <dt className="font-semibold">{t}</dt>
                  <dd className="mt-2 text-sm text-white/70">{d}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section aria-labelledby="how" className="mx-auto max-w-6xl px-6 py-24">
          <h2 id="how" className="font-display text-5xl">
            Three steps. No accountant panic.
          </h2>
          <ol className="mt-12 grid gap-8 sm:grid-cols-3">
            {STEPS.map((s) => (
              <li key={s.n} className="border-t border-ink pt-6">
                <p className="font-display text-3xl text-accent">{s.n}</p>
                <h3 className="mt-2 text-lg font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm text-muted">{s.body}</p>
              </li>
            ))}
          </ol>
          <div className="mt-20 rounded-3xl bg-accent-soft p-10 text-center sm:p-16">
            <h2 className="font-display text-4xl sm:text-5xl">Ready when your next client is.</h2>
            <Link
              href="/workspace"
              className="mt-8 inline-block rounded-full bg-ink px-6 py-3 text-sm font-medium text-white hover:bg-ink/90"
            >
              Open the workspace
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-4 px-6 py-8 text-xs text-muted">
          <p>© {new Date().getFullYear()} CoLocal</p>
          <p>General information, not tax advice. Confirm filings with a chartered accountant.</p>
        </div>
      </footer>
    </div>
  );
}
