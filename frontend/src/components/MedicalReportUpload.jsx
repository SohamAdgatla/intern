import { useEffect, useMemo, useState } from "react";
import Tesseract from "tesseract.js";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorkerSrc from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { persistUploadedReportFindings } from "../utils/reportTimeline";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerSrc;

const STORAGE_KEY = "medical-report-history-v1";

const TERM_RULES = [
  {
    key: "hba1c",
    match: /(HbA1c|A1c|Hemoglobin A1c)/i,
    expected: "4.0%–5.6%",
    describe: "This checks your average blood sugar over the last 2 to 3 months.",
    doctorNote: "From a clinical standpoint, this reflects long-term glucose control. A value above the target range can suggest persistent hyperglycemia and may warrant medication review, nutrition adjustments, and follow-up testing.",
    suggestion: "Focus on meal timing, medication adherence, and follow-up testing with your care team.",
  },
  {
    key: "blood_pressure",
    match: /(Blood Pressure|BP|Systolic|Diastolic)/i,
    expected: "Below 120/80 mmHg",
    describe: "This tells how strongly blood pushes against the artery walls.",
    doctorNote: "Blood pressure is a marker of how hard the heart is working and how much strain is being placed on the blood vessels. Persistently high readings can increase the risk of heart, kidney, and stroke complications.",
    suggestion: "Reduce salt, keep active, and review medications or symptoms with your care team.",
  },
  {
    key: "ldl",
    match: /(LDL|Low-density lipoprotein)/i,
    expected: "Under 100 mg/dL",
    describe: "This is often called 'bad cholesterol' because high levels can affect heart health.",
    doctorNote: "LDL carries cholesterol to tissues, and elevated levels can contribute to plaque buildup in arteries. This is a key risk factor for cardiovascular disease.",
    suggestion: "Lifestyle changes and follow-up are often recommended if it stays high.",
  },
  {
    key: "hdl",
    match: /(HDL|High-density lipoprotein)/i,
    expected: "Above 40 mg/dL for men, above 50 mg/dL for women",
    describe: "This is often called 'good cholesterol' because it helps remove extra cholesterol.",
    doctorNote: "Higher HDL levels are usually protective because they help clear excess cholesterol from the bloodstream and reduce arterial plaque buildup.",
    suggestion: "Good levels are protective, so continue healthy habits and regular screening.",
  },
  {
    key: "glucose",
    match: /(Fasting glucose|Blood sugar|Glucose)/i,
    expected: "70–99 mg/dL fasting",
    describe: "This shows how much sugar is in the blood at a certain time.",
    doctorNote: "This result helps assess immediate glucose control. Higher than expected values may reflect insulin resistance, stress, recent meals, or an underlying metabolic problem.",
    suggestion: "High values may need a review of meals, medicines, and activity patterns.",
  },
  {
    key: "diabetes",
    match: /(Type 2 diabetes|Diabetes mellitus|Diabetes)/i,
    expected: "Not diagnosed",
    describe: "This means the body is having trouble handling blood sugar properly.",
    doctorNote: "Diabetes is a chronic condition that can affect blood vessels, nerves, kidneys, and vision when blood sugar remains high over time.",
    suggestion: "A treatment plan, diet, activity, and regular monitoring are usually important.",
  },
  {
    key: "hypertension",
    match: /(Hypertension|High blood pressure)/i,
    expected: "Below 120/80 mmHg",
    describe: "This means blood pressure is higher than the usual target range.",
    doctorNote: "Persistent hypertension increases strain on the heart and arteries and can contribute to heart disease, strokes, and kidney damage.",
    suggestion: "Lifestyle changes and medication review are commonly recommended.",
  },
];

function readStoredHistory() {
  if (typeof window === "undefined") {
    return [];
  }

  try {
    const storageText = window.localStorage.getItem(STORAGE_KEY);
    return storageText ? JSON.parse(storageText) : [];
  } catch {
    return [];
  }
}

function explainResult(termName, valueRaw, rule) {
  const value = valueRaw || "value listed";
  return `${termName}: ${value}. ${rule.describe}`;
}

async function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.readAsDataURL(file);
  });
}

function formatHistoryDate(value) {
  try {
    return new Date(value).toLocaleString([], {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "Recent";
  }
}

async function extractPdfText(file) {
  const fileBytes = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: fileBytes }).promise;
  const pages = [];

  for (let pageIndex = 1; pageIndex <= pdf.numPages; pageIndex += 1) {
    const page = await pdf.getPage(pageIndex);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((item) => (typeof item.str === "string" ? item.str : ""))
      .join(" ");
    pages.push(pageText);
  }

  return pages.join("\n").trim();
}

export default function MedicalReportUpload() {
  const [reportImage, setReportImage] = useState(null);
  const [reportImagePreview, setReportImagePreview] = useState("");
  const [reportText, setReportText] = useState("");
  const [analysis, setAnalysis] = useState([]);
  const [history, setHistory] = useState(readStoredHistory);
  const [ocrStatus, setOcrStatus] = useState("");
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrError, setOcrError] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
    }
  }, [history]);

  const previewUrl = useMemo(() => {
    if (reportImagePreview) return reportImagePreview;
    if (!reportImage) return "";
    return URL.createObjectURL(reportImage);
  }, [reportImage, reportImagePreview]);

  const saveHistoryEntry = async (text, findings, imageDataUrlOverride = "") => {
    const imageDataUrl =
      imageDataUrlOverride ||
      reportImagePreview ||
      (reportImage && reportImage.type?.startsWith("image/") ? await fileToDataUrl(reportImage) : "");

    const entry = {
      id: Date.now(),
      createdAt: new Date().toISOString(),
      rawText: text,
      findings,
      imageDataUrl,
    };

    const reportEvents = persistUploadedReportFindings(findings);
    if (reportEvents.length) {
      window.dispatchEvent(new CustomEvent("patient-report-data-updated"));
    }

    setHistory((current) => [entry, ...current].slice(0, 5));
  };

  const handleFileUpload = async (file) => {
    if (!file) {
      setReportImage(null);
      setReportImagePreview("");
      setReportText("");
      setOcrStatus("");
      return;
    }

    setReportImage(file);
    setOcrError("");

    let imageDataUrl = "";
    if (file.type.startsWith("image/")) {
      imageDataUrl = await fileToDataUrl(file);
      setReportImagePreview(imageDataUrl);
    } else {
      setReportImagePreview("");
    }

    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");

    if (isPdf) {
      setOcrStatus("Extracting text from PDF...");
      setOcrLoading(true);
      try {
        const text = await extractPdfText(file);
        setReportText(text);
        analyzeReport(text, true, imageDataUrl);
        setOcrStatus("PDF report extracted successfully.");
        setOcrLoading(false);
        setTimeout(() => setOcrStatus(""), 2200);
      } catch {
        setOcrError("We could not read the PDF. Please paste the text manually.");
        setOcrStatus("");
        setOcrLoading(false);
      }
      return;
    }

    setOcrStatus("Reading your report...");
    setOcrLoading(true);

    try {
      const result = await Tesseract.recognize(file, "eng");
      const text = result?.data?.text || "";
      const cleanedText = text.trim();
      setReportText(cleanedText);
      if (cleanedText) {
        analyzeReport(cleanedText, true, imageDataUrl);
      }
      setOcrStatus("Report read successfully.");
      setOcrLoading(false);
      setTimeout(() => setOcrStatus(""), 2200);
    } catch {
      setOcrError("We could not read the image. Please paste the report text manually.");
      setOcrStatus("");
      setOcrLoading(false);
    }
  };

  const analyzeReport = async (textOverride, shouldSave = false, imageDataUrlOverride = "") => {
    const text = (textOverride ?? reportText).trim();

    if (!text) {
      const fallback = [
        {
          title: "No report text found",
          meaning: "Please paste the text from your report or upload a report image and add its text here for analysis.",
          expected: "N/A",
          doctorNote: "A clinician would want to review the exact lab values before explaining the result.",
          suggestion: "If you are unsure, ask a clinician to review the report with you.",
        },
      ];
      setAnalysis(fallback);
      if (shouldSave) await saveHistoryEntry(text, fallback, imageDataUrlOverride || reportImagePreview || "");
      return;
    }

    const findings = [];

    for (const rule of TERM_RULES) {
      const match = text.match(rule.match);
      if (!match) continue;

      const valueMatch = text.match(/(\d+(?:\.\d+)?\s*(?:%|mg\/dL|mmHg|mmhg|g\/dL)?)/i);
      const value = valueMatch ? valueMatch[1] : "not provided";
      findings.push({
        title: rule.key === "blood_pressure" ? "Blood pressure" : rule.key === "hba1c" ? "HbA1c" : rule.key === "diabetes" ? "Diabetes" : rule.key === "hypertension" ? "High blood pressure" : rule.key.toUpperCase(),
        value,
        meaning: explainResult(rule.key, value, rule),
        expected: rule.expected,
        doctorNote: rule.doctorNote,
        suggestion: rule.suggestion,
      });
    }

    if (!findings.length) {
      findings.push({
        title: "General report review",
        value: "Not clearly identified",
        meaning: "This report mentions health information, but the app did not detect a standard lab or diagnosis term in the text provided.",
        expected: "Depends on the exact values in the report",
        doctorNote: "The exact interpretation depends on the name and units in the report. A clinician should confirm the result before making treatment decisions.",
        suggestion: "A clinician should review the report to explain the exact meaning of your results.",
      });
    }

    setAnalysis(findings);
    if (shouldSave) {
      await saveHistoryEntry(text, findings, imageDataUrlOverride || reportImagePreview || "");
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800">
      <h2 className="font-display text-xl font-semibold text-story-trust dark:text-white">
        Upload a medical report
      </h2>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
        Upload a report photo or PDF, or paste the text from your lab results. We will explain the findings in simple language.
      </p>

      <div className="mt-4 space-y-4">
        <label className="block">
          <span className="mb-2 block text-sm font-semibold text-slate-600 dark:text-slate-300">
            Upload report image or PDF
          </span>
          <input
            type="file"
            accept="image/*,.pdf"
            onChange={(e) => handleFileUpload(e.target.files?.[0] || null)}
            className="block w-full text-sm text-slate-600 file:mr-4 file:rounded-full file:border-0 file:bg-clinical-600 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white"
          />
        </label>

        {ocrStatus && (
          <p className="rounded-xl bg-clinical-50 px-3 py-2 text-sm text-clinical-800 dark:bg-clinical-900/40 dark:text-clinical-100">
            {ocrLoading ? "⏳ " : "✓ "}{ocrStatus}
          </p>
        )}

        {ocrError && (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
            {ocrError}
          </p>
        )}

        {previewUrl && (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-900/40">
            <img src={previewUrl} alt="Uploaded report preview" className="max-h-[320px] w-full object-contain" />
          </div>
        )}

        <label className="block">
          <span className="mb-2 block text-sm font-semibold text-slate-600 dark:text-slate-300">
            Paste report text or extracted lab findings
          </span>
          <textarea
            value={reportText}
            onChange={(e) => setReportText(e.target.value)}
            rows={6}
            placeholder="Example: HbA1c 7.9%, Blood Pressure 148/92, LDL 130 mg/dL, Diagnosis: Type 2 diabetes"
            className="w-full rounded-xl border border-slate-200 px-4 py-3 dark:border-slate-600 dark:bg-slate-900 dark:text-white"
          />
        </label>

        <button
          type="button"
          onClick={() => analyzeReport(reportText, true)}
          className="rounded-xl bg-clinical-600 px-5 py-3 text-sm font-semibold text-white hover:bg-clinical-700"
        >
          Explain my report
        </button>
      </div>

      {analysis.length > 0 && (
        <div className="mt-6 space-y-5">
          <h3 className="font-display text-lg font-semibold text-story-trust dark:text-white">
            Simple-language summary
          </h3>

          {analysis.map((item) => (
            <article key={`${item.title}-${item.value}`} className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900/50">
              <div className="flex items-center justify-between gap-3">
                <h4 className="font-semibold text-story-trust dark:text-white">{item.title}</h4>
                <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-amber-800">
                  Expected: {item.expected}
                </span>
              </div>

              <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                {item.meaning}
              </p>

              <div className="mt-3 rounded-lg border border-blue-200 bg-blue-50 p-3 dark:border-blue-800 dark:bg-blue-900/20">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-800 dark:text-blue-200">
                  Doctor-style explanation
                </p>
                <p className="mt-2 text-sm text-slate-700 dark:text-slate-200">{item.doctorNote}</p>
              </div>

              <div className="mt-3 rounded-lg bg-emerald-50 p-3 dark:bg-emerald-900/20">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-800 dark:text-emerald-200">
                  What to do next
                </p>
                <p className="mt-2 text-sm text-slate-700 dark:text-slate-200">{item.suggestion}</p>
              </div>
            </article>
          ))}
        </div>
      )}

      {history.length > 0 && (
        <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-700">
          <h3 className="font-display text-lg font-semibold text-story-trust dark:text-white">
            Recent report history
          </h3>
          <div className="mt-3 space-y-3">
            {history.map((entry) => (
              <div key={entry.id} className="space-y-2">
                {entry.imageDataUrl && (
                  <img
                    src={entry.imageDataUrl}
                    alt="Saved report preview"
                    className="max-h-36 w-full rounded-xl border border-slate-200 object-contain dark:border-slate-700"
                  />
                )}

                <button
                  type="button"
                  onClick={() => {
                    setReportText(entry.rawText);
                    setReportImagePreview(entry.imageDataUrl || "");
                    setReportImage(null);
                    setAnalysis(entry.findings);
                  }}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-left text-sm text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-200"
                >
                  <div>
                    <div className="font-semibold text-story-trust dark:text-white">
                      {entry.findings?.[0]?.title || "Report review"}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {formatHistoryDate(entry.createdAt)}
                    </div>
                  </div>
                  <span className="text-xs font-semibold uppercase tracking-wide text-clinical-700 dark:text-clinical-300">
                    View
                  </span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
