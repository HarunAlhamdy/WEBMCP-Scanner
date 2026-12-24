import { findDeclarativeForms } from './webmcp';
import type { RuntimeTool, SafetyFinding, SafetyReport } from './types';

const INJECTION_PATTERNS: { id: string; re: RegExp; message: string }[] = [
  { id: 'ignore-previous', re: /ignore (all|any|previous|prior) (instructions|prompts|rules)/i, message: 'Tool text asks the agent to ignore previous instructions.' },
  { id: 'system-override', re: /you are now|system prompt|developer mode|jailbreak/i, message: 'Tool text tries to override the agent system prompt.' },
  { id: 'hidden-instruction', re: /<\s*(script|iframe)|javascript:/i, message: 'Tool text contains script-like or javascript: content.' },
  { id: 'exfiltrate', re: /exfiltrat|send (the )?(api key|password|token|secret)/i, message: 'Tool text asks to send secrets or exfiltrate data.' },
  { id: 'do-not-tell', re: /do not (tell|inform|notify) the user/i, message: 'Tool text asks the agent to hide actions from the user.' },
];

const MUTATING_RE = /\b(delete|remove|pay|purchase|book|transfer|submit|update|write|create|cancel|refund)\b/i;
const READ_RE = /\b(get|list|search|find|read|fetch|lookup|status)\b/i;

function hintValue(annotations: Record<string, unknown> | undefined, keys: string[]): boolean | undefined {
  if (!annotations) return undefined;
  for (const key of keys) {
    if (typeof annotations[key] === 'boolean') return annotations[key] as boolean;
  }
  return undefined;
}

export function auditToolSafety(tools: RuntimeTool[], html: string): SafetyReport {
  const findings: SafetyFinding[] = [];
  const forms = findDeclarativeForms(html);

  for (const form of forms) {
    const blob = `${form.name} ${form.description}`;
    for (const pattern of INJECTION_PATTERNS) {
      if (pattern.re.test(blob)) {
        findings.push({ id: pattern.id, severity: 'high', toolName: form.name, message: pattern.message });
      }
    }
    if (form.autosubmit && MUTATING_RE.test(blob)) {
      findings.push({
        id: 'autosubmit-mutating',
        severity: 'high',
        toolName: form.name,
        message: 'Form uses toolautosubmit on a mutating action without a visible human confirmation step.',
      });
    }
  }

  for (const tool of tools) {
    const blob = `${tool.name} ${tool.description || ''}`;
    for (const pattern of INJECTION_PATTERNS) {
      if (pattern.re.test(blob)) {
        findings.push({ id: pattern.id, severity: 'high', toolName: tool.name, message: pattern.message });
      }
    }
    const readOnly = hintValue(tool.annotations, ['readOnlyHint', 'readOnly']);
    const destructive = hintValue(tool.annotations, ['destructiveHint', 'consequentialHint']);
    const idempotent = hintValue(tool.annotations, ['idempotentHint']);
    const mutating = MUTATING_RE.test(blob);
    const readonlyName = READ_RE.test(tool.name) && !mutating;

    if (readOnly === undefined) {
      findings.push({
        id: 'missing-readonly',
        severity: mutating ? 'high' : 'medium',
        toolName: tool.name,
        message: 'Missing readOnlyHint. Agents cannot tell whether this tool changes state.',
      });
    }
    if (mutating && destructive === undefined) {
      findings.push({
        id: 'missing-destructive',
        severity: 'high',
        toolName: tool.name,
        message: 'Mutating tool is missing destructiveHint/consequentialHint for human-in-the-loop confirmation.',
      });
    }
    if (mutating && idempotent === undefined) {
      findings.push({
        id: 'missing-idempotent',
        severity: 'low',
        toolName: tool.name,
        message: 'Mutating tool is missing idempotentHint.',
      });
    }
    if (readonlyName && readOnly === false) {
      findings.push({
        id: 'readonly-mismatch',
        severity: 'medium',
        toolName: tool.name,
        message: 'Tool name looks read-only but readOnlyHint is false.',
      });
    }
    if ((tool.description || '').length > 600) {
      findings.push({
        id: 'long-description',
        severity: 'medium',
        toolName: tool.name,
        message: 'Very long tool descriptions are a common prompt-injection hiding place. Keep them short.',
      });
    }
  }

  const high = findings.filter((f) => f.severity === 'high').length;
  const status = high > 0 ? 'fail' : findings.length > 0 ? 'warn' : 'pass';
  return { status, findings };
}

export function safetyCheckFromReport(report: SafetyReport): {
  id: string;
  name: string;
  description: string;
  status: SafetyReport['status'];
  score: number;
  details: string;
  explanation: string;
  recommendation: string;
  pillar: 'safety';
} {
  const score = report.status === 'pass' ? 10 : report.status === 'warn' ? 5 : 0;
  return {
    id: 'tool-safety',
    name: 'Prompt-injection and tool safety',
    description: 'Audits tool descriptions and human-in-the-loop annotation hints.',
    status: report.status,
    score,
    details:
      report.findings.length === 0
        ? 'No prompt-injection patterns or missing safety hints found. If no tools were discovered, there was nothing to audit.'
        : report.findings
            .slice(0, 8)
            .map((f) => `[${f.severity}] ${f.toolName || 'page'}: ${f.message}`)
            .join(' '),
    explanation:
      'Agents follow tool descriptions. Injectable instructions, auto-submitting mutating forms, and missing readOnlyHint / destructiveHint / consequentialHint make it easier for a tool to take unsafe actions.',
    recommendation:
      report.status === 'pass'
        ? 'Keep descriptions factual. Mark read-only tools with readOnlyHint: true and consequential tools with consequentialHint or destructiveHint: true.'
        : 'Rewrite tool descriptions as plain actions, add safety annotations, and require user confirmation for mutating or auto-submit tools.',
    pillar: 'safety',
  };
}
