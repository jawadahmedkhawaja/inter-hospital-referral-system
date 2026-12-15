/**
 * Shared referral validation (H-FR-04 – H-FR-07, H-NFR-05).
 * Pure TypeScript with no Node imports so the same rules run in the browser and on the server.
 */

export type Urgency = "ROUTINE" | "URGENT" | "EMERGENCY";

export interface ValidationIssue {
  field: ReferralField;
  message: string;
}

export interface ReferralInput {
  patient_name: string;
  age: number;
  gender: "Male" | "Female" | "Other";
  contact_number: string;
  national_id_or_mrn: string;
  receiving_hospital_id: string;
  destination_department_id: string;
  urgency: Urgency;
  presenting_condition: string;
  referral_reason: string;
  clinical_details: string;
  investigations_done: string;
  medications_given: string;
  procedures_performed: string;
  clinical_notes: string;
}

export type ReferralField = keyof ReferralInput;

const MAX_SHORT = 200;
const MAX_LONG = 4000;

interface TextRule {
  label: string;
  min: number;
  max: number;
  required: boolean;
  hint: string;
}

/** Text field rules — also used by the form to render labels and length counters. */
export const TEXT_RULES: Partial<Record<ReferralField, TextRule>> = {
  patient_name: { label: "Patient full name", min: 2, max: MAX_SHORT, required: true, hint: "As shown on the patient's ID or hospital record." },
  contact_number: { label: "Emergency contact number", min: 0, max: 15, required: true, hint: "Enter 7-15 digits only." },
  national_id_or_mrn: { label: "National ID / MRN", min: 0, max: 60, required: false, hint: "Optional, but helps the receiving hospital match records." },
  presenting_condition: { label: "Presenting condition / provisional diagnosis", min: 5, max: MAX_LONG, required: true, hint: "Chief complaint and working diagnosis." },
  referral_reason: { label: "Reason for referral", min: 5, max: MAX_LONG, required: true, hint: "Why the patient needs the receiving hospital's care." },
  clinical_details: { label: "Vital signs & clinical examination", min: 5, max: MAX_LONG, required: true, hint: "BP, HR, SpO2, RR, temperature, GCS and key findings." },
  investigations_done: { label: "Investigations performed", min: 2, max: MAX_LONG, required: true, hint: "Labs and imaging with results. Write \"None\" if none were done." },
  medications_given: { label: "Medications administered", min: 2, max: MAX_LONG, required: true, hint: "Drug, dose, route and time. Write \"None\" if none were given." },
  procedures_performed: { label: "Procedures / interventions", min: 2, max: MAX_LONG, required: true, hint: "IV access, airway, catheters, etc. Write \"None\" if none." },
  clinical_notes: { label: "Clinical notes & handover instructions", min: 2, max: MAX_LONG, required: true, hint: "Anything the receiving team must know on arrival." },
};

function asText(value: unknown): string {
  return typeof value === "string" ? value.trim() : typeof value === "number" ? String(value) : "";
}

export function validateReferralInput(
  raw: Record<string, unknown>,
  referringHospitalId: string
): { valid: true; data: ReferralInput } | { valid: false; issues: ValidationIssue[] } {
  const issues: ValidationIssue[] = [];
  const text: Partial<Record<ReferralField, string>> = {};

  for (const [field, rule] of Object.entries(TEXT_RULES) as Array<[ReferralField, TextRule]>) {
    const value = asText(raw[field]);
    text[field] = value;
    if (!value) {
      if (rule.required) issues.push({ field, message: `${rule.label} is required.` });
    } else if (field !== "contact_number" && value.length < rule.min) {
      issues.push({ field, message: `${rule.label} must be at least ${rule.min} characters.` });
    } else if (value.length > rule.max) {
      issues.push({ field, message: `${rule.label} must be ${rule.max} characters or fewer.` });
    }
    if (field === "contact_number" && value && !/^\d{7,15}$/.test(value)) {
      issues.push({ field, message: "Enter a phone number using 7-15 digits only." });
    }
  }

  const ageText = asText(raw.age);
  const age = Number(ageText);
  if (!/^\d+$/.test(ageText) || !Number.isInteger(age) || age < 1 || age > 130) {
    issues.push({ field: "age", message: "Enter the patient's age as a whole number between 1 and 130." });
  }

  const gender = asText(raw.gender);
  if (gender !== "Male" && gender !== "Female" && gender !== "Other") {
    issues.push({ field: "gender", message: "Select the patient's gender." });
  }

  const urgency = asText(raw.urgency);
  if (urgency !== "ROUTINE" && urgency !== "URGENT" && urgency !== "EMERGENCY") {
    issues.push({ field: "urgency", message: "Select an urgency level (Routine, Urgent or Emergency)." });
  }

  const receiving = asText(raw.receiving_hospital_id);
  if (!receiving) {
    issues.push({ field: "receiving_hospital_id", message: "Select the designated receiving hospital." });
  } else if (receiving === referringHospitalId) {
    issues.push({ field: "receiving_hospital_id", message: "The receiving hospital must be different from your own hospital." });
  }

  const department = asText(raw.destination_department_id);
  if (!department) {
    issues.push({ field: "destination_department_id", message: "Select the destination department at the receiving hospital." });
  }

  if (issues.length > 0) return { valid: false, issues };

  return {
    valid: true,
    data: {
      patient_name: text.patient_name!,
      age,
      gender: gender as ReferralInput["gender"],
      contact_number: text.contact_number!,
      national_id_or_mrn: text.national_id_or_mrn ?? "",
      receiving_hospital_id: receiving,
      destination_department_id: department,
      urgency: urgency as Urgency,
      presenting_condition: text.presenting_condition!,
      referral_reason: text.referral_reason!,
      clinical_details: text.clinical_details!,
      investigations_done: text.investigations_done!,
      medications_given: text.medications_given!,
      procedures_performed: text.procedures_performed!,
      clinical_notes: text.clinical_notes!,
    },
  };
}
