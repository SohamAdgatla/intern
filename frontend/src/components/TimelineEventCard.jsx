import { formatDate } from "../utils/formatters";

const TYPE_STYLES = {
  observation: {
    ring: "ring-clinical-500",
    dot: "bg-clinical-500",
    badge: "bg-clinical-100 text-clinical-700",
    label: "Lab or vital",
  },
  condition: {
    ring: "ring-story-warm",
    dot: "bg-story-warm",
    badge: "bg-orange-100 text-orange-800",
    label: "Diagnosis",
  },
  medication: {
    ring: "ring-story-calm",
    dot: "bg-story-calm",
    badge: "bg-amber-100 text-amber-900",
    label: "Medication",
  },
};

function buildNextSteps(event) {
  if (!event || event.resource_type !== "observation") return [];

  const code = event.coding?.code;
  const inRange = event.details?.in_reference_range;

  if (inRange === true) {
    return [
      "Continue current habits and monitoring schedule.",
      "Keep follow-up appointments and repeat testing as recommended.",
    ];
  }

  if (code === "4548-4" || /hba1c|a1c/i.test(event.title || "")) {
    return [
      "Review meals for consistent carbohydrate intake and portion control.",
      "Stay physically active most days and follow medication instructions exactly.",
      "Monitor sleep, stress, and repeat the test at the recommended follow-up interval.",
    ];
  }

  if (code === "8480-6" || /systolic/i.test(event.title || "")) {
    return [
      "Reduce excess salt and processed foods in the diet.",
      "Increase regular aerobic activity and improve sleep quality.",
      "Review blood pressure medications and repeat readings at home if advised.",
    ];
  }

  if (code === "8462-4" || /diastolic/i.test(event.title || "")) {
    return [
      "Reduce sodium intake and monitor hydration.",
      "Manage stress and aim for regular daily movement.",
      "Check blood pressure trends over time with your care team.",
    ];
  }

  if (code === "1558-6" || /glucose|blood sugar/i.test(event.title || "")) {
    return [
      "Balance meals and avoid large spikes with regular meal timing.",
      "Stay consistent with prescribed glucose-lowering treatment.",
      "Track patterns around meals, activity, and stress for follow-up discussion.",
    ];
  }

  return [
    "Follow your clinician's recommended lifestyle adjustments.",
    "Repeat the test or monitor trends if directed by your care team.",
  ];
}

function buildSimpleExplanation(event) {
  if (!event || event.resource_type !== "observation") return null;

  const code = event.coding?.code;
  const value = Number(event.details?.value_quantity ?? event.details?.value ?? NaN);
  const unit = event.details?.value_unit || event.subtitle || "";
  const inRange = event.details?.in_reference_range;

  if (!Number.isFinite(value)) return null;

  if (code === "4548-4" || /hba1c|a1c/i.test(event.title || "")) {
    return `This A1c value is ${
      inRange === false ? "above the target range" : "within the expected range"
    }, with the usual expected range being about 4.0% to 5.6%. It indicates that average blood glucose has been higher than desired over the last 2 to 3 months. Common contributors include missed or inconsistent medication use, dietary patterns, stress, reduced activity, illness, or other metabolic factors. In clinical terms, this may warrant a review of diabetes management and follow-up planning with your care team.`;
  }

  if (code === "8480-6" || /systolic/i.test(event.title || "")) {
    return `This systolic blood pressure reading is ${
      inRange === false ? "elevated above the usual target range" : "within the expected range"
    }, with a typical expected range of about 90 to 120 mmHg. Persistent elevations can reflect factors such as excess sodium intake, stress, poor sleep, reduced physical activity, obesity, alcohol use, or medication-related issues. This should be interpreted in context and discussed with your care team if it remains high.`;
  }

  if (code === "8462-4" || /diastolic/i.test(event.title || "")) {
    return `This diastolic blood pressure value is ${
      inRange === false ? "above the expected range" : "within the expected range"
    }, with a typical expected range of about 60 to 80 mmHg. This may be influenced by chronic stress, sodium intake, dehydration, poor sleep, or underlying cardiovascular risk. If repeated readings remain elevated, evaluation of lifestyle and treatment adjustments is appropriate.`;
  }

  if (code === "1558-6" || /glucose|blood sugar/i.test(event.title || "")) {
    return `This blood glucose value is ${
      inRange === false ? "higher than the target range" : "within the expected range"
    }, with a typical fasting expected range of about 70 to 99 mg/dL. Elevated glucose can occur after meals, during stress, after illness, or when insulin or medications are not adequately controlling sugar levels. This result should be interpreted alongside symptoms and other recent readings before making clinical decisions.`;
  }

  return `This result is ${inRange === false ? "outside the expected range" : "within the expected range"}. In clinical practice, we consider this value alongside symptoms, trends, and other laboratory findings to determine whether further evaluation or treatment changes are needed.`;
}

export default function TimelineEventCard({ event, isExpanded, onToggle, isLast }) {
  const style = TYPE_STYLES[event.resource_type] || TYPE_STYLES.observation;
  const eventId = `timeline-event-${event.id}`;
  const panelId = `${eventId}-panel`;
  const plainLanguageExplanation = buildSimpleExplanation(event);
  const nextSteps = buildNextSteps(event);

  return (
    <li className="relative flex gap-4 pb-10 last:pb-0" role="listitem">
      {/* Vertical rail + node */}
      <div className="flex flex-col items-center" aria-hidden="true">
        <span
          className={`z-10 mt-1 h-4 w-4 shrink-0 rounded-full ring-4 ring-white ${style.dot}`}
        />
        {!isLast && <span className="timeline-rail mt-1 w-0.5 flex-1 rounded-full opacity-60" />}
      </div>

      {/* Event card */}
      <article
        className={`min-w-0 flex-1 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/80 transition-shadow hover:shadow-md ${style.ring} ring-0 hover:ring-1`}
        aria-labelledby={eventId}
      >
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-slate-500">
              <time dateTime={event.sort_datetime}>{formatDate(event.sort_datetime)}</time>
            </p>
            <h3 id={eventId} className="mt-1 font-display text-xl font-semibold text-story-trust">
              {event.title}
            </h3>
            {event.subtitle && (
              <p className="mt-0.5 text-base text-slate-600">{event.subtitle}</p>
            )}
          </div>
          <span
            className={`inline-flex shrink-0 rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ${style.badge}`}
          >
            {style.label}
          </span>
        </header>

        <p className="mt-3 text-base leading-relaxed text-slate-700">{event.summary}</p>

        {plainLanguageExplanation && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-800">
              Clinical explanation
            </p>

            <div className="mt-3 inline-flex rounded-full bg-white px-3 py-1 text-xs font-bold text-amber-900 ring-1 ring-amber-200">
              Expected range: {event.details?.reference_low != null && event.details?.reference_high != null
                ? `${event.details.reference_low}–${event.details.reference_high} ${event.details?.value_unit || ""}`.trim()
                : event.coding?.code === "4548-4"
                  ? "4.0%–5.6%"
                  : event.coding?.code === "8480-6"
                    ? "90–120 mmHg"
                    : event.coding?.code === "8462-4"
                      ? "60–80 mmHg"
                      : event.coding?.code === "1558-6"
                        ? "70–99 mg/dL"
                        : "Reference range not specified"}
            </div>

            <p className="mt-3 text-sm leading-relaxed text-slate-700">{plainLanguageExplanation}</p>

            {nextSteps.length > 0 && (
              <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-800">
                  What can I do next?
                </p>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
                  {nextSteps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          className="mt-4 text-sm font-semibold text-clinical-700 underline-offset-2 hover:underline"
          aria-expanded={isExpanded}
          aria-controls={panelId}
          onClick={onToggle}
        >
          {isExpanded ? "Hide details" : "View details"}
        </button>

        {isExpanded && (
          <div
            id={panelId}
            className="mt-4 rounded-xl bg-clinical-50 p-4 text-sm text-slate-700"
            role="region"
            aria-label={`Details for ${event.title}`}
          >
            <dl className="grid gap-2 sm:grid-cols-2">
              <DetailItem label="Status" value={event.status} />
              <DetailItem label="Category" value={event.category} />
              <DetailItem label="Recorded" value={formatDate(event.recorded_datetime)} />
              {event.details?.in_reference_range != null && (
                <DetailItem
                  label="Within expected range"
                  value={event.details.in_reference_range ? "Yes" : "No — discuss with your care team"}
                />
              )}
              {event.details?.adherence_percentage != null && (
                <DetailItem
                  label="Medication adherence"
                  value={`${event.details.adherence_percentage}%`}
                />
              )}
              {event.details?.frequency_text && (
                <DetailItem label="How to take" value={event.details.frequency_text} />
              )}
            </dl>
          </div>
        )}
      </article>
    </li>
  );
}

function DetailItem({ label, value }) {
  if (!value) return null;
  return (
    <div>
      <dt className="font-semibold text-slate-500">{label}</dt>
      <dd className="mt-0.5">{value}</dd>
    </div>
  );
}
