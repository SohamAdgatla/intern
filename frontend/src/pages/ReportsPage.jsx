import MedicalReportUpload from "../components/MedicalReportUpload";

export default function ReportsPage({ userName, onBack }) {
  return (
    <div className="min-h-screen bg-slate-100/80 dark:bg-slate-900">
      <header className="border-b border-slate-200 bg-white/80 px-4 py-4 backdrop-blur-md dark:border-slate-700 dark:bg-slate-900/80">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <button type="button" onClick={onBack} className="text-sm font-semibold text-clinical-700 dark:text-clinical-300">
            ← Back to dashboard
          </button>
          <h1 className="font-display text-xl font-semibold text-story-trust dark:text-white">
            My medical reports
          </h1>
          <div className="w-20" />
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8">
        <div className="mb-6 rounded-3xl bg-gradient-to-r from-clinical-600 to-story-trust p-6 text-white shadow-lg shadow-clinical-500/20">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-clinical-100">Personal health summary</p>
          <h2 className="mt-2 font-display text-3xl font-semibold">
            {userName ? `Welcome, ${userName}` : "Welcome"}
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-clinical-50">
            Upload a recent medical report or paste your lab values to get a simple explanation of what the results mean.
          </p>
        </div>

        <MedicalReportUpload />
      </main>
    </div>
  );
}
