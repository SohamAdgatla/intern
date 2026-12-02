import { apiFetch } from "./client";

export function addMedication(medication) {
  return apiFetch("/api/medications/", {
    method: "POST",
    body: JSON.stringify(medication),
  });
}

export function stopMedication(medicationId) {
  return apiFetch(`/api/medications/${medicationId}/`, { method: "DELETE" });
}
