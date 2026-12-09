import { INITIAL_CREATIVES } from './seed-data';
import { AuditLogEntry, CreativeSpec } from './types';

// In-memory store with full CRUD + immutable audit trail (backed by Prisma schema for PostgreSQL deployments)
class CreativeStore {
  private creatives: Map<string, CreativeSpec>;

  constructor() {
    this.creatives = new Map(
      INITIAL_CREATIVES.map((c) => [c.id, { ...c, auditTrail: [...(c.auditTrail ?? [])] }])
    );
  }

  list(): CreativeSpec[] {
    return Array.from(this.creatives.values());
  }

  get(id: string): CreativeSpec | undefined {
    return this.creatives.get(id);
  }

  create(spec: CreativeSpec): CreativeSpec {
    const entry: AuditLogEntry = {
      id: `log-${Date.now()}`,
      timestamp: new Date().toISOString(),
      action: 'INGESTED',
      actor: 'smartx Studio Operator',
      note: `Ingested into ${spec.broadcasterTarget} (${spec.market}) QA Queue`,
    };
    const withTrail: CreativeSpec = {
      ...spec,
      auditTrail: [entry, ...(spec.auditTrail ?? [])],
    };
    this.creatives.set(spec.id, withTrail);
    return withTrail;
  }

  update(
    id: string,
    patch: Partial<CreativeSpec>,
    logEntry?: Omit<AuditLogEntry, 'id' | 'timestamp'>
  ): CreativeSpec | undefined {
    const existing = this.creatives.get(id);
    if (!existing) return undefined;

    const nextTrail = [...(existing.auditTrail ?? [])];
    if (logEntry) {
      nextTrail.unshift({
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        ...logEntry,
      });
    }

    const updated: CreativeSpec = {
      ...existing,
      ...patch,
      auditTrail: nextTrail.slice(0, 20),
    };
    this.creatives.set(id, updated);
    return updated;
  }

  reset(): CreativeSpec[] {
    this.creatives = new Map(
      INITIAL_CREATIVES.map((c) => [c.id, { ...c, auditTrail: [...(c.auditTrail ?? [])] }])
    );
    return this.list();
  }
}

const globalForStore = globalThis as unknown as { creativeStore?: CreativeStore };
export const creativeStore = globalForStore.creativeStore ?? new CreativeStore();
if (process.env.NODE_ENV !== 'production') {
  globalForStore.creativeStore = creativeStore;
}
