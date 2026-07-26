import Link from 'next/link';

const categories = [
  ['Account', 'Name, email, mobile number, role, credential hashes and account-security events.', 'Create, secure and support the account.'],
  ['Consent', 'Purpose, policy version, grant or withdrawal, and time.', 'Prove and enforce the choices you make.'],
  ['Care navigation', 'Structured fever inputs, safety flags and optional vital signs.', 'Produce informational routing and human escalation. Raw intake is not written to application logs.'],
  ['Workflow records', 'Journey state, risk band, rule/model version and action status.', 'Safety traceability, follow-up and review.'],
  ['Operations', 'Opaque references, outcomes, latency, errors and audit events.', 'Reliability, security and incident investigation without raw health text.'],
] as const;

export default function PrivacyPolicyPage() {
  const contact = process.env.PRIVACY_CONTACT_EMAIL?.trim();
  return (
    <main className="min-h-screen bg-gradient-to-br from-sky-50 via-white to-cyan-50 px-4 py-12">
      <article className="mx-auto max-w-4xl rounded-3xl border border-sky-100 bg-white p-6 shadow-xl shadow-sky-100/40 sm:p-10">
        <p className="text-sm font-bold uppercase tracking-[0.16em] text-[#0b6f73]">Dawki privacy notice · prototype</p>
        <h1 className="mt-3 text-3xl font-bold text-slate-900 sm:text-4xl">How Zentro handles personal data</h1>
        <p className="mt-4 leading-7 text-slate-600">
          Effective 21 July 2026. Zentro currently operates as a development prototype. A deploying clinic must
          publish its legal identity, purposes, jurisdiction, retention schedule, processors, grievance contact,
          and approved clinical boundary before real-patient use.
        </p>

        <h2 className="mt-9 text-xl font-bold text-slate-900">Data and purposes</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead><tr className="border-b border-slate-200"><th className="p-3">Category</th><th className="p-3">Data</th><th className="p-3">Purpose</th></tr></thead>
            <tbody>{categories.map(([category, data, purpose]) => <tr key={category} className="border-b border-slate-100 align-top"><td className="p-3 font-semibold text-slate-800">{category}</td><td className="p-3 text-slate-600">{data}</td><td className="p-3 text-slate-600">{purpose}</td></tr>)}</tbody>
          </table>
        </div>

        <section className="mt-8 space-y-3 text-sm leading-6 text-slate-600">
          <h2 className="text-xl font-bold text-slate-900">Choices, sharing and retention</h2>
          <p>Consent is recorded separately for care navigation, telehealth and communications. You may withdraw it through authenticated privacy controls. Withdrawal stops new consent-dependent processing but may not remove records retained under applicable law.</p>
          <p>No external AI, public video service, messaging provider or hosted vector service is approved to receive real patient health data in this prototype. Clinical generative-AI processing is disabled.</p>
          <p>Prototype operational events are retained for 90 days and completed operational actions for 365 days. The complete engineering schedule is versioned; a clinic-specific medical-record schedule is mandatory before patient activation.</p>
          <p>You may download the Zentro-managed portion of your data or submit access, correction and erasure requests after signing in. Verified requests target a response within 30 days. Legal or clinical holds must be explained in the recorded outcome.</p>
        </section>

        <section className="mt-8 rounded-2xl bg-slate-50 p-5 text-sm leading-6 text-slate-600">
          <h2 className="text-lg font-bold text-slate-900">Contact and grievance</h2>
          {contact ? <p className="mt-2">Privacy and grievance contact: <a className="font-semibold text-[#0b6f73]" href={`mailto:${contact}`}>{contact}</a>.</p> : <p className="mt-2 font-semibold text-amber-800">A production privacy/grievance contact has not been appointed. This blocks patient activation.</p>}
          <p className="mt-2">You can also use the <Link className="font-semibold text-[#0b6f73]" href="/contact">contact page</Link>. Authenticated users can manage consent and requests in <Link className="font-semibold text-[#0b6f73]" href="/privacy">Privacy controls</Link>.</p>
        </section>
      </article>
    </main>
  );
}
