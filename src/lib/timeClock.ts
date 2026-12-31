import { locales, type Language } from "./i18n.constants";
import { backend, type SessionUser } from "./safeClient";
import { shiftDateTime } from "./shiftDateTime";

export interface PayrollProfile {
  userId: string;
  displayName: string;
  employeeNumber: string | null;
  hourlyRate: number | null;
  itisRate: number | null;
  isComplete: boolean;
  savedAt: string | null;
}

export interface WorkerPayrollProfile extends PayrollProfile {
  legalName: string;
  address: string;
  hasTaxReference: boolean;
  hasSocialReference: boolean;
}

export interface PayrollProfileDetails extends PayrollProfile {
  legalName: string;
  address: string;
  taxReference: string;
  socialReference: string;
}

export interface PayrollSettings {
  businessName: string;
  businessAddress: string;
  updatedAt: string;
}

export type SalaryAdvicePeriodType = "weekly" | "monthly";
export type SalaryAdviceWarningCode =
  | "WEEKLY_SOCIAL_SECURITY_RECONCILIATION_REQUIRED"
  | "ITIS_RATE_SAVED_BEFORE_PAY_YEAR";

export interface SalaryAdvice {
  calculatedAt: string;
  currency: "GBP";
  isEstimate: true;
  period: {
    type: SalaryAdvicePeriodType;
    start: string;
    end: string;
    payDate: string;
  };
  employer: { name: string; address: string };
  worker: {
    userId: string;
    displayName: string;
    legalName: string;
    address: string;
    employeeNumber: string;
    taxReference: string;
    socialReference: string;
  };
  allowance: {
    description: "Basic Hourly Pay";
    shiftCount: number;
    netMinutes: number;
    hours: number;
    hourlyRate: number;
    amount: number;
  };
  deductions: {
    itisRate: number;
    incomeTax: number;
    workerSocialSecurityRate: number;
    workerSocialSecurity: number;
    workerSocialSecuritySource: "calculated_from_saved_hours";
    total: number;
  };
  totalsToDate: {
    grossTaxablePay: number;
    taxPaid: number;
    source: "calculated_from_saved_hours";
  };
  grossTaxablePay: number;
  netPay: number;
  warnings: SalaryAdviceWarningCode[];
}

export interface WorkerPayrollSummary {
  timezone: string;
  asOfDate: string;
  currentMonthStart: string;
  currentMonthMinutes: number;
  currentMonthShifts: number;
  totalCompletedMinutes: number;
  totalCompletedShifts: number;
}

export type Role = "admin" | "worker";
export type ShiftState = "off_shift" | "working" | "on_break" | "complete";
export type ShiftAction = "clock_in" | "start_break" | "end_break" | "clock_out";

export interface GoogleAuthRequest {
  id: string;
  organizationId: string;
  requestType: "access" | "migration";
  email: string;
  displayName: string;
  existingUserId: string | null;
  requestedAt: string;
}

export interface PasswordResetRequest {
  id: string;
  userId: string;
  organizationId: string;
  email: string;
  displayName: string;
  requestedAt: string;
}

export interface RequestHistoryItem {
  id: string;
  category: "google" | "password_reset";
  requestType: string;
  email: string;
  displayName: string;
  status: string;
  reason: string | null;
  requestedAt: string;
  reviewedAt: string | null;
  reviewerName: string | null;
}

export interface LocationEvidence {
  latitude: number;
  longitude: number;
  accuracy: number;
}

export interface ShiftEvent {
  id: string;
  type: ShiftAction;
  at: string;
  location: LocationEvidence;
  photo?: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  code: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  radius_m: number;
  is_active: boolean;
  created_at: string;
}

export interface ShiftSnapshot {
  id: string;
  state: ShiftState;
  clockInAt: string | null;
  breakStartedAt: string | null;
  breakEndedAt: string | null;
  clockOutAt: string | null;
  projectId?: string | null;
  projectName?: string | null;
  events: ShiftEvent[];
}

export interface AdminSnapshot {
  user_id: string;
  display_name: string;
  role: Role;
  state: ShiftState;
  clock_in_at: string | null;
  break_started_at: string | null;
  break_ended_at: string | null;
  clock_out_at: string | null;
  project_id?: string | null;
  project_name?: string | null;
  events: ShiftEvent[];
}

export interface ShiftHistoryRecord {
  id: string;
  user_id: string;
  display_name: string;
  work_date: string;
  state: ShiftState;
  clock_in_at: string;
  break_started_at: string | null;
  break_ended_at: string | null;
  clock_out_at: string | null;
  project_id?: string | null;
  project_name?: string | null;
  duration_minutes: number;
  break_minutes: number;
  net_minutes: number;
  events: ShiftEvent[];
  admin_adjustment: ShiftAdjustmentNotice | null;
}

export interface ShiftAdjustmentNotice {
  kind: "created" | "adjusted";
  reason: string;
  adjusted_at: string;
}

const transition: Record<ShiftState, Partial<Record<ShiftAction, ShiftState>>> = {
  off_shift: { clock_in: "working" },
  working: { start_break: "on_break", clock_out: "complete" },
  on_break: { end_break: "working" },
  complete: {},
};

export function nextState(state: ShiftState, action: ShiftAction): ShiftState | null {
  return transition[state][action] ?? null;
}

/** Carries the translation key of what to tell the worker. */
export class LocationError extends Error {
  constructor(readonly key: "locationUnsupported" | "locationDenied" | "locationFailed") {
    super(key);
    this.name = "LocationError";
  }
}

export function requestLocation(): Promise<LocationEvidence> {
  if (!navigator.geolocation) {
    return Promise.reject(new LocationError("locationUnsupported"));
  }
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({
        latitude: Number(coords.latitude.toFixed(7)),
        longitude: Number(coords.longitude.toFixed(7)),
        accuracy: Math.round(coords.accuracy),
      }),
      (error) => reject(new LocationError(error.code === error.PERMISSION_DENIED
        ? "locationDenied"
        : "locationFailed")),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 10_000 },
    );
  });
}

export async function signIn(email: string, password: string): Promise<SessionUser> {
  const result = await backend.post<{ user: SessionUser }>("/api/auth/login", { email, password });
  return result.user;
}

export async function requestPasswordReset(email: string): Promise<void> {
  await backend.post<{ ok: true }>("/api/auth/password-reset/request", { email });
}

export async function completePasswordReset(token: string, password: string): Promise<void> {
  await backend.post<{ ok: true }>("/api/auth/password-reset/complete", { token, password });
}

export function startGoogleSignIn(mode: "signin" | "link" = "signin"): void {
  window.location.assign(`/api/auth/google/start?mode=${mode}`);
}

export async function registerWorker(input: {
  invitationToken: string;
  email: string;
  password: string;
  displayName: string;
  phone?: string;
}): Promise<SessionUser> {
  const result = await backend.post<{ user: SessionUser }>("/api/auth/register", input);
  return result.user;
}

export async function loadSession(): Promise<SessionUser> {
  const result = await backend.get<{ user: SessionUser }>("/api/session");
  return result.user;
}

export async function signOut(): Promise<void> {
  await backend.post<{ ok: true }>("/api/auth/logout", {}, true);
}

export async function changePassword(password: string): Promise<SessionUser> {
  const result = await backend.post<{ user: SessionUser }>("/api/auth/password", { password }, true);
  return result.user;
}

export async function loadWorkerPayrollProfile(): Promise<WorkerPayrollProfile | null> {
  const result = await backend.get<{ profile: WorkerPayrollProfile | null }>("/api/worker/payroll-profile");
  return result.profile;
}

export async function loadWorkerPayrollSummary(): Promise<WorkerPayrollSummary> {
  return backend.get<WorkerPayrollSummary>("/api/worker/payroll-summary");
}

export async function saveWorkerPayrollProfile(input: {
  legalName: string;
  address: string;
  employeeNumber: string;
  taxReference?: string;
  socialReference?: string;
  itisRate: number;
}): Promise<WorkerPayrollProfile> {
  const result = await backend.post<{ profile: WorkerPayrollProfile }>("/api/worker/payroll-profile", input, true);
  return result.profile;
}

export async function loadAdminPayrollProfiles(): Promise<PayrollProfile[]> {
  return backend.get<PayrollProfile[]>("/api/admin/payroll-profiles");
}

export async function loadAdminPayrollSettings(): Promise<PayrollSettings | null> {
  return backend.get<PayrollSettings | null>("/api/admin/payroll-settings");
}

export async function saveAdminPayrollSettings(input: {
  businessName: string;
  businessAddress: string;
}): Promise<PayrollSettings> {
  return backend.post<PayrollSettings>("/api/admin/payroll-settings", input, true);
}

export async function calculateAdminSalaryAdvice(input: {
  userId: string;
  periodType: SalaryAdvicePeriodType;
  periodStart: string;
  payDate: string;
}): Promise<SalaryAdvice> {
  return backend.post<SalaryAdvice>("/api/admin/salary-advice", input, true);
}

export async function saveAdminPayrollProfileCompensation(userId: string, hourlyRate: number, itisRate: number): Promise<PayrollProfile> {
  return backend.post<PayrollProfile>(
    `/api/admin/payroll-profiles/${encodeURIComponent(userId)}/compensation`,
    { hourlyRate, itisRate },
    true,
  );
}

export async function revealAdminPayrollProfile(userId: string): Promise<PayrollProfileDetails> {
  return backend.post<PayrollProfileDetails>(
    `/api/admin/payroll-profiles/${encodeURIComponent(userId)}/reveal`,
    {},
    true,
  );
}

export async function runShiftAction(
  action: ShiftAction,
  location: LocationEvidence,
  idempotencyKey: string,
  projectId?: string,
  occurredAt?: string,
): Promise<ShiftSnapshot> {
  return backend.post<ShiftSnapshot>("/api/shift/action", {
    action,
    location,
    idempotencyKey,
    projectId,
    occurredAt,
  }, true);
}

export async function createInvitation(): Promise<{ token: string; expiresAt: string }> {
  return backend.post<{ token: string; expiresAt: string }>("/api/invitations", {}, true);
}

export async function loadGoogleAuthRequests(): Promise<GoogleAuthRequest[]> {
  return backend.get<GoogleAuthRequest[]>("/api/admin/auth-requests");
}

export async function reviewGoogleAuthRequest(
  requestId: string,
  decision: "approve" | "reject",
  reason?: string,
): Promise<void> {
  await backend.post<{ ok: true }>(
    `/api/admin/auth-requests/${encodeURIComponent(requestId)}/${decision}`,
    reason ? { reason } : {},
    true,
  );
}

export async function loadPasswordResetRequests(): Promise<PasswordResetRequest[]> {
  return backend.get<PasswordResetRequest[]>("/api/admin/password-reset-requests");
}

export async function loadRequestHistory(): Promise<RequestHistoryItem[]> {
  return backend.get<RequestHistoryItem[]>("/api/admin/request-history");
}

export async function issuePasswordReset(requestId: string): Promise<{ resetUrl: string; expiresAt: string }> {
  return backend.post<{ resetUrl: string; expiresAt: string }>(
    `/api/admin/password-reset-requests/${encodeURIComponent(requestId)}/issue`,
    {},
    true,
  );
}

export async function rejectPasswordReset(requestId: string, reason?: string): Promise<void> {
  await backend.post<{ ok: true }>(
    `/api/admin/password-reset-requests/${encodeURIComponent(requestId)}/reject`,
    reason ? { reason } : {},
    true,
  );
}

export async function loadProjects(): Promise<Project[]> {
  return backend.get<Project[]>("/api/projects");
}

export async function saveProject(input: {
  id?: string;
  name: string;
  code?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  radiusM?: number;
  isActive?: boolean;
}): Promise<Project> {
  return backend.post<Project>("/api/admin/projects", input, true);
}

export async function createWorkerProject(input: {
  name: string;
  description: string;
}): Promise<Project> {
  return backend.post<Project>("/api/worker/projects", input, true);
}

export async function loadWorkerShift(): Promise<ShiftSnapshot> {
  return backend.get<ShiftSnapshot>("/api/worker/today");
}

export async function loadAdminToday(): Promise<AdminSnapshot[]> {
  return backend.get<AdminSnapshot[]>("/api/admin/today");
}

export async function loadAdminHistory(params?: {
  userId?: string;
  projectId?: string;
  startDate?: string;
  endDate?: string;
}): Promise<ShiftHistoryRecord[]> {
  const query = new URLSearchParams();
  if (params?.userId && params.userId !== "all") query.set("user_id", params.userId);
  if (params?.projectId && params.projectId !== "all") query.set("project_id", params.projectId);
  if (params?.startDate) query.set("start_date", params.startDate);
  if (params?.endDate) query.set("end_date", params.endDate);
  const qStr = query.toString();
  return backend.get<ShiftHistoryRecord[]>(`/api/admin/shifts/history${qStr ? `?${qStr}` : ""}`);
}

export async function loadWorkerHistory(params?: {
  startDate?: string;
  endDate?: string;
}): Promise<ShiftHistoryRecord[]> {
  const query = new URLSearchParams();
  if (params?.startDate) query.set("start_date", params.startDate);
  if (params?.endDate) query.set("end_date", params.endDate);
  const qStr = query.toString();
  return backend.get<ShiftHistoryRecord[]>(`/api/worker/shifts/history${qStr ? `?${qStr}` : ""}`);
}

export async function adjustShift(input: {
  breakMinutes?: number;
  shiftId: string;
  clockInAt?: string;
  clockOutAt?: string;
  reason: string;
}): Promise<{ ok: true; shiftId: string }> {
  return backend.post<{ ok: true; shiftId: string }>("/api/admin/shifts/adjust", input, true);
}

export async function createAdminShift(input: {
  breakMinutes?: number;
  userId: string;
  projectId?: string;
  clockInAt: string;
  clockOutAt: string;
  description: string;
}): Promise<{ ok: true; shiftId: string }> {
  return backend.post<{ ok: true; shiftId: string }>("/api/admin/shifts/create", input, true);
}

export function calculateDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

/** A day of the calendar, such as "2026-12-31": it is the same day in every time zone. */
export function formatCalendarDate(value: string, lang: Language): string {
  const date = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(date.getTime())) return value;
  return new Intl.DateTimeFormat(locales[lang], { timeZone: "UTC", dateStyle: "medium" }).format(date);
}

export function formatRecordedTime(
  value: string | Date | null | undefined,
  timezone: string,
  lang: Language,
): string {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) return "";

  try {
    return new Intl.DateTimeFormat(locales[lang], {
      timeZone: timezone,
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  } catch {
    return date.toLocaleTimeString(locales[lang], { hour: "2-digit", minute: "2-digit" });
  }
}

export function formatRecordedDateTime(
  value: string | Date | null | undefined,
  timezone: string,
  lang: Language,
): string {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) return "";

  try {
    return new Intl.DateTimeFormat(locales[lang], {
      timeZone: timezone,
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date);
  } catch {
    return date.toLocaleString(locales[lang]);
  }
}

function workedMinutes(events: ShiftEvent[], state: ShiftState, now: number): number {
  let activeSince: number | null = null;
  let milliseconds = 0;
  // The server closes a shift 24 hours after clock-in; stop the counter there too.
  const clockIn = events.find((event) => event.type === "clock_in");
  if (clockIn) now = Math.min(now, new Date(clockIn.at).getTime() + 24 * 3_600_000);
  for (const event of events) {
    const occurredAt = new Date(event.at).getTime();
    if (!Number.isFinite(occurredAt)) continue;
    if (event.type === "clock_in" || event.type === "end_break") {
      activeSince = occurredAt;
    } else if ((event.type === "start_break" || event.type === "clock_out") && activeSince !== null) {
      milliseconds += Math.max(0, occurredAt - activeSince);
      activeSince = null;
    }
  }
  if (state === "working" && activeSince !== null) {
    milliseconds += Math.max(0, now - activeSince);
  }
  return Math.floor(milliseconds / 60_000);
}

export function formatWorkedDuration(
  events: ShiftEvent[],
  state: ShiftState,
  now = Date.now(),
): string {
  return formatMinutes(workedMinutes(events, state, now));
}

/** Net minutes of the shifts finished today plus the ones on screen, each shift once. */
export function workedTodayMinutes(
  history: ShiftHistoryRecord[],
  onScreen: ShiftSnapshot[],
  timezone: string,
  now = Date.now(),
): number {
  const dayOf = (at: string | Date) => shiftDateTime(at, timezone).slice(0, 10);
  const today = dayOf(new Date(now));
  const pending = new Map(onScreen.map((shift) => [shift.id, shift]));
  let minutes = 0;
  for (const record of history) {
    if (record.state !== "complete") continue;
    pending.delete(record.id);
    if (record.work_date === today) minutes += record.net_minutes;
  }
  for (const { events, state } of pending.values()) {
    const clockIn = events.find((event) => event.type === "clock_in");
    // An open shift counts whole even if it began yesterday; a finished one belongs to the day it began.
    if (!clockIn || (state === "complete" && dayOf(clockIn.at) !== today)) continue;
    minutes += workedMinutes(events, state, now);
  }
  return minutes;
}

export function actionLabel(action: ShiftAction): string {
  return ({
    clock_in: "Clock in",
    start_break: "Start break",
    end_break: "End break",
    clock_out: "Finish shift",
  })[action];
}
