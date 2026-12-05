import "server-only";

/**
 * Audit trail disabled/removed. Kept as a no-op stub so existing call sites
 * compile without writing to a deleted table.
 */

export type AuditAction = string;
export type AuditInput = {
  actor: string;
  action: string;
  kind?: string;
  target?: string;
  detail?: string;
};

export type AuditEntry = {
  id: string;
  actor: string;
  action: string;
  kind: string;
  target: string;
  detail: string;
  at: string;
};

export async function audit(_input: AuditInput): Promise<void> {
  void _input;
}

export async function listAudit(_filter: Record<string, unknown> = {}): Promise<AuditEntry[]> {
  void _filter;
  return [];
}

export async function auditFor(_kind: string, _target: string): Promise<AuditEntry[]> {
  void _kind; void _target;
  return [];
}

export async function auditActions(): Promise<string[]> {
  return [];
}
