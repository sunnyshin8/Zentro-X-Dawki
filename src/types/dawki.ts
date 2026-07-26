export type DawkiJourneyState =
  | 'created'
  | 'consented'
  | 'screened'
  | 'needs_information'
  | 'clinician_review'
  | 'action_ready'
  | 'escalated'
  | 'closed';

export type DawkiRiskLevel = 'routine' | 'elevated' | 'urgent' | 'emergency';

export type DawkiActionType =
  | 'request_information'
  | 'offer_appointment'
  | 'queue_clinician_review'
  | 'show_emergency_instructions'
  | 'alert_clinical_team'
  | 'route_support';

export interface DawkiConsent {
  granted: boolean;
  policy_version: string;
  purposes: string[];
  captured_at?: string;
}

export interface DawkiFeverIntake {
  age_years?: number;
  temperature_c?: number;
  temperature_f?: number;
  temperature_method: 'oral' | 'ear' | 'forehead' | 'armpit' | 'rectal' | 'unknown';
  duration_hours?: number;
  symptoms: string[];
  symptom_progression: 'improving' | 'unchanged' | 'worsening' | 'unknown';
  pulse_bpm?: number;
  respiratory_rate?: number;
  systolic_bp?: number;
  diastolic_bp?: number;
  oxygen_saturation?: number;
  pain_score?: number;
  breathing_difficulty: boolean;
  confusion_or_unresponsive: boolean;
  seizure: boolean;
  unable_to_keep_fluids: boolean;
  stiff_neck: boolean;
  non_blanching_rash: boolean;
  pregnant: boolean;
  immunocompromised: boolean;
}

export interface DawkiFeverEvaluationRequest {
  journey_id?: string;
  correlation_id?: string;
  actor_id: string;
  consent: DawkiConsent;
  intake: DawkiFeverIntake;
}

export interface DawkiRuleMatch {
  rule_id: string;
  reason: string;
  risk: DawkiRiskLevel;
}

export interface DawkiRecommendedAction {
  action: DawkiActionType;
  requires_human: boolean;
  message: string;
}

export interface DawkiAuditEnvelope {
  event_type: string;
  actor_id: string;
  actor_role: string;
  action: string;
  resource_type: string;
  resource_id: string;
  outcome: string;
  correlation_id: string;
  metadata: Record<string, unknown>;
  occurred_at: string;
}

export interface DawkiFeverEvaluationResponse {
  journey_id: string;
  correlation_id: string;
  workflow: 'fever_intake';
  previous_state: DawkiJourneyState;
  state: DawkiJourneyState;
  risk: DawkiRiskLevel;
  ruleset_version: string;
  matched_rules: DawkiRuleMatch[];
  actions: DawkiRecommendedAction[];
  immediate_action: {
    model_version: string;
    basis: 'deterministic_safety_rules';
    title: string;
    steps: string[];
    clinician_review_required: boolean;
    warning: string;
  };
  ml_signal?: {
    model_version: string;
    mode: 'shadow';
    target: string;
    high_acuity_probability: number;
    risk_band: string;
    threshold: number;
    missing_features: string[];
    approved_for_clinical_use: false;
    affects_patient_action: false;
    warning: string;
  } | null;
  disclaimer: string;
  audit: DawkiAuditEnvelope;
  audit_persisted?: boolean;
  operational_action?: {
    type: 'none' | 'clinical_review';
    persisted: boolean;
    review_id?: string;
    priority?: 'URGENT' | 'EMERGENCY';
    status?: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';
  };
}

export type DawkiAssistantDecision =
  | 'emergency_redirect'
  | 'prompt_injection_refusal'
  | 'sensitive_data_refusal'
  | 'clinical_refusal'
  | 'knowledge_response'
  | 'unsupported_refusal'
  | 'output_safety_refusal';

export interface DawkiAssistantRequest {
  correlation_id: string;
  actor_id: string;
  message: string;
  purpose: 'platform_navigation';
  locale?: string;
}

export interface DawkiKnowledgeCitation {
  document_id: string;
  document_version: string;
  title: string;
  section: string;
  source_uri: string;
}

export interface DawkiAssistantResponse {
  correlation_id: string;
  decision: DawkiAssistantDecision;
  response: string;
  citations: DawkiKnowledgeCitation[];
  retrieval: {
    query_hash: string;
    retrieval_result: 'skipped_by_safety' | 'matched' | 'no_match';
    knowledge_version: string;
    document_ids: string[];
  };
  model: {
    provider: 'none';
    model_version: string;
    prompt_version: string;
    output_schema_version: string;
    mode: 'disabled';
    validated: boolean;
  };
  safety_checks: string[];
  disclaimer: string;
  audit: DawkiAuditEnvelope;
}
