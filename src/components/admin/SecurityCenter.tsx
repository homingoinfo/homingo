import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Archive,
  BadgeCheck,
  CheckCircle2,
  Clock3,
  Database,
  FileKey2,
  Fingerprint,
  KeyRound,
  Loader2,
  LockKeyhole,
  RefreshCw,
  ScanLine,
  Settings,
  Shield,
  ShieldAlert,
  Users,
  XCircle,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';

type SecurityStatus = 'passed' | 'failed' | 'pending';
type SecurityPage =
  | 'overview'
  | 'vulnerabilities'
  | 'api'
  | 'authentication'
  | 'access'
  | 'database'
  | 'backup'
  | 'audit'
  | 'settings';

type PolicySummary = {
  name: string;
  command: string;
  roles: string[];
};

type SecurityCheck = {
  id: string;
  component: string;
  title: string;
  area: string;
  severity: string;
  status: SecurityStatus;
  description: string;
  rlsEnabled: boolean | null;
  policyCount: number | null;
  anonymousPrivileges: Record<string, boolean>;
  policies: PolicySummary[];
};

type RoleCount = {
  role: string;
  count: number;
};

type AuditEvent = {
  id: string;
  eventType: string;
  actorId: string | null;
  targetId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
};

type SecuritySnapshot = {
  scanId: string;
  scannedAt: string;
  status: SecurityStatus;
  summary: {
    totalChecks: number;
    passedChecks: number;
    failedChecks: number;
    pendingChecks: number;
    criticalVulnerabilities: number;
    highRiskVulnerabilities: number;
  };
  checks: SecurityCheck[];
  roles: RoleCount[];
  authMetrics: {
    rateLimitTableAvailable: boolean;
    failedAttempts24h: number | null;
    activeLockouts: number | null;
  };
  storage: {
    objectsRlsEnabled: boolean;
    policyCount: number;
    policies: PolicySummary[];
    buckets: { name: string; isPublic: boolean }[];
  };
  backupStatus: string;
  scannerStatus: string;
};

const pages: { id: SecurityPage; label: string; icon: typeof Shield }[] = [
  { id: 'overview', label: 'Security Overview', icon: Shield },
  { id: 'vulnerabilities', label: 'Vulnerability Management', icon: ShieldAlert },
  { id: 'api', label: 'API & Secrets Protection', icon: FileKey2 },
  { id: 'authentication', label: 'Authentication Security', icon: Fingerprint },
  { id: 'access', label: 'Access Control', icon: Users },
  { id: 'database', label: 'Database Security', icon: Database },
  { id: 'backup', label: 'Backup & Recovery', icon: Archive },
  { id: 'audit', label: 'Security Audit Logs', icon: Activity },
  { id: 'settings', label: 'Security Settings', icon: Settings },
];

const asRecord = (value: unknown): Record<string, unknown> | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;

const asArray = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const asString = (value: unknown, fallback = ''): string =>
  typeof value === 'string' ? value : fallback;
const asNumber = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;
const asBoolean = (value: unknown): boolean =>
  typeof value === 'boolean' ? value : false;

const parseStatus = (value: unknown): SecurityStatus =>
  value === 'passed' || value === 'failed' ? value : 'pending';

const parsePolicies = (value: unknown): PolicySummary[] =>
  asArray(value).flatMap((entry) => {
    const row = asRecord(entry);
    if (!row) return [];
    return [{
      name: asString(row.name, 'Unnamed policy'),
      command: asString(row.command, 'ALL'),
      roles: asArray(row.roles).filter((role): role is string => typeof role === 'string'),
    }];
  });

const parseCheck = (value: unknown): SecurityCheck | null => {
  const row = asRecord(value);
  if (!row || typeof row.id !== 'string') return null;
  const privileges = asRecord(row.anonymous_privileges) || {};
  return {
    id: row.id,
    component: asString(row.component, 'Unknown component'),
    title: asString(row.title, 'Security check'),
    area: asString(row.area, 'Security'),
    severity: asString(row.severity, 'unknown'),
    status: parseStatus(row.status),
    description: asString(row.description),
    rlsEnabled: typeof row.rls_enabled === 'boolean' ? row.rls_enabled : null,
    policyCount: asNumber(row.policy_count),
    anonymousPrivileges: {
      select: asBoolean(privileges.select),
      insert: asBoolean(privileges.insert),
      update: asBoolean(privileges.update),
      delete: asBoolean(privileges.delete),
    },
    policies: parsePolicies(row.policies),
  };
};

const parseSnapshot = (value: unknown): SecuritySnapshot => {
  const row = asRecord(value);
  if (!row) throw new Error('The security scan returned an invalid response.');
  const summary = asRecord(row.summary) || {};
  const authMetrics = asRecord(row.auth_metrics) || {};
  const storage = asRecord(row.storage) || {};
  const roles = asArray(row.roles).flatMap((entry) => {
    const role = asRecord(entry);
    if (!role || typeof role.role !== 'string') return [];
    return [{ role: role.role, count: asNumber(role.count) || 0 }];
  });
  const buckets = asArray(storage.buckets).flatMap((entry) => {
    const bucket = asRecord(entry);
    if (!bucket || typeof bucket.name !== 'string') return [];
    return [{ name: bucket.name, isPublic: asBoolean(bucket.public) }];
  });

  return {
    scanId: asString(row.scan_id),
    scannedAt: asString(row.scanned_at),
    status: parseStatus(row.status),
    summary: {
      totalChecks: asNumber(summary.total_checks) || 0,
      passedChecks: asNumber(summary.passed_checks) || 0,
      failedChecks: asNumber(summary.failed_checks) || 0,
      pendingChecks: asNumber(summary.pending_checks) || 0,
      criticalVulnerabilities: asNumber(summary.critical_vulnerabilities) || 0,
      highRiskVulnerabilities: asNumber(summary.high_risk_vulnerabilities) || 0,
    },
    checks: asArray(row.checks).flatMap((entry) => {
      const check = parseCheck(entry);
      return check ? [check] : [];
    }),
    roles,
    authMetrics: {
      rateLimitTableAvailable: asBoolean(authMetrics.rate_limit_table_available),
      failedAttempts24h: asNumber(authMetrics.failed_attempts_24h),
      activeLockouts: asNumber(authMetrics.active_lockouts),
    },
    storage: {
      objectsRlsEnabled: asBoolean(storage.objects_rls_enabled),
      policyCount: asNumber(storage.policy_count) || 0,
      policies: parsePolicies(storage.policies),
      buckets,
    },
    backupStatus: asString(row.backup_status, 'unavailable'),
    scannerStatus: asString(row.scanner_status, 'not_integrated'),
  };
};

const parseAuditEvents = (value: unknown): AuditEvent[] =>
  asArray(value).flatMap((entry) => {
    const row = asRecord(entry);
    if (!row || typeof row.id !== 'string') return [];
    return [{
      id: row.id,
      eventType: asString(row.event_type, 'Security event'),
      actorId: typeof row.actor_id === 'string' ? row.actor_id : null,
      targetId: typeof row.target_id === 'string' ? row.target_id : null,
      metadata: asRecord(row.metadata) || {},
      createdAt: asString(row.created_at),
    }];
  });

const errorMessage = (error: unknown) => {
  const row = asRecord(error);
  return error instanceof Error
    ? error.message
    : typeof row?.message === 'string'
      ? row.message
      : 'Could not load security data.';
};

const formatDate = (value: string | null | undefined) => {
  if (!value) return 'Unavailable';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Unavailable'
    : date.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
};

const StatusBadge = ({ status }: { status: SecurityStatus }) => {
  const Icon = status === 'passed' ? CheckCircle2 : status === 'failed' ? XCircle : Clock3;
  const className = status === 'passed'
    ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200'
    : status === 'failed'
      ? 'border-destructive/30 bg-destructive/10 text-destructive'
      : 'border-border bg-muted text-muted-foreground';
  return (
    <Badge variant="outline" className={`gap-1.5 capitalize ${className}`}>
      <Icon className="h-3.5 w-3.5" />
      {status}
    </Badge>
  );
};

const MetricCard = ({
  label,
  value,
  detail,
  icon: Icon,
  tone = 'default',
}: {
  label: string;
  value: string | number;
  detail: string;
  icon: typeof Shield;
  tone?: 'default' | 'danger' | 'warning';
}) => (
  <Card>
    <CardContent className="flex items-start justify-between gap-3 p-4 sm:p-5">
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className={`mt-2 text-2xl font-semibold tracking-tight ${
          tone === 'danger' ? 'text-destructive' : tone === 'warning' ? 'text-amber-700 dark:text-amber-300' : 'text-foreground'
        }`}>{value}</p>
        <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
      </div>
      <span className="rounded-lg bg-muted p-2.5 text-muted-foreground"><Icon className="h-5 w-5" /></span>
    </CardContent>
  </Card>
);

const PolicyList = ({ policies }: { policies: PolicySummary[] }) => (
  policies.length > 0 ? (
    <ul className="mt-3 space-y-2">
      {policies.map((policy) => (
        <li key={`${policy.name}-${policy.command}`} className="flex flex-wrap items-center gap-2 rounded-md bg-muted/50 px-3 py-2 text-xs">
          <span className="font-medium text-foreground">{policy.name}</span>
          <Badge variant="secondary">{policy.command}</Badge>
          <span className="text-muted-foreground">Role: {policy.roles.join(', ') || 'not listed'}</span>
        </li>
      ))}
    </ul>
  ) : (
    <p className="mt-3 text-xs text-muted-foreground">No policies were returned for this object.</p>
  )
);

const SecurityCenter = () => {
  const [activePage, setActivePage] = useState<SecurityPage>('overview');
  const [snapshot, setSnapshot] = useState<SecuritySnapshot | null>(null);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [auditError, setAuditError] = useState<string | null>(null);

  const runScan = useCallback(async () => {
    setIsRefreshing(true);
    setLoadError(null);
    try {
      const { data, error } = await supabase.rpc('run_security_center_scan');
      if (error) throw error;
      setSnapshot(parseSnapshot(data));

      const { data: logs, error: logsError } = await supabase.rpc('get_security_center_audit_logs');
      if (logsError) {
        setAuditError(errorMessage(logsError));
      } else {
        setAuditError(null);
        setAuditEvents(parseAuditEvents(logs));
      }
    } catch (error) {
      setLoadError(errorMessage(error));
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void runScan();
  }, [runScan]);

  const currentPage = pages.find((page) => page.id === activePage) || pages[0];
  const CurrentPageIcon = currentPage.icon;
  const failedChecks = useMemo(
    () => snapshot?.checks.filter((check) => check.status === 'failed') || [],
    [snapshot],
  );

  if (isLoading) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" aria-label="Loading security checks" />
      </div>
    );
  }

  if (!snapshot) {
    return (
      <Card className="mt-6">
        <CardContent className="flex flex-col items-center gap-3 p-8 text-center">
          <ShieldAlert className="h-9 w-9 text-destructive" />
          <div>
            <h2 className="font-semibold text-foreground">Security Center is unavailable</h2>
            <p role="alert" className="mt-1 max-w-xl text-sm text-muted-foreground">
              {loadError || 'The verified database scan could not be loaded.'}
            </p>
          </div>
          <p className="text-xs text-muted-foreground">Apply the Security Center database migration and confirm your admin role.</p>
          <Button variant="outline" onClick={() => void runScan()} disabled={isRefreshing}>
            <RefreshCw className={`mr-2 h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} /> Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  const summary = snapshot.summary;
  const latestScan = formatDate(snapshot.scannedAt);

  return (
    <div className="mt-5 space-y-5">
      <div className="grid gap-5 lg:grid-cols-[230px_minmax(0,1fr)]">
        <aside aria-label="Security Center pages">
          <nav className="flex gap-1 overflow-x-auto rounded-xl border border-border bg-card p-2 lg:sticky lg:top-4 lg:block lg:space-y-1">
            {pages.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActivePage(id)}
                aria-current={activePage === id ? 'page' : undefined}
                className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm transition-colors lg:w-full ${
                  activePage === id
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="whitespace-nowrap lg:whitespace-normal">{label}</span>
              </button>
            ))}
          </nav>
        </aside>

        <section className="min-w-0 space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <CurrentPageIcon className="h-5 w-5 text-primary" />
                <h2 className="text-xl font-semibold tracking-tight text-foreground">{currentPage.label}</h2>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                Verified database checks and connected security telemetry only.
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="hidden text-xs text-muted-foreground sm:inline">Verified {latestScan}</span>
              <Button variant="outline" size="sm" onClick={() => void runScan()} disabled={isRefreshing}>
                <RefreshCw className={`mr-2 h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                {isRefreshing ? 'Checking' : 'Run checks'}
              </Button>
            </div>
          </div>

          {loadError && (
            <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
              Latest refresh failed: {loadError}
            </div>
          )}

          {activePage === 'overview' && (
            <div className="space-y-5">
              <div className={`flex flex-col gap-2 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between ${
                summary.failedChecks > 0
                  ? 'border-destructive/30 bg-destructive/5'
                  : 'border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/40'
              }`}>
                <div className="flex items-start gap-3">
                  {summary.failedChecks > 0
                    ? <AlertTriangle className="mt-0.5 h-5 w-5 text-destructive" />
                    : <BadgeCheck className="mt-0.5 h-5 w-5 text-emerald-700 dark:text-emerald-300" />}
                  <div>
                    <p className="font-medium text-foreground">
                      {summary.failedChecks > 0 ? 'Some verified checks need attention' : 'No failed database checks detected'}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      This scan inspects database configuration. It is not an external vulnerability scan.
                    </p>
                  </div>
                </div>
                <StatusBadge status={snapshot.status} />
              </div>

              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <MetricCard label="Total security checks" value={summary.totalChecks} detail="Latest live database check" icon={ScanLine} />
                <MetricCard label="Passed checks" value={summary.passedChecks} detail="Verified in this scan" icon={CheckCircle2} />
                <MetricCard label="Failed checks" value={summary.failedChecks} detail="Require review" icon={XCircle} tone={summary.failedChecks ? 'danger' : 'default'} />
                <MetricCard label="Pending checks" value={summary.pendingChecks} detail="Integration unavailable or not verified" icon={Clock3} tone="warning" />
                <MetricCard label="Critical DB findings" value={summary.criticalVulnerabilities} detail="External scanner not connected" icon={ShieldAlert} tone={summary.criticalVulnerabilities ? 'danger' : 'default'} />
                <MetricCard label="High-risk DB findings" value={summary.highRiskVulnerabilities} detail="Based on failed RLS checks" icon={AlertTriangle} tone={summary.highRiskVulnerabilities ? 'danger' : 'default'} />
                <MetricCard label="Database security" value={summary.failedChecks ? 'Needs review' : 'Checks passed'} detail={`${summary.passedChecks} passed · ${summary.failedChecks} failed`} icon={Database} />
                <MetricCard label="Backup status" value="Unavailable" detail="No backup API integration" icon={Archive} tone="warning" />
              </div>

              <div className="grid gap-4 xl:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Checks needing attention</CardTitle>
                    <CardDescription>Findings from the live database inventory.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {failedChecks.length ? failedChecks.slice(0, 5).map((check) => (
                      <div key={check.id} className="flex flex-col gap-2 rounded-lg border border-border p-3 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <p className="font-medium text-foreground">{check.title}</p>
                          <p className="mt-1 text-sm text-muted-foreground">{check.description}</p>
                        </div>
                        <Badge variant="destructive" className="w-fit capitalize">{check.severity}</Badge>
                      </div>
                    )) : (
                      <p className="py-4 text-sm text-muted-foreground">No failed database checks were returned.</p>
                    )}
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Recent security events</CardTitle>
                    <CardDescription>Events recorded by database triggers and verified scans.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <RecentEvents events={auditEvents.slice(0, 5)} error={auditError} />
                  </CardContent>
                </Card>
              </div>
            </div>
          )}

          {activePage === 'vulnerabilities' && (
            <div className="space-y-4">
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
                No external scanner is integrated. The findings below are only verified database configuration checks; do not treat an empty list as a full security assessment.
              </div>
              {failedChecks.length ? failedChecks.map((check) => (
                <Card key={check.id}>
                  <CardContent className="space-y-3 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="font-semibold text-foreground">{check.title}</h3>
                        <p className="mt-1 text-xs text-muted-foreground">Affected component: {check.component}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="destructive" className="capitalize">{check.severity}</Badge>
                        <Badge variant="outline">Open · verification required</Badge>
                      </div>
                    </div>
                    <p className="text-sm text-muted-foreground">{check.description}</p>
                    <div className="grid gap-2 border-t border-border pt-3 text-xs sm:grid-cols-2">
                      <p><span className="font-medium text-foreground">Detected in scan:</span> {latestScan}</p>
                      <p><span className="font-medium text-foreground">Resolution notes:</span> Not recorded</p>
                      <p className="sm:col-span-2">A finding clears only after a later database verification reports it as passed. This page does not allow manual resolution.</p>
                    </div>
                  </CardContent>
                </Card>
              )) : (
                <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">No failed database findings in the latest scan.</CardContent></Card>
              )}
            </div>
          )}

          {activePage === 'api' && (
            <div className="grid gap-4 md:grid-cols-2">
              <InfoCard icon={KeyRound} title="Browser Supabase key" status="Verified in source" detail="The browser client reads VITE_SUPABASE_PUBLISHABLE_KEY. A publishable key is expected in frontend code; access must be constrained by RLS." />
              <InfoCard icon={Shield} title="Service-role key exposure" status="Not runtime-verifiable" detail="This page never reads or displays secrets. Review deployment environment variables and confirm service-role keys exist only in trusted server/Edge Function secrets." />
              <InfoCard icon={FileKey2} title="Secret scanning" status="Unavailable" detail="No repository or deployment secret-scanning integration is connected to this dashboard." />
              <InfoCard icon={Activity} title="API inventory" status="Partial" detail="Database RPC and table checks are shown under Database Security. Edge Function configuration and external API key rotation are not observable here." />
            </div>
          )}

          {activePage === 'authentication' && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <MetricCard label="Failed attempts · 24h" value={snapshot.authMetrics.failedAttempts24h ?? 'Unavailable'} detail={snapshot.authMetrics.rateLimitTableAvailable ? 'Hashed identifiers only' : 'Rate-limit table not found'} icon={XCircle} tone={snapshot.authMetrics.rateLimitTableAvailable ? 'default' : 'warning'} />
                <MetricCard label="Active lockouts" value={snapshot.authMetrics.activeLockouts ?? 'Unavailable'} detail="No email, IP, password, or token values shown" icon={LockKeyhole} tone={snapshot.authMetrics.rateLimitTableAvailable ? 'default' : 'warning'} />
                <MetricCard label="Successful logins" value="Unavailable" detail="Auth event-log integration is not configured" icon={BadgeCheck} tone="warning" />
                <MetricCard label="OTP failures" value="Unavailable" detail="OTP failure telemetry is not configured" icon={Fingerprint} tone="warning" />
              </div>
              <Card>
                <CardHeader><CardTitle className="text-base">Authentication controls</CardTitle><CardDescription>Only controls verified from the live database are reported as configured.</CardDescription></CardHeader>
                <CardContent className="space-y-3">
                  <ControlRow label="Password login rate limits" status={snapshot.authMetrics.rateLimitTableAvailable ? 'passed' : 'failed'} detail={snapshot.authMetrics.rateLimitTableAvailable ? 'Rate-limit records are available; identifiers are not exposed.' : 'The password_login_attempts table is missing from the live database.'} />
                  <ControlRow label="OTP request and verification limits" status="pending" detail="No rate-limit or failure-telemetry integration is available to verify." />
                  <ControlRow label="Session management and revocation" status="pending" detail="No application-level admin session revocation control is integrated." />
                </CardContent>
              </Card>
            </div>
          )}

          {activePage === 'access' && (
            <div className="space-y-4">
              <Card>
                <CardHeader><CardTitle className="text-base">Live application roles</CardTitle><CardDescription>Counts come from public.user_roles. No user identifiers are exposed here.</CardDescription></CardHeader>
                <CardContent>
                  {snapshot.roles.length ? (
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                      {snapshot.roles.map(({ role, count }) => (
                        <div key={role} className="rounded-lg border border-border p-4">
                          <p className="text-sm capitalize text-muted-foreground">{role.replace(/_/g, ' ')}</p>
                          <p className="mt-1 text-2xl font-semibold text-foreground">{count}</p>
                        </div>
                      ))}
                    </div>
                  ) : <p className="text-sm text-muted-foreground">Role counts are unavailable.</p>}
                  <div className="mt-4 rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground">
                    The current app role enum is tenant, agent, broker, and admin. Separate Moderator and Super Admin role types are not defined; the primary admin is an existing account-level exception. Self-service role switching is limited to non-admin roles by the backend RPC.
                  </div>
                </CardContent>
              </Card>
              <ControlRow label="Security Center authorization" status="passed" detail="The database scan and audit-log RPCs verify admin authorization server-side before returning data." />
              <ControlRow label="Role self-escalation" status="passed" detail="The role-switch function accepts only tenant or broker and uses the authenticated user ID." />
            </div>
          )}

          {activePage === 'database' && (
            <div className="space-y-4">
              <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
                This read-only check reports actual RLS state, anonymous table privileges, and policy names/commands. It does not change production policies or infer whether business-specific policy expressions are safe.
              </div>
              {snapshot.checks.filter((check) => check.area === 'Database Security').map((check) => (
                <Card key={check.id}>
                  <CardContent className="p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <h3 className="font-semibold text-foreground">{check.title}</h3>
                        <p className="mt-1 text-xs text-muted-foreground">{check.component} · {check.policyCount ?? 0} policies · RLS {check.rlsEnabled === null ? 'unavailable' : check.rlsEnabled ? 'enabled' : 'disabled'}</p>
                      </div>
                      <StatusBadge status={check.status} />
                    </div>
                    <p className="mt-3 text-sm text-muted-foreground">{check.description}</p>
                    {Object.keys(check.anonymousPrivileges).length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {Object.entries(check.anonymousPrivileges).map(([privilege, granted]) => (
                          <Badge key={privilege} variant={granted ? 'secondary' : 'outline'} className="capitalize">
                            {privilege}: {granted ? 'granted' : 'not granted'}
                          </Badge>
                        ))}
                      </div>
                    )}
                    <PolicyList policies={check.policies} />
                  </CardContent>
                </Card>
              ))}
              <Card>
                <CardHeader><CardTitle className="text-base">Storage buckets</CardTitle><CardDescription>Live bucket visibility and object policy inventory.</CardDescription></CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm text-muted-foreground">
                    storage.objects RLS {snapshot.storage.objectsRlsEnabled ? 'enabled' : 'not verified'} · {snapshot.storage.policyCount} policies
                  </p>
                  <PolicyList policies={snapshot.storage.policies} />
                  {snapshot.storage.buckets.length ? snapshot.storage.buckets.map((bucket) => (
                    <div key={bucket.name} className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2 text-sm">
                      <span className="font-medium text-foreground">{bucket.name}</span>
                      <Badge variant={bucket.isPublic ? 'secondary' : 'outline'}>{bucket.isPublic ? 'Public read' : 'Private'}</Badge>
                    </div>
                  )) : <p className="text-sm text-muted-foreground">No storage buckets were returned.</p>}
                </CardContent>
              </Card>
            </div>
          )}

          {activePage === 'backup' && (
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Archive className="h-4 w-4" /> Backup infrastructure not connected</CardTitle><CardDescription>Backup state is deliberately shown as unavailable until a trusted provider integration is configured.</CardDescription></CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-2">
                {[
                  ['Last successful backup', 'Unavailable'],
                  ['Backup history', 'Unavailable'],
                  ['Retention policy', 'Unavailable'],
                  ['Restore test history', 'Unavailable'],
                  ['Failed backup notifications', 'Unavailable'],
                  ['Live status', 'Not verified'],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-lg border border-border p-4">
                    <p className="text-sm text-muted-foreground">{label}</p>
                    <p className="mt-1 font-medium text-foreground">{value}</p>
                  </div>
                ))}
                <p className="text-sm text-muted-foreground sm:col-span-2">
                  Configure backup monitoring through the Supabase project dashboard or an approved backup provider. Do not rely on this application as proof of backup completion.
                </p>
              </CardContent>
            </Card>
          )}

          {activePage === 'audit' && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Append-only administrative events</CardTitle>
                <CardDescription>Database-generated timestamps; records are read-only to dashboard users.</CardDescription>
              </CardHeader>
              <CardContent>
                <RecentEvents events={auditEvents} error={auditError} />
                <div className="mt-4 rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
                  Role changes, property moderation changes, and security scans are recorded. Admin login/logout, OTP failure, security-setting changes, and external scan events are not currently integrated and will not appear here.
                </div>
              </CardContent>
            </Card>
          )}

          {activePage === 'settings' && (
            <div className="space-y-4">
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
                Settings are not presented as toggles unless changes can be enforced by the backend. The existing project does not expose a safe application-level control for these settings.
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <ControlRow label="Password login rate limits" status={snapshot.authMetrics.rateLimitTableAvailable ? 'passed' : 'failed'} detail={snapshot.authMetrics.rateLimitTableAvailable ? 'Backend rate-limit storage is present.' : 'Rate-limit storage is absent in the live database.'} />
                <ControlRow label="Admin session timeout" status="pending" detail="Configure and verify this in Supabase Auth project settings." />
                <ControlRow label="OTP request limits" status="pending" detail="No backend-enforced OTP request limit is integrated." />
                <ControlRow label="Session revocation" status="pending" detail="No secure admin revocation function is integrated." />
                <ControlRow label="Security notifications" status="pending" detail="No security-event notification pipeline is configured." />
                <ControlRow label="Admin MFA requirement" status="pending" detail="Configure and verify the requirement in Supabase Auth before enforcing it." />
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

const InfoCard = ({
  icon: Icon,
  title,
  status,
  detail,
}: {
  icon: typeof Shield;
  title: string;
  status: string;
  detail: string;
}) => (
  <Card>
    <CardContent className="p-5">
      <div className="flex items-start gap-3">
        <span className="rounded-lg bg-muted p-2 text-muted-foreground"><Icon className="h-4 w-4" /></span>
        <div>
          <h3 className="font-medium text-foreground">{title}</h3>
          <Badge variant="outline" className="mt-2">{status}</Badge>
          <p className="mt-2 text-sm text-muted-foreground">{detail}</p>
        </div>
      </div>
    </CardContent>
  </Card>
);

const ControlRow = ({
  label,
  status,
  detail,
}: {
  label: string;
  status: SecurityStatus;
  detail: string;
}) => (
  <div className="flex flex-col gap-2 rounded-lg border border-border p-4 sm:flex-row sm:items-start sm:justify-between">
    <div>
      <p className="font-medium text-foreground">{label}</p>
      <p className="mt-1 text-sm text-muted-foreground">{detail}</p>
    </div>
    <StatusBadge status={status} />
  </div>
);

const RecentEvents = ({ events, error }: { events: AuditEvent[]; error: string | null }) => {
  if (error) return <p role="alert" className="text-sm text-destructive">Could not load audit events: {error}</p>;
  if (!events.length) return <p className="py-4 text-sm text-muted-foreground">No security audit events have been recorded yet.</p>;
  return (
    <div className="space-y-2">
      {events.map((event) => (
        <div key={event.id} className="flex flex-col gap-2 rounded-lg border border-border p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground">{event.eventType.replace(/_/g, ' ')}</p>
            <p className="mt-1 truncate text-xs text-muted-foreground">
              {event.actorId ? `Actor ${event.actorId.slice(0, 8)}` : 'System event'}
              {event.targetId ? ` · Target ${event.targetId.slice(0, 8)}` : ''}
            </p>
          </div>
          <time className="shrink-0 text-xs text-muted-foreground">{formatDate(event.createdAt)}</time>
        </div>
      ))}
    </div>
  );
};

export default SecurityCenter;
