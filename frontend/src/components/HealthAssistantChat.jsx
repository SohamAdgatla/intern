import { useMemo, useRef, useState } from "react";

const QUICK_PROMPTS = [
  "What does my A1c mean?",
  "How can I improve my blood pressure?",
  "What should I do next?",
  "Give me simple health advice",
];

function buildWelcomeMessage(userName, patientContext) {
  if (patientContext.latestLabTitle && patientContext.latestLabValue) {
    return "Hi" + (userName ? " " + userName : "") + ". Your latest result is " + patientContext.latestLabTitle + ": " + patientContext.latestLabValue + ". I can explain it in plain language and suggest the next step.";
  }

  return "Hi. I can explain your lab results and give simple next-step advice. Ask me about A1c, blood pressure, cholesterol, or daily habits.";
}

function generateAssistantReply(message, userName, patientContext = {}) {
  const cleaned = message.trim();
  if (!cleaned) {
    return "I can help explain what your labs mean in simple language. Try asking about your A1c, blood pressure, cholesterol, or daily habits.";
  }

  const text = cleaned.toLowerCase();
  const latestLab = patientContext.latestLabTitle || "your latest lab";
  const latestValue = patientContext.latestLabValue || "";
  const riskLabel = patientContext.riskLabel || "";
  const riskPercentage = patientContext.riskPercentage;

  if (/(hi|hello|hey)/.test(text)) {
    const prefix = userName ? "Hi " + userName : "Hi";
    if (latestValue) {
      return prefix + "! Your latest result is " + latestLab + ": " + latestValue + ". I can explain blood sugar, blood pressure, cholesterol, and what to do next in simple terms.";
    }
    return prefix + "! I can explain blood sugar, blood pressure, cholesterol, and what to do next in simple terms.";
  }

  if (/(a1c|hba1c|hemoglobin a1c)/.test(text)) {
    const labText = latestLab.toLowerCase().indexOf("a1c") >= 0 && latestValue ? " Based on your latest reading, " + latestLab + " is " + latestValue + "." : "";
    return "A1c is a test that shows your average blood sugar over about 2 to 3 months. A normal range is around 4.0% to 5.6%. If it is higher, it can mean your blood sugar has been running high for a while." + labText + " The usual next steps are to review meal habits, activity, medications, and follow-up with your care team.";
  }

  if (/(blood pressure|bp|pressure)/.test(text)) {
    return "For most adults, a healthy blood pressure is below 120/80 mmHg. Higher readings can strain the heart and blood vessels over time. Try reducing salt, staying active, managing stress, and checking with your clinician if values stay high.";
  }

  if (/(cholesterol|ldl|hdl)/.test(text)) {
    return "LDL is often called 'bad cholesterol' because high levels can contribute to plaque buildup in arteries. HDL is the 'good' kind that helps remove extra cholesterol. If LDL is high, focus on heart-healthy foods, regular activity, and follow-up with your care team.";
  }

  if (/(glucose|blood sugar|sugar)/.test(text)) {
    return "Blood sugar reflects how much glucose is in your blood at a certain moment. High readings can happen after meals, stress, or when the body is not handling sugar well. If it stays high, it is worth reviewing meals, movement, sleep, and medications with your clinician.";
  }

  if (/(what should i do|next steps|what do i do|advice)/.test(text)) {
    const riskNote = riskPercentage != null ? " Your current risk estimate is " + riskPercentage + "%" + (riskLabel ? " (" + riskLabel + ")" : "") + "." : "";
    return "The best next step is usually to keep your care plan simple: take your medicines as prescribed, eat balanced meals, move your body regularly, sleep well, and review any unusual symptoms with your care team." + riskNote + " If a lab result is outside the target range, it is helpful to bring it up on your next visit.";
  }

  if (/(diet|food|nutrition|eat)/.test(text)) {
    return "A simple habit that helps many people is: more vegetables, lean protein, whole grains, and fewer sugary drinks or highly processed snacks. Aim for regular meals and hydration, and keep your overall pattern steady rather than perfect.";
  }

  if (/(exercise|walk|activity|workout)/.test(text)) {
    return "Regular movement helps blood sugar, blood pressure, and overall energy. Even a 20- to 30-minute walk most days can make a meaningful difference. Start small and build up what feels realistic for you.";
  }

  if (/(symptom|pain|nausea|fatigue|dizzy|headache)/.test(text)) {
    return "New or worsening symptoms should be reviewed promptly, especially if they are severe or persistent. If you have chest pain, severe shortness of breath, fainting, or very concerning symptoms, seek urgent medical care. For everyday concerns, speak with your clinician.";
  }

  if (/(thank you|thanks)/.test(text)) {
    return "You're welcome. I'm here to explain the basics in plain language and help you understand your next steps.";
  }

  if (/(doctor|as a doctor|what does it mean)/.test(text)) {
    return "In plain clinical terms, your results should be interpreted alongside the expected reference range, your symptoms, and your medication plan. The same value can mean different things depending on the context, so your care team is the best person to confirm the full picture.";
  }

  if (/(medication|medicine|meds)/.test(text)) {
    return "Medication works best when it is taken consistently and with the right timing. If you have side effects or missed doses, it is a good idea to speak with your pharmacist or clinician rather than stopping on your own.";
  }

  return "I can help with common questions about A1c, blood pressure, cholesterol, blood sugar, nutrition, exercise, and next steps. Ask me in simple language and I'll explain it clearly.";
}

export default function HealthAssistantChat({ userName, patientContext = {} }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: 1,
      sender: "assistant",
      text: buildWelcomeMessage(userName, patientContext),
    },
  ]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef(null);

  const suggestions = useMemo(() => QUICK_PROMPTS, []);

  const sendMessage = (text) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    const nextUserMessage = {
      id: Date.now(),
      sender: "user",
      text: trimmed,
    };

    const replyText = generateAssistantReply(trimmed, userName, patientContext);
    const nextAssistantMessage = {
      id: Date.now() + 1,
      sender: "assistant",
      text: replyText,
    };

    setMessages(function (current) {
      return [...current, nextUserMessage, nextAssistantMessage];
    });
    setDraft("");
    setSending(true);

    window.setTimeout(function () {
      setSending(false);
    }, 250);
  };

  return (
    <div className="fixed bottom-4 right-4 z-40">
      {open ? (
        <div className="w-[min(380px,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-200 bg-clinical-600 px-4 py-3 text-white dark:border-slate-700">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-clinical-100">Care assistant</p>
              <h3 className="font-display text-lg font-semibold">Ask a question</h3>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close chat"
              className="rounded-lg px-2 py-1 text-sm font-semibold text-white/90 hover:bg-white/10"
            >
              Close
            </button>
          </div>

          <div className="max-h-[420px] space-y-3 overflow-y-auto bg-slate-50 p-3 dark:bg-slate-950/40" ref={scrollRef}>
            {messages.map(function (message) {
              return (
                <div
                  key={message.id}
                  className={"max-w-[85%] rounded-2xl px-3 py-2 text-sm leading-relaxed " + (message.sender === "user" ? "ml-auto bg-clinical-600 text-white" : "bg-white text-slate-700 dark:bg-slate-800 dark:text-slate-200")}
                >
                  {message.text}
                </div>
              );
            })}
          </div>

          <div className="border-t border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
            <div className="mb-2 flex flex-wrap gap-2">
              {suggestions.map(function (suggestion) {
                return (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => sendMessage(suggestion)}
                    className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
                  >
                    {suggestion}
                  </button>
                );
              })}
            </div>

            <div className="flex gap-2">
              <input
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") sendMessage(draft);
                }}
                placeholder="Ask about your health..."
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 outline-none ring-0 placeholder:text-slate-400 focus:border-clinical-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              />

              <button
                type="button"
                onClick={() => sendMessage(draft)}
                disabled={sending}
                className="rounded-xl bg-clinical-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                Send
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 rounded-full bg-clinical-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-clinical-700/20 transition hover:bg-clinical-500"
        >
          <span aria-hidden="true">💬</span>
          Ask care assistant
        </button>
      )}
    </div>
  );
}
