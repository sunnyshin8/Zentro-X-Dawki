import Link from 'next/link';

const sections = [
  {
    title: 'Informational service',
    body: 'Dawki supports health-workflow navigation and presents general, source-backed information. It is not a medical professional and does not provide a diagnosis, prescription, dosage, or patient-specific treatment decision.',
  },
  {
    title: 'Clinical responsibility',
    body: 'Each healthcare organisation deploying Dawki must appoint an accountable clinical safety owner and qualified reviewers. Clinical protocols and medication content remain unavailable until approved for that organisation and jurisdiction.',
  },
  {
    title: 'Human review',
    body: 'Urgent, emergency, uncertain, and otherwise high-risk cases are intended for human review. Healthcare professionals remain responsible for reviewing information and making clinical decisions.',
  },
  {
    title: 'Emergencies',
    body: 'Do not rely on Dawki for emergency care. If someone may be in immediate danger or seriously unwell, contact the applicable local emergency service immediately.',
  },
  {
    title: 'Medication information',
    body: 'Medication records must pass Dawki’s source, version, expiry, and clinic approval controls before publication. General medication information must not be treated as a recommendation to start, stop, or change a medicine.',
  },
  {
    title: 'Privacy and consent',
    body: 'A deploying healthcare organisation must configure consent, access, retention, and privacy controls appropriate to its jurisdiction before processing real patient information.',
  },
];

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-sky-50 via-white to-cyan-50 px-4 py-12">
      <article className="mx-auto max-w-3xl rounded-3xl border border-sky-100 bg-white/90 p-6 shadow-xl shadow-sky-100/50 sm:p-10">
        <p className="mb-3 text-sm font-semibold uppercase tracking-[0.18em] text-blue-600">
          Dawki MVP
        </p>
        <h1 className="text-3xl font-bold text-slate-900 sm:text-4xl">Terms and clinical-use boundary</h1>
        <p className="mt-4 text-sm leading-6 text-slate-600">
          Effective 18 July 2026. These MVP terms describe the minimum safety boundary and must be
          supplemented by deployment-specific legal, privacy, and clinical terms before production use.
        </p>

        <div className="mt-8 space-y-7">
          {sections.map((section) => (
            <section key={section.title}>
              <h2 className="text-lg font-semibold text-slate-900">{section.title}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">{section.body}</p>
            </section>
          ))}
        </div>

        <div className="mt-10 border-t border-slate-200 pt-6 text-sm text-slate-600">
          Questions about a deployment should be sent through the{' '}
          <Link href="/contact" className="font-semibold text-blue-600 hover:text-blue-700">
            contact page
          </Link>.
        </div>
      </article>
    </main>
  );
}

