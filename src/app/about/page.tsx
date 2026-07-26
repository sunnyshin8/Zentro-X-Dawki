import Link from 'next/link';

const careFlow = [
  {
    step: '01',
    title: 'Start in seconds',
    detail: 'Describe what you need through one clear entry point  without searching across disconnected tools.',
  },
  {
    step: '02',
    title: 'Reach the right workflow',
    detail: 'Dawki helps route you to structured intake, an appointment, telehealth, support, or urgent instructions.',
  },
  {
    step: '03',
    title: 'Stay connected to care',
    detail: 'Follow appointments, clinician review, consultation summaries, and next steps from the same account.',
  },
];

const principles = [
  ['Accessible by design', 'A simple, responsive experience intended to work wherever a supported internet connection is available.'],
  ['Human care at the centre', 'Dawki assists with navigation and workflow intelligence; qualified clinicians remain responsible for clinical decisions.'],
  ['Safety before speed', 'Red-flag screening, clear escalation paths, consent, role-based access, and traceable actions are built into the flow.'],
  ['One connected journey', 'Appointments, telehealth, clinician verification, follow-up, and support belong to one continuous care experience.'],
];

export default function About() {
  return (
    <main className="min-h-screen bg-[#f4f8f8] px-4 pb-20 pt-28 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <section className="overflow-hidden rounded-[2rem] border border-[#d8e6e7] bg-[#123f45] px-6 py-12 text-white shadow-[0_24px_70px_rgba(20,62,68,0.16)] sm:px-10 lg:px-14 lg:py-16">
          <div className="max-w-4xl">
            <p className="mb-5 text-sm font-bold uppercase tracking-[0.18em] text-[#82d8cf]">About Zentro + Dawki</p>
            <h1 className="max-w-4xl text-4xl font-extrabold leading-[1.08] tracking-[-0.04em] sm:text-5xl lg:text-6xl">
              Making healthcare reachable from anywhere, in seconds.
            </h1>
            <p className="mt-6 max-w-3xl text-lg leading-8 text-[#d4e5e6] sm:text-xl">
              Our motive is simple: one clear action should connect a person to the right healthcare
              workflow  whether that means starting a safe intake, finding an appointment, joining a
              video consultation, or reaching a human professional.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link href="/dashboard" className="rounded-xl bg-white px-6 py-3.5 text-center font-bold text-[#123f45] transition hover:bg-[#eaf7f5]">
                Open your care dashboard
              </Link>
              <Link href="/services" className="rounded-xl border border-[#72b8b4] px-6 py-3.5 text-center font-bold text-white transition hover:bg-white/10">
                Explore connected services
              </Link>
            </div>
          </div>
        </section>

        <section className="grid gap-6 py-14 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-[#147b70]">Our mission</p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-[-0.03em] text-[#17383e] sm:text-4xl">
              Remove the distance between needing care and taking the next safe step.
            </h2>
          </div>
          <div className="space-y-5 text-lg leading-8 text-[#536d72]">
            <p>
              Healthcare often feels fragmented: one place for questions, another for booking, a
              different link for video care, and no simple way to understand what happens next.
              Zentro brings those moments together in a single digital journey.
            </p>
            <p>
              Dawki is the health-workflow intelligence layer inside that journey. It observes the
              request, applies deterministic safety boundaries, and guides the user toward an
              appropriate operational action. It is designed for informational navigation  not
              autonomous diagnosis, prescribing, or treatment decisions.
            </p>
          </div>
        </section>

        <section className="rounded-[2rem] border border-[#d8e6e7] bg-white p-6 shadow-[0_16px_45px_rgba(27,66,73,0.08)] sm:p-9 lg:p-11">
          <div className="max-w-2xl">
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-[#147b70]">One connected action</p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-[-0.03em] text-[#17383e]">From intent to care pathway</h2>
            <p className="mt-3 leading-7 text-[#60787d]">A shorter path should still be a safe and accountable path.</p>
          </div>
          <div className="mt-9 grid gap-4 md:grid-cols-3">
            {careFlow.map((item) => (
              <article key={item.step} className="rounded-2xl border border-[#dfe9ea] bg-[#f7fafa] p-6">
                <span className="text-sm font-extrabold tracking-[0.12em] text-[#17877d]">{item.step}</span>
                <h3 className="mt-4 text-xl font-bold text-[#1b4147]">{item.title}</h3>
                <p className="mt-2 leading-7 text-[#657b80]">{item.detail}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="py-14">
          <div className="max-w-2xl">
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-[#147b70]">What guides us</p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-[-0.03em] text-[#17383e]">Fast access, built on trust</h2>
          </div>
          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {principles.map(([title, detail]) => (
              <article key={title} className="rounded-2xl border border-[#dbe7e8] bg-white p-7">
                <h3 className="text-xl font-bold text-[#1b4147]">{title}</h3>
                <p className="mt-2 leading-7 text-[#657b80]">{detail}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="grid gap-6 rounded-[2rem] border border-[#cfe2e1] bg-[#eaf5f3] p-7 sm:p-10 lg:grid-cols-[1fr_auto] lg:items-center">
          <div>
            <h2 className="text-2xl font-extrabold tracking-[-0.02em] text-[#17383e]">Healthcare access should feel immediate  not uncertain.</h2>
            <p className="mt-3 max-w-3xl leading-7 text-[#526f73]">
              Zentro’s long-term vision is to help clinics and care teams deliver a faster, more
              coordinated digital front door while preserving privacy, human oversight, and clear
              clinical responsibility.
            </p>
            <p className="mt-4 text-sm leading-6 text-[#6b8084]">
              Zentro and Dawki provide informational and workflow support. They do not replace
              emergency services or qualified medical diagnosis and treatment.
            </p>
          </div>
          <Link href="/contact" className="rounded-xl bg-[#147b70] px-6 py-3.5 text-center font-bold text-white transition hover:bg-[#0f665e]">
            Connect with Zentro
          </Link>
        </section>
      </div>
    </main>
  );
}
