/** Auto-generated from Agentic_AI_Use_Case_Feasibility_Evaluation.xlsx — do not hand-edit counts. */

export type AutonomyLevel = 'Copilot' | 'Semi-autonomous' | 'Fully autonomous';

export interface CanvasField {
  key: string;
  label: string;
  multiline?: boolean;
  autonomy?: boolean;
}

export interface CanvasSection {
  id: string;
  title: string;
  fields: CanvasField[];
}

export interface Question {
  id: string;
  n: number;
  text: string;
}

export interface Dimension {
  id: string;
  title: string;
  weight: number;
  blurb: string;
  rubric: string;
  questions: Question[];
}

export interface GateDef {
  id: string;
  name: string;
  condition: string;
}

export interface CostLine { key: string; label: string }
export interface QuantMetric { key: string; label: string }
export interface QualCriterion { key: string; label: string; howMeasured: string; acceptable: string }
export interface GuardrailField { key: string; label: string }

export const WEIGHTS = {
  D1: 0.25,
  D2: 0.15,
  D3: 0.2,
  D4: 0.15,
  D5: 0.15,
  D6: 0.1,
} as const;

export const BANDS = [
  { min: 4.0, max: 5.0, id: 'strong_go', label: 'STRONG GO', detail: 'Proceed to funded pilot' },
  { min: 3.0, max: 3.9, id: 'conditional_go', label: 'CONDITIONAL GO', detail: 'Proceed with mitigation plan for weak dimensions' },
  { min: 2.0, max: 2.9, id: 'not_ready', label: 'NOT READY', detail: 'Invest in readiness before re-evaluating' },
  { min: 1.0, max: 1.9, id: 'no_go', label: 'NO GO', detail: 'Fundamental misalignment; redirect effort' },
] as const;

export const AUTONOMY_LEVELS: AutonomyLevel[] = ['Copilot', 'Semi-autonomous', 'Fully autonomous'];

export const CANVAS_SECTIONS: CanvasSection[] = [
  {
    id: "sec_0",
    title: "USE CASE IDENTITY",
    fields: [
      { key: "c_0_use_case_name", label: "Use case name" },
      { key: "c_1_sponsoring_business_unit", label: "Sponsoring business unit" },
      { key: "c_2_executive_sponsor_name_and_title", label: "Executive sponsor (name and title)" },
      { key: "c_3_problem_statement_one_sentence_who_has", label: "Problem statement (one sentence: who has what problem, and the consequence of not solving it)", multiline: true },
      { key: "c_4_proposed_agentic_solution_one_sentence", label: "Proposed agentic solution (one sentence: what would the agent do, using what tools, with what autonomy)", multiline: true },
    ],
  },
  {
    id: "sec_1",
    title: "CURRENT STATE",
    fields: [
      { key: "c_0_how_is_this_work_done_today", label: "How is this work done today?" },
      { key: "c_1_how_many_people_are_involved_ftes", label: "How many people are involved? (FTEs)" },
      { key: "c_2_current_volume_transactions_day_ticket", label: "Current volume (transactions/day, tickets/week, etc.)" },
      { key: "c_3_current_end_to_end_cycle_time_per_unit", label: "Current end-to-end cycle time (per unit of work)" },
      { key: "c_4_current_error_rework_rate", label: "Current error/rework rate (%)" },
      { key: "c_5_annual_fully_loaded_cost_of_this_work_to", label: "Annual fully loaded cost of this work today ($)" },
      { key: "c_6_known_pain_points", label: "Known pain points", multiline: true },
    ],
  },
  {
    id: "sec_2",
    title: "PROPOSED AGENT BEHAVIOR",
    fields: [
      { key: "c_0_what_systems_would_the_agent_read_from", label: "What systems would the agent READ from?", multiline: true },
      { key: "c_1_what_systems_would_the_agent_write_to_or", label: "What systems would the agent WRITE to or act in?", multiline: true },
      { key: "c_2_what_tools_would_the_agent_use_apis_d", label: "What tools would the agent use? (APIs, databases, email, ticketing, etc.)", multiline: true },
      { key: "c_3_what_decisions_would_the_agent_make_auto", label: "What decisions would the agent make AUTONOMOUSLY?", multiline: true },
      { key: "c_4_what_decisions_require_human_approval_be", label: "What decisions require HUMAN APPROVAL before the agent acts?", multiline: true },
      { key: "c_5_what_happens_when_the_agent_encounters_s", label: "What happens when the agent encounters something it cannot handle?", multiline: true },
      { key: "c_6_who_is_the_human_in_the_loop_and_what_i", label: "Who is the human in the loop, and what is their role?", multiline: true },
      { key: "c_7_what_is_the_expected_autonomy_level_co", label: "What is the expected autonomy level? (Copilot / Semi-autonomous / Fully autonomous)", autonomy: true },
    ],
  },
];

export const DIMENSIONS: Dimension[] = [
  {
    id: "D1",
    title: "Strategic & Business Alignment",
    weight: 0.25,
    blurb: "Does this use case solve a meaningful business problem that leadership cares about, and is the timing right?",
    rubric: "1=No clear business alignment; solution looking for a problem  |  2=Loosely related to a business goal but not a priority  |  3=Supports a recognized business need; moderate executive interest  |  4=Directly tied to a strategic priority; active executive sponsorship  |  5=Mission-critical alignment; executive urgency; clear competitive impact",
    questions: [
      { id: "d1_q1", n: 1, text: "Does this use case directly support a stated strategic priority, OKR, or executive mandate?" },
      { id: "d1_q2", n: 2, text: "Is the business problem significant enough that solving it would be noticed by customers, revenue, or operational leadership — not just IT?" },
      { id: "d1_q3", n: 3, text: "Is there a named executive sponsor with budget authority who is actively championing this use case?" },
      { id: "d1_q4", n: 4, text: "Is the timing right — is the organization ready to absorb this change now, or are competing initiatives likely to starve it of attention?" },
      { id: "d1_q5", n: 5, text: "Does this use case create a competitive advantage, or does it prevent a competitive disadvantage?" },
      { id: "d1_q6", n: 6, text: "Is the use case scoped narrowly enough to deliver value in a defined timeframe (ideally under 90 days for a pilot)?" },
      { id: "d1_q7", n: 7, text: "If successful, does this use case create a reusable pattern or capability that could be applied to adjacent processes?" },
      { id: "d1_q8", n: 8, text: "Has the cost of inaction been articulated — growing backlog, competitive erosion, compliance risk, or employee turnover?" },
    ],
  },
  {
    id: "D2",
    title: "Process Readiness",
    weight: 0.15,
    blurb: "Is the underlying process well enough understood, documented, and measured to be a good candidate for agentic automation?",
    rubric: "1=Process is undocumented, unstandardized, and heavily judgment-dependent  |  2=Partially documented; significant tribal knowledge; inconsistent execution  |  3=Documented and mostly standardized; some edge cases require human judgment  |  4=Well-documented, standardized, and measurable; most decisions are rule-based  |  5=Highly structured, fully instrumented, and almost entirely rule-based with clear exception paths",
    questions: [
      { id: "d2_q1", n: 1, text: "Is the current process documented with clear steps, decision points, inputs, outputs, and exception paths?" },
      { id: "d2_q2", n: 2, text: "Are the business rules that govern decisions in this process explicit, codifiable, and stable — or are they tacit, judgment-heavy, and constantly changing?" },
      { id: "d2_q3", n: 3, text: "Is the process standardized across teams and locations, or does each group do it differently?" },
      { id: "d2_q4", n: 4, text: "Is the volume of work high enough and repetitive enough to justify the investment in an agentic solution?" },
      { id: "d2_q5", n: 5, text: "Are the inputs to this process structured (data fields, forms, APIs) or unstructured (free-text emails, scanned documents, verbal instructions)?" },
      { id: "d2_q6", n: 6, text: "What is the consequence of an error? (Low: rework an internal report. High: financial loss, regulatory violation, customer harm.)" },
      { id: "d2_q7", n: 7, text: "Is the current process already instrumented with metrics (cycle time, throughput, error rate, cost per transaction) that would serve as a baseline?" },
      { id: "d2_q8", n: 8, text: "Can the process be decomposed into a sequence of discrete, testable steps — or is it a single monolithic judgment call?" },
      { id: "d2_q9", n: 9, text: "Are process inputs and outputs well-defined enough that an agent's work can be objectively verified against expected results?" },
    ],
  },
  {
    id: "D3",
    title: "Technical Feasibility",
    weight: 0.2,
    blurb: "Can the organization actually build, deploy, and operate this agentic solution with available or obtainable technology, data, and skills?",
    rubric: "1=Major technical blockers; required data/systems are inaccessible; no relevant skills in-house  |  2=Significant gaps in data, integration, or skills that would require 6+ months of pre-work  |  3=Feasible with moderate effort; some integration work needed; skills available or trainable  |  4=Strong technical foundation; APIs available; data is good; team has relevant experience  |  5=Technically straightforward; proven in POC; team has built similar systems before",
    questions: [
      { id: "d3_q1", n: 1, text: "Are the data sources the agent needs accessible via APIs, databases, or file systems — with appropriate permissions and acceptable latency?" },
      { id: "d3_q2", n: 2, text: "Is the data clean, consistent, and complete enough to support reliable decision-making — or will significant remediation be needed first?" },
      { id: "d3_q3", n: 3, text: "Do the target systems the agent will write to or act in support programmatic interaction (APIs, webhooks, RPA hooks)?" },
      { id: "d3_q4", n: 4, text: "Can the agent's actions be constrained with guardrails (scope limits, approval gates, rollback capabilities, rate limits)?" },
      { id: "d3_q5", n: 5, text: "Is the LLM or AI model capable of performing the required reasoning tasks at acceptable accuracy — based on POC testing, not assumption?" },
      { id: "d3_q6", n: 6, text: "Does the organization have (or can it acquire) the skills to build, test, deploy, and maintain an agentic system?" },
      { id: "d3_q7", n: 7, text: "Can the agent's behavior be logged, traced, and audited at every step — input, reasoning, and action?" },
      { id: "d3_q8", n: 8, text: "Is there a viable path to handle failure modes — graceful degradation, human fallback, and error notification?" },
      { id: "d3_q9", n: 9, text: "Can the solution be deployed in an environment meeting the organization's security, privacy, and data residency requirements?" },
      { id: "d3_q10", n: 10, text: "Has a proof of concept or spike been conducted that demonstrates the core capability works for this specific task?" },
      { id: "d3_q11", n: 11, text: "Is the agent's architecture designed to handle production-scale volume and concurrency without degradation?" },
      { id: "d3_q12", n: 12, text: "Has the token consumption and LLM API cost been modeled at production volume, including retries and multi-step reasoning chains?" },
    ],
  },
  {
    id: "D4",
    title: "Risk, Governance & Compliance",
    weight: 0.15,
    blurb: "What could go wrong, how bad would it be, and can the organization manage those risks acceptably?",
    rubric: "1=High-risk domain; irreversible actions; sensitive data; heavy regulation; no governance framework  |  2=Significant risk; some irreversible actions; regulatory constraints; governance immature  |  3=Moderate risk; most actions reversible; standard data handling; governance exists but needs extension  |  4=Low risk; actions reversible or low-impact; no sensitive data; governance covers this  |  5=Minimal risk; internal-only; non-sensitive; fully reversible; strong governance and kill-switch",
    questions: [
      { id: "d4_q1", n: 1, text: "If the agent makes an incorrect decision, what is the worst-case business impact — and is that impact reversible?" },
      { id: "d4_q2", n: 2, text: "Does the use case involve sensitive data (PII, PHI, financial, confidential) that introduces regulatory obligations or breach risk?" },
      { id: "d4_q3", n: 3, text: "Are there regulatory or compliance requirements (SOX, HIPAA, GDPR, industry-specific) that constrain how an autonomous agent can operate?" },
      { id: "d4_q4", n: 4, text: "Can the agent's decisions be explained to a regulator, auditor, customer, or executive — or is it a black box?" },
      { id: "d4_q5", n: 5, text: "Is there a clear escalation path when the agent encounters an edge case, ambiguous situation, or ethical gray area?" },
      { id: "d4_q6", n: 6, text: "Has a threat model been developed that considers adversarial inputs, prompt injection, data poisoning, and misuse of the agent's tool access?" },
      { id: "d4_q7", n: 7, text: "Are the agent's access permissions scoped to the minimum necessary — or does it require broad access creating a large blast radius?" },
      { id: "d4_q8", n: 8, text: "Is there an established AI governance framework, ethics review, or responsible AI policy that this use case can be evaluated under?" },
      { id: "d4_q9", n: 9, text: "Can the agent be shut down, paused, or rolled back instantly if something goes wrong in production?" },
      { id: "d4_q10", n: 10, text: "Has legal counsel reviewed the liability implications of autonomous agent decisions in this domain?" },
      { id: "d4_q11", n: 11, text: "Is there a data lineage and provenance trail so the source of every input the agent uses can be traced?" },
    ],
  },
  {
    id: "D5",
    title: "Financial Viability",
    weight: 0.15,
    blurb: "Does the math work? Will this use case generate enough measurable value to justify the investment — and can you prove it?",
    rubric: "1=No financial analysis; costs unknown; value is anecdotal  |  2=Rough estimates only; ROI uncertain; payback exceeds 18 months  |  3=Reasonable cost model; ROI is positive but modest; payback 12–18 months  |  4=Solid financial model; clear ROI; payback 6–12 months; funding identified  |  5=Compelling ROI; payback under 6 months; hard savings dominant; budget approved",
    questions: [
      { id: "d5_q1", n: 1, text: "Can the current cost of the process (labor, errors, delays, opportunity cost) be quantified with real data — not estimates?" },
      { id: "d5_q2", n: 2, text: "Has a total cost of ownership been estimated — including development, infrastructure, LLM API costs, integration, testing, and ongoing maintenance?" },
      { id: "d5_q3", n: 3, text: "Is the projected ROI positive within 12 months, and is the payback period acceptable to the business?" },
      { id: "d5_q4", n: 4, text: "Are the value drivers primarily hard savings (FTE reduction, error elimination) or soft savings (speed, satisfaction) — and does leadership value both?" },
      { id: "d5_q5", n: 5, text: "Is the LLM/API cost per transaction sustainable at production volume, and has it been modeled with realistic token estimates?" },
      { id: "d5_q6", n: 6, text: "Has the cost of NOT doing this been articulated (growing backlog, competitive erosion, compliance risk)?" },
      { id: "d5_q7", n: 7, text: "Is there a funding mechanism identified (existing budget, new investment, shared services chargeback)?" },
      { id: "d5_q8", n: 8, text: "Have ongoing operational costs (monitoring, tuning, human-in-the-loop, model updates) been included in the TCO — not just build costs?" },
    ],
  },
  {
    id: "D6",
    title: "Organizational Readiness & Change Impact",
    weight: 0.1,
    blurb: "Even if the technology works and the math checks out, is the organization prepared to adopt, support, and sustain this?",
    rubric: "1=No change plan; workforce resistance expected; single-team initiative; no operating model  |  2=Awareness of change need but no plan; limited stakeholder engagement; unclear ownership  |  3=Change plan in development; key stakeholders engaged; operating model being defined  |  4=Change plan in place; broad alignment; operating model defined; workforce impact addressed  |  5=Organization is change-ready; strong cross-functional support; operating model proven; workforce plan executed",
    questions: [
      { id: "d6_q1", n: 1, text: "Will the people currently doing this work see the agent as a threat or as a relief — and has that been assessed honestly?" },
      { id: "d6_q2", n: 2, text: "Is there a change management plan that addresses communication, training, role redefinition, and transition timelines?" },
      { id: "d6_q3", n: 3, text: "Do the teams who will work alongside or supervise the agent trust AI outputs enough to rely on them?" },
      { id: "d6_q4", n: 4, text: "Is there a clear operating model for who owns the agent in production — monitoring, tuning, incident response, version updates?" },
      { id: "d6_q5", n: 5, text: "Has the organization successfully adopted a comparable technology change in the past 12 months?" },
      { id: "d6_q6", n: 6, text: "Are the right cross-functional stakeholders (IT, business, legal, compliance, HR) engaged and aligned?" },
      { id: "d6_q7", n: 7, text: "Is there a defined plan for what happens to the people whose work the agent takes over — redeployment, reskilling, or natural attrition?" },
      { id: "d6_q8", n: 8, text: "Is there a plan for sustained model and prompt maintenance — including monitoring for quality degradation and drift over time?" },
    ],
  },
];

export const GATES: GateDef[] = [
  { id: "G1", name: "Executive Sponsor", condition: "A named executive sponsor with budget authority is committed." },
  { id: "G2", name: "Legal / Compliance Clearance", condition: "Legal or compliance has confirmed there is no prohibition on using an autonomous agent in this domain." },
  { id: "G3", name: "Reversibility / Human Override", condition: "The agent's actions can be reversed, or a human can intervene before irreversible actions are taken." },
  { id: "G4", name: "Data Access Is Lawful", condition: "The data the agent needs can be accessed without violating privacy laws, contracts, or internal policies." },
  { id: "G5", name: "Kill Switch Exists", condition: "The agent can be stopped immediately in production without cascading failures." },
  { id: "G6", name: "POC Evidence", condition: "A proof of concept or benchmark has demonstrated that the core AI capability works for this specific task." },
  { id: "G7", name: "Observability", condition: "Every action the agent takes can be logged, traced, and audited after the fact." },
  { id: "G8", name: "Liability Reviewed", condition: "Legal counsel has reviewed the liability implications of autonomous agent decisions in this domain." },
];

export const CURRENT_COST_LINES: CostLine[] = [
  { key: "cur_labor___direct__ftes___fully_loaded_cost", label: "Labor — direct (FTEs × fully loaded cost)" },
  { key: "cur_labor___supervision___management", label: "Labor — supervision / management" },
  { key: "cur_error___rework_cost__error_rate___volume", label: "Error / rework cost (error rate × volume × cost per error)" },
  { key: "cur_delay___sla_penalty_cost", label: "Delay / SLA penalty cost" },
  { key: "cur_opportunity_cost__revenue_delayed_or_los", label: "Opportunity cost (revenue delayed or lost due to process speed)" },
  { key: "cur_tool___system_licensing_attributable_to", label: "Tool / system licensing attributable to this process" },
];

export const AGENTIC_COST_LINES: CostLine[] = [
  { key: "ag_development__internal_labor", label: "Development (internal labor)" },
  { key: "ag_development__external___vendor", label: "Development (external / vendor)" },
  { key: "ag_llm_api_costs__tokens___price___volume", label: "LLM API costs (tokens × price × volume)" },
  { key: "ag_infrastructure__compute__hosting__storag", label: "Infrastructure (compute, hosting, storage)" },
  { key: "ag_integration_development", label: "Integration development" },
  { key: "ag_testing_and_qa", label: "Testing and QA" },
  { key: "ag_change_management_and_training", label: "Change management and training" },
  { key: "ag_ongoing_maintenance_and_tuning", label: "Ongoing maintenance and tuning" },
  { key: "ag_monitoring_and_observability_tooling", label: "Monitoring and observability tooling" },
  { key: "ag_human_in_the_loop_labor__review__escalat", label: "Human-in-the-loop labor (review, escalation)" },
];

export const QUANT_METRICS: QuantMetric[] = [
  { key: "qm_agent_accuracy____decisions_matching_exp", label: "Agent accuracy (% decisions matching expert)" },
  { key: "qm_cycle_time_reduction", label: "Cycle time reduction (%)" },
  { key: "qm_throughput_increase", label: "Throughput increase (%)" },
  { key: "qm_error___rework_rate", label: "Error / rework rate" },
  { key: "qm_human_intervention_rate____of_cases", label: "Human intervention rate (% of cases)" },
  { key: "qm_cost_per_transaction", label: "Cost per transaction ($)" },
  { key: "qm_sla_compliance_rate", label: "SLA compliance rate (%)" },
  { key: "qm_first_contact_resolution_rate", label: "First-contact resolution rate (%)" },
];

export const QUAL_CRITERIA: QualCriterion[] = [
  { key: "ql_user_trust_and_adoption", label: "User trust and adoption", howMeasured: "Survey / usage analytics", acceptable: "≥ 70% of eligible users actively using within 60 days" },
  { key: "ql_stakeholder_satisfaction", label: "Stakeholder satisfaction", howMeasured: "Sponsor and team feedback", acceptable: "Sponsor confirms value; no requests to shut down" },
  { key: "ql_operational_stability", label: "Operational stability", howMeasured: "Incident count, unplanned interventions", acceptable: "Zero critical incidents in first 30 days" },
  { key: "ql_auditability", label: "Auditability", howMeasured: "Audit team review", acceptable: "All agent actions traceable; audit confirms compliance" },
  { key: "ql_graceful_failure", label: "Graceful failure", howMeasured: "Edge case testing", acceptable: "100% of edge cases route to human fallback" },
];

export const GUARDRAIL_FIELDS: GuardrailField[] = [
  { key: "pg_pilot_duration__days", label: "Pilot duration (days)" },
  { key: "pg_pilot_scope__team___region___transaction", label: "Pilot scope (team / region / transaction subset)" },
  { key: "pg_volume_cap__max_transactions_per_day_dur", label: "Volume cap (max transactions per day during pilot)" },
  { key: "pg_human_review_rate___first_2_weeks", label: "Human review rate — first 2 weeks (%)" },
  { key: "pg_human_review_rate___weeks_3", label: "Human review rate — weeks 3+ (%)" },
  { key: "pg_rollback_trigger__accuracy_threshold_for", label: "Rollback trigger (accuracy threshold for auto-pause)" },
  { key: "pg_decision_checkpoint_dates", label: "Decision checkpoint dates" },
];

export const STEPS = [
  { id: 1, key: 'canvas', label: 'Canvas' },
  { id: 2, key: 'evaluate', label: 'Evaluate' },
  { id: 3, key: 'score', label: 'Score' },
  { id: 4, key: 'gates', label: 'Gates' },
  { id: 5, key: 'financials', label: 'Financials' },
  { id: 6, key: 'success', label: 'Success' },
  { id: 7, key: 'brief', label: 'Brief' },
] as const;

export const XLSX_DOWNLOAD_PATH = '/Agentic_AI_Use_Case_Feasibility_Evaluation.xlsx';
export const XLSX_FILENAME = 'Agentic_AI_Use_Case_Feasibility_Evaluation.xlsx';

