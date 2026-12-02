"""Tests for patient medication creation and discontinuation."""
from django.test import TestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient

from clinical.models import (
    CodedConcept,
    MedicationStatement,
    MedicationStatus,
    PatientUser,
    UserRole,
)


class MedicationManagementApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.patient = PatientUser.objects.create_user(
            username="medication_patient",
            password="secure-password-123",
            role=UserRole.PATIENT,
        )
        self.other_patient = PatientUser.objects.create_user(
            username="other_medication_patient",
            password="secure-password-123",
            role=UserRole.PATIENT,
        )
        self.client.force_authenticate(user=self.patient)

    def test_add_medication(self):
        response = self.client.post(
            reverse("medication-list-create"),
            {
                "medication_name": "Metformin",
                "dose_value": "500",
                "dose_unit": "mg",
                "frequency_text": "Twice daily with meals",
            },
        )

        self.assertEqual(response.status_code, 201)
        medication = MedicationStatement.objects.get(pk=response.data["id"])
        self.assertEqual(medication.patient, self.patient)
        self.assertEqual(medication.medication_text, "Metformin")
        self.assertEqual(medication.status, MedicationStatus.ACTIVE)
        self.assertEqual(medication.dose_unit, "mg")

    def test_reject_invalid_dose(self):
        response = self.client.post(
            reverse("medication-list-create"),
            {"medication_name": "Metformin", "dose_value": "-1"},
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(MedicationStatement.objects.count(), 0)

    def test_removing_medication_stops_it_and_preserves_history(self):
        created = self.client.post(
            reverse("medication-list-create"),
            {"medication_name": "Metformin"},
        )
        medication_id = created.data["id"]

        response = self.client.delete(
            reverse("medication-detail", args=[medication_id])
        )

        self.assertEqual(response.status_code, 200)
        medication = MedicationStatement.objects.get(pk=medication_id)
        self.assertEqual(medication.status, MedicationStatus.STOPPED)
        self.assertIsNotNone(medication.period_end)
        self.assertEqual(MedicationStatement.objects.count(), 1)

    def test_patient_cannot_stop_another_patients_medication(self):
        concept = CodedConcept.objects.create(
            system="urn:patient-entered-medication",
            code="other-patient-medication",
            display="Other medicine",
        )
        medication = MedicationStatement.objects.create(
            patient=self.other_patient,
            medication_code=concept,
            medication_text="Other medicine",
            period_start=timezone.now(),
        )

        response = self.client.delete(
            reverse("medication-detail", args=[medication.pk])
        )

        self.assertEqual(response.status_code, 404)
        medication.refresh_from_db()
        self.assertEqual(medication.status, MedicationStatus.ACTIVE)
