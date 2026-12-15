import { apiFetch } from '@/lib/api/client';

/*
 * DoLearnn Admissions API (/api/admissions). Public reads work signed out;
 * /me, /consultant and /manage need a signed-in account.
 */

const BASE = '/admissions';

function qs(params: Record<string, string | number | boolean | null | undefined>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}

const get = <T,>(path: string) => apiFetch<T>(`${BASE}${path}`);
const send = <T,>(method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body?: unknown) =>
  apiFetch<T>(`${BASE}${path}`, { method, body: body === undefined ? undefined : JSON.stringify(body) });

// ---------------------------------------------------------------------------
// Shared types
// ---------------------------------------------------------------------------

export type Verification = 'UNVERIFIED' | 'VERIFIED' | 'OFFICIAL' | 'OUTDATED';
export type InstitutionType = 'UNIVERSITY' | 'POLYTECHNIC' | 'COLLEGE_OF_EDUCATION' | 'MONOTECHNIC' | 'OTHER';
export type Ownership = 'FEDERAL' | 'STATE' | 'PRIVATE';
export type ExamBody = 'WAEC' | 'NECO' | 'NABTEB' | 'WAEC_GCE' | 'NECO_GCE';
export type Outcome = 'ELIGIBLE' | 'NOT_ELIGIBLE' | 'INCOMPLETE' | 'UNABLE_TO_VERIFY';
export type Tier = 'COMPETITIVE' | 'REACH' | 'ALTERNATIVE';

export interface SourceRef {
  title: string;
  url: string | null;
  sourceType: string;
  accessedAt: string;
}

export interface Provenance {
  verification: Verification;
  source: SourceRef | null;
  collectedAt?: string | null;
  lastVerifiedAt?: string | null;
  verificationNote?: string | null;
}

export interface Subject {
  code: string;
  name: string;
  isUtme: boolean;
  isOlevel: boolean;
}

export interface Session {
  id: string;
  name: string;
  startYear: number;
  isCurrent?: boolean;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  description: string | null;
}

export interface Meta {
  states: string[];
  subjects: Subject[];
  sessions: Session[];
  currentSession: Session | null;
  categories: Category[];
  fields: string[];
  counts: { institutions: number; courses: number; offerings: number };
}

export interface InstitutionCard {
  id: string;
  slug: string;
  name: string;
  shortName: string | null;
  type: InstitutionType;
  ownership: Ownership;
  state: string;
  city: string | null;
  logoUrl: string | null;
  isDemo: boolean;
  verification: Verification;
  website: string | null;
  courseCount: number;
  facultyCount: number;
  saved: boolean;
}

export interface Paged<T> {
  total: number;
  page?: number;
  pageSize?: number;
  items: T[];
}

export interface SubjectRuleView {
  pick: number;
  from: string[];
  subjects?: Array<{ code: string; name: string }>;
  label?: string | null;
  text?: string;
  minGrade?: string | null;
}

export interface RequirementView extends Provenance {
  id: string;
  session: { id: string; name: string; startYear: number };
  minUtmeScore: number | null;
  utmeRules: SubjectRuleView[];
  olevelRules: SubjectRuleView[];
  olevelMinCredits: number;
  olevelMaxSittings: number;
  acceptedBodies: ExamBody[];
  postUtmeRequired: boolean;
  postUtmeMinScore: number | null;
  postUtmeMaxScore: number | null;
  directEntry: string | null;
  otherConditions: string[];
  notes: string | null;
  [key: string]: unknown;
}

export interface CutoffView extends Provenance {
  id: string;
  kind: string;
  scoreType: 'UTME' | 'AGGREGATE' | 'POST_UTME';
  value: number;
  maxScore: number | null;
  label: string | null;
  notes: string | null;
  session: { id: string; name: string; startYear: number };
  [key: string]: unknown;
}

export interface FormulaView extends Provenance {
  id: string;
  name: string;
  session: { id: string; name: string; startYear: number };
  maxScore: number;
  explanation: string | null;
  components: Array<Record<string, unknown>>;
  rounding?: { mode: string; decimals: number };
  offeringIds?: string[];
  [key: string]: unknown;
}

/* The detailed payloads are large and evolve with the backend; pages read the fields they need. */
export type Loose = Record<string, any>;

export interface EligibilityCheck {
  key: string;
  requirement: string;
  studentResult: string;
  status: 'MET' | 'NOT_MET' | 'MISSING' | 'PENDING' | 'UNKNOWN' | 'MANUAL' | 'WARNING';
  explanation: string;
  action?: string;
}

export interface AggregateStep {
  key: string;
  label: string;
  working: string;
  value: number | null;
  weight: number;
  missing?: string;
}

export interface AggregateResult {
  formulaName: string;
  maxScore: number;
  steps: AggregateStep[];
  total: number | null;
  partialTotal: number;
  missing: string[];
}

export interface EligibilityReport {
  id: string | null;
  createdAt: string;
  offering: { id: string; institution: Loose; course: Loose };
  session: { id: string; name: string };
  requirementSession: string | null;
  requirementVerification: Verification | null;
  requirementSource: SourceRef | null;
  outcome: Outcome;
  provisionalOutcome: Outcome | null;
  summary: string;
  checks: EligibilityCheck[];
  aggregate: (AggregateResult & { formula: { id: string; name: string; sessionName: string; verification: Verification } }) | null;
  isDemo: boolean;
  [key: string]: unknown;
}

// ---------------------------------------------------------------------------
// Public
// ---------------------------------------------------------------------------

export const getMeta = () => get<Meta>('/meta');

/** What learners can open: CLOSED (coming soon), DIRECTORY (step A: requirements) or OPEN (step B). */
export type LaunchStage = 'CLOSED' | 'DIRECTORY' | 'OPEN';
export const getLaunch = () => get<{ stage: LaunchStage; advisers: boolean }>('/launch');
export const joinWaitlist = (input: { firstName: string; whatsapp: string; course: string; school: string }) =>
  send<{ ok: true; updated: boolean }>('POST', '/waitlist', input);
export const quickSearch = (q: string) => get<{ institutions: Loose[]; courses: Loose[] }>(`/search${qs({ q })}`);
export const listInstitutions = (params: Record<string, string | number | undefined>) =>
  get<Paged<InstitutionCard>>(`/institutions${qs(params)}`);
export const getInstitution = (slug: string) => get<Loose>(`/institutions/${encodeURIComponent(slug)}`);
export const compareInstitutions = (slugs: string[]) => get<Loose>(`/institutions/compare${qs({ slugs: slugs.join(',') })}`);
export const listInstitutionOfferings = (slug: string) =>
  get<Array<{ id: string; course: { id: string; name: string; slug: string }; hasRequirements: boolean }>>(`/institutions/${encodeURIComponent(slug)}/offerings`);
export const listCourses = (params: Record<string, string | number | undefined>) => get<Paged<Loose>>(`/courses${qs(params)}`);
export const getCourse = (slug: string) => get<Loose>(`/courses/${encodeURIComponent(slug)}`);
export const getOffering = (id: string) => get<Loose>(`/offerings/${encodeURIComponent(id)}`);
export const getCutoffs = (institution: string, course?: string) => get<Loose>(`/cutoffs${qs({ institution, course })}`);
export const listAnnouncements = (params: Record<string, string | number | undefined>) => get<Paged<Loose>>(`/announcements${qs(params)}`);
export const calculateAggregate = (input: {
  formulaId: string;
  useMine?: boolean;
  utmeTotal?: number | null;
  postUtme?: { score: number; maxScore: number } | null;
  olevelGrades?: Record<string, string> | null;
}) => send<Loose & AggregateResult>('POST', '/aggregate/calculate', input);
export const listCategories = () => get<Category[]>('/consult/categories');
export const listConsultants = (params: Record<string, string | number | undefined>) => get<Paged<Loose>>(`/consultants${qs(params)}`);
export const getConsultant = (id: string) => get<Loose>(`/consultants/${encodeURIComponent(id)}`);

// ---------------------------------------------------------------------------
// The learner
// ---------------------------------------------------------------------------

export interface Capabilities {
  staffRole: 'SUPER_ADMIN' | 'DATA_MANAGER' | 'SUPPORT_AGENT' | null;
  permissions: string[];
  consultant: { id: string; status: string } | null;
}

export const getCapabilities = () => get<Capabilities>('/me/capabilities');
export const getDashboard = () => get<Loose>('/me/dashboard');
export const listMyNotifications = () => get<Array<{ id: string; title: string; body: string; read: boolean; link: string | null; createdAt: string }>>('/me/notifications');
export const getProfile = () => get<Loose>('/me/profile');
export const saveProfile = (input: Loose) => send<Loose>('PUT', '/me/profile', input);
export const saveUtme = (input: Loose) => send<Loose>('PUT', '/me/profile/utme', input);
export const deleteUtme = (id: string) => send<Loose>('DELETE', `/me/profile/utme/${id}`);
export const addSitting = (input: Loose) => send<Loose>('POST', '/me/profile/sittings', input);
export const updateSitting = (id: string, input: Loose) => send<Loose>('PUT', `/me/profile/sittings/${id}`, input);
export const deleteSitting = (id: string) => send<Loose>('DELETE', `/me/profile/sittings/${id}`);
export const addPostUtme = (input: Loose) => send<Loose>('POST', '/me/profile/post-utme', input);
export const deletePostUtme = (id: string) => send<Loose>('DELETE', `/me/profile/post-utme/${id}`);
export const exportMyData = () => get<Loose>('/me/data-export');
export const deleteMyData = () => send<{ deleted: number }>('DELETE', '/me/data', { confirm: 'DELETE' });

export const getSaved = () => get<Loose>('/me/saved');
export const saveInstitution = (id: string, notify = true) => send<Loose>('PUT', `/me/saved/institutions/${id}`, { notify });
export const unsaveInstitution = (id: string) => send<Loose>('DELETE', `/me/saved/institutions/${id}`);
export const saveCourse = (id: string) => send<Loose>('PUT', `/me/saved/courses/${id}`, {});
export const unsaveCourse = (id: string) => send<Loose>('DELETE', `/me/saved/courses/${id}`);
export const shortlist = (offeringId: string, input: { rank?: number | null; note?: string | null } = {}) =>
  send<Loose>('PUT', `/me/shortlist/${offeringId}`, input);
export const unshortlist = (offeringId: string) => send<Loose>('DELETE', `/me/shortlist/${offeringId}`);

export const checkEligibility = (input: { offeringId: string; sessionId?: string | null; save?: boolean }) =>
  send<EligibilityReport>('POST', '/me/eligibility', input);
export const listEligibility = () => get<Loose[]>('/me/eligibility');
export const getEligibility = (id: string) => get<EligibilityReport>(`/me/eligibility/${id}`);
export const deleteEligibility = (id: string) => send<Loose>('DELETE', `/me/eligibility/${id}`);

export const runRecommendations = () => send<Loose>('POST', '/me/recommendations');
export const latestRecommendations = () => get<{ report: Loose | null }>('/me/recommendations/latest');
export const listRecommendationReports = () => get<Loose[]>('/me/recommendations');

export interface ChatMessage {
  id: string;
  role: 'USER' | 'ASSISTANT';
  content: string;
  sources: Array<{ title: string; url: string; kind: 'dolearnn' | 'official' }>;
  actions: Array<{ type: 'consult'; categorySlug: string; reason: string }>;
  createdAt: string;
}
export interface AnalystUsage {
  enabled: boolean;
  plan: 'FREE' | 'PRO';
  used: number;
  limit: number | null;
  remaining: number | null;
}
export const getAnalyst = () => get<{ usage: AnalystUsage; conversations: Array<{ id: string; title: string; updatedAt: string }> }>('/me/analyst');
export const getConversation = (id: string) => get<{ id: string; title: string; messages: ChatMessage[] }>(`/me/analyst/conversations/${id}`);
export const deleteConversation = (id: string) => send<Loose>('DELETE', `/me/analyst/conversations/${id}`);
export const askAnalyst = (input: { conversationId?: string; message: string }) =>
  send<{ conversationId: string; title: string; message: ChatMessage; usage: AnalystUsage }>('POST', '/me/analyst/ask', input);

export const listMyBookings = () => get<Loose[]>('/me/bookings');
export const createBooking = (input: { slotId: string; categoryId: string; concern: string }) => send<Loose>('POST', '/me/bookings', input);
export const payBooking = (id: string) => send<{ authorizationUrl: string; reference: string }>('POST', `/me/bookings/${id}/pay`);
export const confirmBookingPayment = (reference: string) => send<Loose>('POST', '/me/bookings/confirm-payment', { reference });
export const cancelBooking = (id: string, reason?: string) => send<Loose>('POST', `/me/bookings/${id}/cancel`, { reason: reason || null });
export const rescheduleBooking = (id: string, slotId: string) => send<Loose>('POST', `/me/bookings/${id}/reschedule`, { slotId });
export const reviewBooking = (id: string, input: { rating: number; comment?: string }) => send<Loose>('POST', `/me/bookings/${id}/review`, input);

export const listMyTickets = () => get<Loose[]>('/me/tickets');
export const createTicket = (input: { kind: 'SUPPORT' | 'DATA_ISSUE' | 'BOOKING_DISPUTE'; subject: string; body: string; entityType?: string | null; entityId?: string | null }) =>
  send<Loose>('POST', '/me/tickets', input);

// ---------------------------------------------------------------------------
// Consultant workspace
// ---------------------------------------------------------------------------

export const getMyConsultant = () => get<Loose>('/consultant/me');
export const saveMyConsultant = (input: Loose) => send<Loose>('PUT', '/consultant/me', input);
export const listMySlots = () => get<Array<{ id: string; startsAt: string; endsAt: string; status: string; bookingId: string | null }>>('/consultant/slots');
export const addSlots = (input: Loose) => send<{ added: number; skipped: number }>('POST', '/consultant/slots', input);
export const removeSlot = (id: string) => send<Loose>('DELETE', `/consultant/slots/${id}`);
export const listConsultantBookings = (scope: 'upcoming' | 'past' | 'all') => get<Loose[]>(`/consultant/bookings${qs({ scope })}`);
export const completeConsultation = (id: string, followUp?: string) => send<Loose>('POST', `/consultant/bookings/${id}/complete`, { followUp: followUp || null });
export const saveFollowUp = (id: string, followUp: string) => send<Loose>('POST', `/consultant/bookings/${id}/follow-up`, { followUp });
export const markNoShow = (id: string) => send<Loose>('POST', `/consultant/bookings/${id}/no-show`);
export const consultantCancel = (id: string, reason: string) => send<Loose>('POST', `/consultant/bookings/${id}/cancel`, { reason });
export const setMeetingUrl = (id: string, meetingUrl: string) => send<Loose>('PUT', `/consultant/bookings/${id}/meeting`, { meetingUrl });

// ---------------------------------------------------------------------------
// Admissions console
// ---------------------------------------------------------------------------

export const manage = {
  overview: () => get<Loose>('/manage/overview'),
  coverage: (params: Record<string, string | number | undefined>) => get<Loose>(`/manage/coverage${qs(params)}`),
  queue: (kind: string) => get<Loose>(`/manage/queue${qs({ kind, pageSize: 50 })}`),

  institutions: (params: Record<string, string | number | undefined>) => get<Paged<Loose>>(`/manage/institutions${qs(params)}`),
  institution: (id: string) => get<Loose>(`/manage/institutions/${id}`),
  createInstitution: (input: Loose) => send<Loose>('POST', '/manage/institutions', input),
  updateInstitution: (id: string, input: Loose) => send<Loose>('PUT', `/manage/institutions/${id}`, input),
  setInstitutionStatus: (id: string, status: string) => send<Loose>('POST', `/manage/institutions/${id}/status`, { status }),
  deleteInstitution: (id: string) => send<Loose>('DELETE', `/manage/institutions/${id}`),
  createFaculty: (institutionId: string, input: Loose) => send<Loose>('POST', `/manage/institutions/${institutionId}/faculties`, input),
  deleteFaculty: (id: string) => send<Loose>('DELETE', `/manage/faculties/${id}`),
  createDepartment: (institutionId: string, input: Loose) => send<Loose>('POST', `/manage/institutions/${institutionId}/departments`, input),

  courses: (params: Record<string, string | number | undefined>) => get<Paged<Loose>>(`/manage/courses${qs(params)}`),
  createCourse: (input: Loose) => send<Loose>('POST', '/manage/courses', input),
  updateCourse: (id: string, input: Loose) => send<Loose>('PUT', `/manage/courses/${id}`, input),
  deleteCourse: (id: string) => send<Loose>('DELETE', `/manage/courses/${id}`),
  createOffering: (input: Loose) => send<Loose>('POST', '/manage/offerings', input),
  updateOffering: (id: string, input: Loose) => send<Loose>('PUT', `/manage/offerings/${id}`, input),
  deleteOffering: (id: string) => send<Loose>('DELETE', `/manage/offerings/${id}`),
  requirements: (offeringId: string) => get<Loose[]>(`/manage/offerings/${offeringId}/requirements`),
  saveRequirement: (input: Loose) => send<Loose>('PUT', '/manage/requirements', input),
  copyRequirement: (id: string, sessionId: string) => send<Loose>('POST', `/manage/requirements/${id}/copy`, { sessionId }),
  deleteRequirement: (id: string) => send<Loose>('DELETE', `/manage/requirements/${id}`),

  cutoffs: (params: Record<string, string | number | boolean | undefined>) => get<Paged<Loose>>(`/manage/cutoffs${qs(params)}`),
  createCutoff: (input: Loose) => send<Loose>('POST', '/manage/cutoffs', input),
  updateCutoff: (id: string, input: Loose) => send<Loose>('PUT', `/manage/cutoffs/${id}`, input),
  deleteCutoff: (id: string) => send<Loose>('DELETE', `/manage/cutoffs/${id}`),

  testFormula: (input: Loose) => send<{ problems: string[]; result: AggregateResult }>('POST', '/manage/formulas/test', input),
  createFormula: (input: Loose) => send<Loose>('POST', '/manage/formulas', input),
  updateFormula: (id: string, input: Loose) => send<Loose>('PUT', `/manage/formulas/${id}`, input),
  deleteFormula: (id: string) => send<Loose>('DELETE', `/manage/formulas/${id}`),

  createFact: (input: Loose) => send<Loose>('POST', '/manage/facts', input),
  deleteFact: (id: string) => send<Loose>('DELETE', `/manage/facts/${id}`),

  announcements: (params: Record<string, string | number | undefined>) => get<Paged<Loose>>(`/manage/announcements${qs(params)}`),
  createAnnouncement: (input: Loose) => send<Loose>('POST', '/manage/announcements', input),
  setAnnouncementStatus: (id: string, status: 'PUBLISHED' | 'ARCHIVED') => send<Loose>('POST', `/manage/announcements/${id}/status`, { status }),
  deleteAnnouncement: (id: string) => send<Loose>('DELETE', `/manage/announcements/${id}`),

  sources: (params: Record<string, string | number | undefined>) => get<Paged<Loose>>(`/manage/sources${qs(params)}`),
  createSource: (input: Loose) => send<Loose>('POST', '/manage/sources', input),
  verify: (input: { entityType: string; entityId: string; status: Verification; sourceId?: string | null; note?: string | null; reviewDueAt?: string | null }) =>
    send<Loose>('POST', '/manage/verify', input),
  history: (entityType: string, entityId: string) => get<Loose[]>(`/manage/verify/history${qs({ entityType, entityId })}`),

  sessions: () => get<Session[]>('/manage/sessions'),
  createSession: (startYear: number) => send<Loose>('POST', '/manage/sessions', { startYear }),
  setCurrentSession: (id: string) => send<Loose>('POST', `/manage/sessions/${id}/current`),
  subjects: () => get<Subject[]>('/manage/subjects'),
  saveSubject: (input: Loose) => send<Loose>('PUT', '/manage/subjects', input),

  importRows: (input: { kind: string; rows: Loose[]; sourceId?: string | null; dryRun: boolean }) => send<Loose>('POST', '/manage/import', input),
  exportRows: (kind: string) => get<{ kind: string; rows: Loose[] }>(`/manage/export${qs({ kind })}`),

  consultants: (status?: string) => get<Paged<Loose>>(`/manage/consultants${qs({ status, pageSize: 100 })}`),
  decideConsultant: (id: string, input: { status: string; note?: string | null; experienceVerified?: boolean }) =>
    send<Loose>('POST', `/manage/consultants/${id}/decision`, input),
  categories: () => get<Loose[]>('/manage/categories'),
  saveCategory: (id: string | null, input: Loose) => (id ? send<Loose>('PUT', `/manage/categories/${id}`, input) : send<Loose>('POST', '/manage/categories', input)),
  reviews: () => get<Paged<Loose>>('/manage/reviews?pageSize=100'),
  setReviewHidden: (id: string, hidden: boolean) => send<Loose>('POST', `/manage/reviews/${id}/hidden`, { hidden }),

  bookings: (params: Record<string, string | number | undefined>) => get<Paged<Loose>>(`/manage/bookings${qs(params)}`),
  cancelBooking: (id: string, reason: string, refund: boolean) => send<Loose>('POST', `/manage/bookings/${id}/cancel`, { reason, refund }),
  refund: (paymentId: string, note: string, amount?: number) => send<Loose>('POST', `/manage/payments/${paymentId}/refund`, { note, amount }),
  markRefunded: (paymentId: string) => send<Loose>('POST', `/manage/payments/${paymentId}/refunded`),

  settings: () => get<Loose>('/manage/settings'),
  saveSettings: (input: Loose) => send<Loose>('PUT', '/manage/settings', input),
  waitlist: (params: { q?: string; page?: number }) => get<Paged<Loose> & { all: number; topCourses: Array<{ name: string; count: number }>; topSchools: Array<{ name: string; count: number }> }>(`/manage/waitlist${qs({ ...params, pageSize: 50 })}`),
  exportWaitlist: () => get<{ exportedAt: string; rows: Loose[] }>('/manage/waitlist/export'),
  removeFromWaitlist: (id: string) => send<Loose>('DELETE', `/manage/waitlist/${id}`),
  staff: () => get<Loose>('/manage/staff'),
  grantStaff: (email: string, role: string) => send<Loose>('POST', '/manage/staff', { email, role }),
  revokeStaff: (userId: string) => send<Loose>('DELETE', `/manage/staff/${userId}`),

  students: (q?: string) => get<Paged<Loose>>(`/manage/students${qs({ q, pageSize: 50 })}`),
  student: (userId: string) => get<Loose>(`/manage/students/${userId}`),
  tickets: (status?: string) => get<Paged<Loose>>(`/manage/tickets${qs({ status, pageSize: 100 })}`),
  updateTicket: (id: string, input: { status: string; resolution?: string | null; assignToMe?: boolean }) => send<Loose>('PATCH', `/manage/tickets/${id}`, input),
  audit: (page = 1) => get<Paged<Loose>>(`/manage/audit${qs({ page, pageSize: 50 })}`),
};
