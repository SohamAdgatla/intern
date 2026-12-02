"""Patient-owned medication management endpoints."""
from __future__ import annotations

import hashlib
from decimal import Decimal, InvalidOperation

from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from clinical.models import (
    AuditAction,
    CodedConcept,
    MedicationStatement,
    MedicationStatus,
    PatientUser,
)
from clinical.permissions import PatientOnlyPermission
from clinical.services.audit import log_audit_event


PATIENT_MEDICATION_SYSTEM = "urn:patient-entered-medication"


def _medication_payload(medication: MedicationStatement) -> dict:
    return {
        "id": medication.pk,
        "medication_name": medication.medication_text or medication.medication_code.display,
        "dose_value": str(medication.dose_value) if medication.dose_value is not None else None,
        "dose_unit": medication.dose_unit,
        "frequency_text": medication.frequency_text,
        "route": medication.route,
        "status": medication.status,
        "period_start": medication.period_start.isoformat(),
        "period_end": medication.period_end.isoformat() if medication.period_end else None,
    }


class MedicationCollectionView(APIView):
    """POST /api/medications/ — add a medication for the authenticated patient."""

    permission_classes = [PatientOnlyPermission]

    def post(self, request):
        data = request.data
        medication_name = str(data.get("medication_name", "")).strip()
        if not medication_name:
            return Response(
                {"detail": "Medication name is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if len(medication_name) > 256:
            return Response(
                {"detail": "Medication name must be 256 characters or fewer."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        dose_raw = data.get("dose_value")
        dose_value = None
        if dose_raw not in (None, ""):
            try:
                dose_value = Decimal(str(dose_raw))
            except (InvalidOperation, TypeError, ValueError):
                return Response(
                    {"detail": "Dose must be a valid number."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if not dose_value.is_finite() or dose_value <= 0:
                return Response(
                    {"detail": "Dose must be greater than zero."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if dose_value > Decimal("999999.9999") or max(-dose_value.as_tuple().exponent, 0) > 4:
                return Response(
                    {"detail": "Dose must fit a maximum of 6 digits and 4 decimal places."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        fields = {
            "dose_unit": (32, "Dose unit"),
            "frequency_text": (128, "Frequency"),
            "route": (64, "Route"),
            "prescriber": (256, "Prescriber"),
            "note": (None, "Note"),
        }
        values = {}
        for field, (max_length, label) in fields.items():
            value = str(data.get(field, "") or "").strip()
            if max_length and len(value) > max_length:
                return Response(
                    {"detail": f"{label} must be {max_length} characters or fewer."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            values[field] = value

        # These user-entered names are deliberately stored in a local coding
        # namespace; they are not represented as verified RxNorm codes.
        code_digest = hashlib.sha256(medication_name.casefold().encode("utf-8")).hexdigest()[:32]
        concept, _ = CodedConcept.objects.get_or_create(
            system=PATIENT_MEDICATION_SYSTEM,
            code=f"patient-entry-{code_digest}",
            version="",
            defaults={"display": medication_name},
        )
        now = timezone.now()
        user: PatientUser = request.user
        medication = MedicationStatement.objects.create(
            patient=user,
            medication_code=concept,
            medication_text=medication_name,
            status=MedicationStatus.ACTIVE,
            dose_value=dose_value,
            dose_unit=values["dose_unit"],
            frequency_text=values["frequency_text"],
            route=values["route"] or "oral",
            prescriber=values["prescriber"],
            note=values["note"],
            period_start=now,
            effective_datetime=now,
        )

        log_audit_event(
            request=request,
            action=AuditAction.CREATE,
            resource_type="MedicationStatement",
            resource_id=str(medication.pk),
            patient_id=user.id,
            status_code=status.HTTP_201_CREATED,
        )
        return Response(_medication_payload(medication), status=status.HTTP_201_CREATED)


class MedicationDetailView(APIView):
    """DELETE /api/medications/<id>/ — stop a patient's medication."""

    permission_classes = [PatientOnlyPermission]

    def delete(self, request, medication_id: int):
        medication = get_object_or_404(
            MedicationStatement.objects.select_related("medication_code"),
            pk=medication_id,
            patient=request.user,
        )

        if medication.status == MedicationStatus.ACTIVE:
            now = timezone.now()
            medication.status = MedicationStatus.STOPPED
            medication.period_end = now
            medication.effective_datetime = now
            medication.save(update_fields=["status", "period_end", "effective_datetime", "updated_at"])

        log_audit_event(
            request=request,
            action=AuditAction.UPDATE,
            resource_type="MedicationStatement",
            resource_id=str(medication.pk),
            patient_id=request.user.id,
            status_code=status.HTTP_200_OK,
            metadata={"status": medication.status},
        )
        return Response(_medication_payload(medication), status=status.HTTP_200_OK)
