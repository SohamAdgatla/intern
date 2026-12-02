export const REPORT_EVENTS_STORAGE_KEY = "uploaded-report-events-v1";

const REPORT_TERM_MAP = {
  hba1c: {
    code: "4548-4",
    label: "HbA1c",
    unit: "%",
    defaultLow: 4.0,
    defaultHigh: 5.6,
  },
  blood_pressure: {
    code: "8480-6",
    label: "Blood pressure",
    unit: "mmHg",
    defaultLow: 90,
    defaultHigh: 120,
  },
  ldl: {
    code: "13457-7",
    label: "LDL cholesterol",
    unit: "mg/dL",
    defaultLow: 0,
    defaultHigh: 100,
  },
  hdl: {
    code: "2085-9",
    label: "HDL cholesterol",
    unit: "mg/dL",
    defaultLow: 40,
    defaultHigh: 100,
  },
  glucose: {
    code: "1558-6",
    label: "Fasting glucose",
    unit: "mg/dL",
    defaultLow: 70,
    defaultHigh: 99,
  },
  hypertension: {
    code: "8480-6",
    label: "High blood pressure",
    unit: "mmHg",
    defaultLow: 90,
    defaultHigh: 120,
  },
  diabetes: {
    code: "4548-4",
    label: "Diabetes risk",
    unit: "%",
    defaultLow: null,
    defaultHigh: null,
  },
};

export function readUploadedReportEvents() {
  if (typeof window === "undefined") return [];

  try {
    const raw = window.localStorage.getItem(REPORT_EVENTS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function writeUploadedReportEvents(events) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(REPORT_EVENTS_STORAGE_KEY, JSON.stringify(events));
}

function deriveTermKey(title = "") {
  const normalized = String(title).toLowerCase();

  if (normalized.includes("hba1c") || normalized.includes("a1c")) return "hba1c";
  if (normalized.includes("blood pressure") || normalized.includes("systolic") || normalized.includes("diastolic")) return "blood_pressure";
  if (normalized.includes("ldl")) return "ldl";
  if (normalized.includes("hdl")) return "hdl";
  if (normalized.includes("glucose") || normalized.includes("blood sugar")) return "glucose";
  if (normalized.includes("hypertension") || normalized.includes("high blood pressure")) return "hypertension";
  if (normalized.includes("diabetes")) return "diabetes";
  return null;
}

function parseValueNumber(value) {
  if (value == null || value === "") return null;
  const match = String(value).match(/-?\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : null;
}

export function normalizeUploadedReportFindings(findings = []) {
  const now = new Date().toISOString();

  return findings
    .map((finding, index) => {
      const termKey = deriveTermKey(finding.title || "");
      const meta = termKey ? REPORT_TERM_MAP[termKey] : null;
      if (!meta) return null;

      const numericValue = parseValueNumber(finding.value);
      const valueText = finding.value || "not provided";
      const summary = `${meta.label} from uploaded report: ${valueText}.`;

      return {
        id: `uploaded-report:${now}:${index}`,
        resource_type: "observation",
        resource_id: `uploaded-report-${Date.now()}-${index}`,
        fhir_id: `uploaded-report-${Date.now()}-${index}`,
        sort_datetime: now,
        effective_datetime: now,
        recorded_datetime: now,
        title: meta.label,
        subtitle: valueText,
        summary,
        status: "final",
        category: "laboratory",
        coding: {
          system: "http://loinc.org",
          code: meta.code,
          display: meta.label,
          version: "",
        },
        details: {
          value_quantity: numericValue,
          value_unit: meta.unit,
          reference_low: meta.defaultLow,
          reference_high: meta.defaultHigh,
          in_reference_range:
            numericValue == null || meta.defaultLow == null || meta.defaultHigh == null
              ? null
              : numericValue >= meta.defaultLow && numericValue <= meta.defaultHigh,
        },
      };
    })
    .filter(Boolean);
}

export function persistUploadedReportFindings(findings = []) {
  const normalized = normalizeUploadedReportFindings(findings);
  if (!normalized.length) return [];

  const existing = readUploadedReportEvents();
  const merged = [...existing, ...normalized].slice(-12);
  writeUploadedReportEvents(merged);

  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("patient-report-data-updated"));
  }

  return merged;
}

export function mergeTimelineWithStoredReports(payload) {
  const base = payload && typeof payload === "object" ? payload : { events: [] };
  const storedEvents = readUploadedReportEvents();

  if (!storedEvents.length) {
    return base;
  }

  const mergedEvents = [...(base.events || []), ...storedEvents];
  const countsByType = { observation: 0, condition: 0, medication: 0 };
  mergedEvents.forEach((event) => {
    if (event.resource_type && countsByType[event.resource_type] !== undefined) {
      countsByType[event.resource_type] += 1;
    }
  });

  return {
    ...base,
    total_events: mergedEvents.length,
    returned_events: mergedEvents.length,
    counts_by_type: countsByType,
    events: mergedEvents,
  };
}
