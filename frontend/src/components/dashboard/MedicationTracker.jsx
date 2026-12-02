import { useMemo, useState } from "react";
import { addMedication, stopMedication } from "../../api/medications";
import { formatShortDate } from "../../utils/formatters";

const EMPTY_FORM = {
  medication_name: "",
  dose_value: "",
  dose_unit: "",
  frequency_text: "",
  route: "oral",
};

export default function MedicationTracker({ events, onChanged }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [busyMedicationId, setBusyMedicationId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const medications = useMemo(
    () =>
      (events || [])
        .filter((e) => e.resource_type === "medication")
        .sort((a, b) => new Date(b.sort_datetime) - new Date(a.sort_datetime)),
    [events]
  );

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await addMedication({
        ...form,
        dose_value: form.dose_value || null,
      });
      setForm(EMPTY_FORM);
      setNotice("Medication added to your health record.");
      await onChanged?.();
    } catch (err) {
      setError(err.message || "Could not add this medication.");
    } finally {
      setSaving(false);
    }
  };

  const handleStop = async (medication) => {
    if (!window.confirm(`Stop tracking ${medication.title} as an active medication?`)) return;
    setBusyMedicationId(medication.resource_id);
    setError("");
    setNotice("");
    try {
      await stopMedication(medication.resource_id);
      setNotice(`${medication.title} was marked as stopped. Its history is preserved.`);
      await onChanged?.();
    } catch (err) {
      setError(err.message || "Could not update this medication.");
    } finally {
      setBusyMedicationId(null);
    }
  };

  return (
    <section className="dashboard-card p-6" aria-labelledby="meds-heading">
      <h3 id="meds-heading" className="font-display text-lg font-semibold text-story-trust dark:text-white">
        Medication tracker
      </h3>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        Your medicines, dosages, and adherence over time.
      </p>

      <form onSubmit={handleSubmit} className="mt-5 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900/40">
        <h4 className="font-semibold text-story-trust dark:text-white">Add a medication</h4>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium text-slate-700 dark:text-slate-200 sm:col-span-2">
            Medication name <span aria-hidden="true">*</span>
            <input
              required
              maxLength={256}
              value={form.medication_name}
              onChange={(event) => setForm({ ...form, medication_name: event.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal dark:border-slate-600 dark:bg-slate-800"
              placeholder="e.g. Metformin"
            />
          </label>
          <label className="text-sm font-medium text-slate-700 dark:text-slate-200">
            Dose
            <input
              type="number"
              min="0.0001"
              step="any"
              value={form.dose_value}
              onChange={(event) => setForm({ ...form, dose_value: event.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal dark:border-slate-600 dark:bg-slate-800"
              placeholder="Optional"
            />
          </label>
          <label className="text-sm font-medium text-slate-700 dark:text-slate-200">
            Dose unit
            <input
              maxLength={32}
              value={form.dose_unit}
              onChange={(event) => setForm({ ...form, dose_unit: event.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal dark:border-slate-600 dark:bg-slate-800"
              placeholder="e.g. mg"
            />
          </label>
          <label className="text-sm font-medium text-slate-700 dark:text-slate-200">
            How often
            <input
              maxLength={128}
              value={form.frequency_text}
              onChange={(event) => setForm({ ...form, frequency_text: event.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal dark:border-slate-600 dark:bg-slate-800"
              placeholder="e.g. Once daily"
            />
          </label>
          <label className="text-sm font-medium text-slate-700 dark:text-slate-200">
            Route
            <select
              value={form.route}
              onChange={(event) => setForm({ ...form, route: event.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal dark:border-slate-600 dark:bg-slate-800"
            >
              <option value="oral">By mouth</option>
              <option value="inhaled">Inhaled</option>
              <option value="topical">On skin</option>
              <option value="injection">Injection</option>
              <option value="other">Other</option>
            </select>
          </label>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="mt-4 rounded-xl bg-clinical-600 px-4 py-2 text-sm font-semibold text-white hover:bg-clinical-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saving ? "Saving…" : "Add medication"}
        </button>
      </form>

      {error && <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
      {notice && <p role="status" className="mt-3 text-sm text-clinical-700 dark:text-clinical-300">{notice}</p>}

      {medications.length === 0 ? (
        <p className="mt-6 text-sm text-slate-500">No medications recorded yet.</p>
      ) : (
        <ul className="mt-5 space-y-3">
          {medications.map((med) => {
            const adherence = med.details?.adherence_percentage;
            const isActive = med.details?.is_active;
            return (
              <li
                key={med.id}
                className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/80 p-4 dark:border-slate-700 dark:bg-slate-800/50"
              >
                <div>
                  <p className="font-semibold text-story-trust dark:text-white">{med.title}</p>
                  <p className="text-sm text-slate-600 dark:text-slate-300">{med.subtitle}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Started {formatShortDate(med.sort_datetime)}
                    {med.details?.frequency_text ? ` · ${med.details.frequency_text}` : ""}
                  </p>
                </div>
                <div className="text-right">
                  <span
                    className={`inline-block rounded-full px-3 py-1 text-xs font-bold uppercase ${
                      isActive
                        ? "bg-clinical-100 text-clinical-800 dark:bg-clinical-900 dark:text-clinical-100"
                        : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {med.status}
                  </span>
                  {adherence != null && (
                    <p className="mt-2 text-sm font-semibold text-slate-600 dark:text-slate-300">
                      {adherence}% adherence
                    </p>
                  )}
                  {isActive && (
                    <button
                      type="button"
                      onClick={() => handleStop(med)}
                      disabled={busyMedicationId === med.resource_id}
                      className="mt-3 block rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60 dark:border-rose-800 dark:text-rose-300 dark:hover:bg-rose-950/40"
                    >
                      {busyMedicationId === med.resource_id ? "Updating…" : "Stop medication"}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
