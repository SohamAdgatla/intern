import { useMemo, useState } from "react";

const DEFAULT_GOALS = [
  { id: "water", title: "Hydration", detail: "Aim for 6 to 8 glasses of water today." },
  { id: "walk", title: "Movement", detail: "Walk for 20 to 30 minutes most days." },
  { id: "sleep", title: "Sleep", detail: "Keep a consistent bedtime and aim for 7 to 8 hours." },
  { id: "foods", title: "Meals", detail: "Choose balanced meals with protein, fiber, and vegetables." },
];

const DEFAULT_CHECKLIST = [
  { id: "meds", label: "Take medicines on time", done: true },
  { id: "salt", label: "Watch sodium intake", done: false },
  { id: "stress", label: "Take 5 minutes to relax or breathe deeply", done: true },
  { id: "check", label: "Review any new symptoms with your clinician", done: false },
];

export default function CarePlanSection({ onNavigate }) {
  const [checklist, setChecklist] = useState(DEFAULT_CHECKLIST);

  const completedCount = useMemo(
    () => checklist.filter((item) => item.done).length,
    [checklist]
  );

  const toggleItem = (id) => {
    setChecklist((current) =>
      current.map((item) =>
        item.id === id ? { ...item, done: !item.done } : item
      )
    );
  };

  return (
    <section id="care-plan" className="scroll-mt-24 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-semibold text-story-trust dark:text-white">
            Care plan
          </h2>
          <p className="mt-1 text-slate-600 dark:text-slate-300">
            A simple daily plan to help you build healthy habits.
          </p>
        </div>
        <div className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-700 dark:border-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300">
          {completedCount}/{checklist.length} completed
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.25fr_0.75fr]">
        <div className="grid gap-4 md:grid-cols-2">
          {DEFAULT_GOALS.map((goal) => (
            <article key={goal.id} className="dashboard-card p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-clinical-600">
                Daily focus
              </p>
              <h3 className="mt-3 font-display text-xl font-semibold text-story-trust dark:text-white">
                {goal.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {goal.detail}
              </p>
            </article>
          ))}
        </div>

        <div className="dashboard-card p-5">
          <h3 className="font-display text-lg font-semibold text-story-trust dark:text-white">
            Today’s checklist
          </h3>
          <div className="mt-4 space-y-3">
            {checklist.map((item) => (
              <label
                key={item.id}
                className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800/60"
              >
                <input
                  type="checkbox"
                  checked={item.done}
                  onChange={() => toggleItem(item.id)}
                  className="h-4 w-4 rounded border-slate-300 text-clinical-600 focus:ring-clinical-500"
                />
                <span
                  className={
                    item.done
                      ? "text-sm text-slate-500 line-through dark:text-slate-400"
                      : "text-sm text-slate-700 dark:text-slate-200"
                  }
                >
                  {item.label}
                </span>
              </label>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => onNavigate("lab-trends")}
          className="rounded-xl bg-clinical-600 px-4 py-2 text-sm font-semibold text-white hover:bg-clinical-700"
        >
          Check my trends
        </button>
        <button
          type="button"
          onClick={() => onNavigate("health-story")}
          className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-story-trust hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
        >
          Review my story
        </button>
      </div>
    </section>
  );
}
