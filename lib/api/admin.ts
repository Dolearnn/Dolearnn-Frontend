import { apiFetch } from '@/lib/api/client';
import { mapSession, mapStudent } from '@/lib/api/family';
import type {
  Child,
  DayOfWeek,
  CurrentLevel,
  GenderPreference,
  GradeLevel,
  IntakeForm,
  LearningGoal,
  Session,
  SessionBookingRequest,
  Teacher,
  TimeBlock,
} from '@/lib/types';

interface ApiUser {
  name: string;
  email: string;
}

interface ApiTeacher {
  id: string;
  userId: string;
  name: string;
  timezone?: string | null;
  firstName: string;
  lastName: string;
  email: string;
  phoneCountry?: string | null;
  phoneNumber?: string | null;
  gender?: string | null;
  bio?: string | null;
  subjects: string[];
  qualifications: string[];
  hourlyRate: string | number;
  rating: string | number;
  totalSessions: number;
  studentCount?: number;
  upcomingCount?: number;
  status: string;
  terminationReason?: string | null;
  terminatedAt?: string | null;
  joinedAt: string;
}

interface ApiStudent {
  id: string;
  parentId: string;
  assignedTeacherId?: string | null;
  fullName: string;
  age: number;
  grade: string;
  gradeOther?: string | null;
  school?: string | null;
  status: string;
  deactivationReason?: string | null;
  deactivatedAt?: string | null;
  intake?: unknown;
  subjectAssignments?: unknown[];
}

interface ApiSession {
  id: string;
  studentId: string;
  teacherId: string;
  subject: string;
  startsAt: string;
  durationMins: number;
  meetLink?: string | null;
  status: string;
  amount?: string | number | null;
  student?: ApiStudent | null;
  teacher?: { id: string; user?: ApiUser } | null;
  attendance?: {
    teacherConfirmedAt?: string | null;
    familyConfirmedAt?: string | null;
  } | null;
  note?: { id: string } | null;
  cancellations?: Array<{
    id: string;
    requestedBy: string;
    requestedAt: string;
    reason: string;
    status: string;
    resolvedAt?: string | null;
  }>;
}

interface ApiCancellation {
  id: string;
  sessionId: string;
  status: string;
}

interface ApiBookingRequest {
  id: string;
  studentId: string;
  subject: string;
  day: string;
  timeBlock: string;
  startTime: string;
  startDate: string;
  sessionsRequested: number;
  status: string;
  createdAt: string;
  timezone?: string | null;
  teacherTimezone?: string | null;
  student?: {
    fullName?: string;
    intake?: {
      timezone?: string | null;
    } | null;
    subjectAssignments?: Array<{
      subject: string;
      teacher?: {
        id: string;
        timezone?: string | null;
        user?: {
          name?: string;
        } | null;
      } | null;
    }>;
  } | null;
}

export const adminKeys = {
  teachers: ['admin', 'teachers'] as const,
  teachersPage: (params: ListAdminTeachersParams = {}) =>
    ['admin', 'teachers', params] as const,
  students: ['admin', 'students'] as const,
  studentsPage: (params: ListAdminStudentsParams = {}) =>
    ['admin', 'students', params] as const,
  sessions: ['admin', 'sessions'] as const,
  sessionsPage: (params: ListAdminSessionsParams = {}) =>
    ['admin', 'sessions', params] as const,
  bookingRequests: ['admin', 'sessions', 'booking-requests'] as const,
  teacherHours: ['admin', 'teachers', 'hours'] as const,
  cancellations: ['admin', 'sessions', 'cancellations'] as const,
};

const dayFromApi: Record<string, DayOfWeek> = {
  MON: 'Mon',
  TUE: 'Tue',
  WED: 'Wed',
  THU: 'Thu',
  FRI: 'Fri',
  SAT: 'Sat',
  SUN: 'Sun',
};

const timeFromApi: Record<string, TimeBlock> = {
  MORNING: 'Morning',
  AFTERNOON: 'Afternoon',
  EVENING: 'Evening',
};

const dayToApi: Record<DayOfWeek, string> = {
  Mon: 'MON',
  Tue: 'TUE',
  Wed: 'WED',
  Thu: 'THU',
  Fri: 'FRI',
  Sat: 'SAT',
  Sun: 'SUN',
};

const timeToApi: Record<TimeBlock, string> = {
  Morning: 'MORNING',
  Afternoon: 'AFTERNOON',
  Evening: 'EVENING',
};

const learningGoalToApi: Record<LearningGoal, string> = {
  'Exam prep': 'EXAM_PREP',
  'Catch up with school': 'CATCH_UP_WITH_SCHOOL',
  'Learn a new skill': 'LEARN_A_NEW_SKILL',
  'General improvement': 'GENERAL_IMPROVEMENT',
};

const currentLevelToApi: Record<CurrentLevel, string> = {
  Struggling: 'STRUGGLING',
  Average: 'AVERAGE',
  'Above average': 'ABOVE_AVERAGE',
};

const genderToApi: Record<GenderPreference, string> = {
  'No preference': 'NO_PREFERENCE',
  Male: 'MALE',
  Female: 'FEMALE',
};

const gradeToApi: Record<GradeLevel, string> = {
  SS1: 'SS1',
  SS2: 'SS2',
  SS3: 'SS3',
  'School leaver': 'SCHOOL_LEAVER',
  Other: 'OTHER',
};

function asNumber(value: string | number | null | undefined) {
  if (value === null || value === undefined) return 0;
  return typeof value === 'number' ? value : Number(value);
}

function mapTeacher(teacher: ApiTeacher): Teacher {
  return {
    id: teacher.id,
    name: teacher.name,
    firstName: teacher.firstName,
    lastName: teacher.lastName,
    email: teacher.email,
    timezone: teacher.timezone ?? undefined,
    phoneCountry: teacher.phoneCountry ?? undefined,
    phoneNumber: teacher.phoneNumber ?? undefined,
    gender:
      teacher.gender === 'MALE'
        ? 'Male'
        : teacher.gender === 'FEMALE'
          ? 'Female'
          : undefined,
    bio: teacher.bio ?? `${teacher.subjects.join(', ')} teacher.`,
    subjects: teacher.subjects,
    qualifications: teacher.qualifications,
    hourlyRate: asNumber(teacher.hourlyRate),
    rating: asNumber(teacher.rating),
    totalSessions: teacher.totalSessions,
    studentCount: teacher.studentCount ?? 0,
    upcomingCount: teacher.upcomingCount ?? 0,
    joinedAt: teacher.joinedAt,
    status: teacher.status === 'TERMINATED' ? 'Terminated' : 'Active',
    terminationReason: teacher.terminationReason ?? undefined,
    terminatedAt: teacher.terminatedAt ?? undefined,
  };
}

export interface CreateTeacherInput {
  firstName: string;
  lastName: string;
  email: string;
  timezone: string;
  phoneCountry?: string;
  phoneNumber?: string;
  gender: 'Male' | 'Female';
  bio?: string;
  subjects: string[];
  qualifications: string[];
  hourlyRate: number;
  // Optional: leave empty and the tutor sets their own password from the invite email.
  defaultPassword?: string;
}

export async function listAdminTeachers() {
  const response = await apiFetch<{
    teachers: ApiTeacher[];
    pagination: {
      page: number;
      pageSize: number;
      total: number;
      totalPages: number;
    };
    summary: {
      total: number;
      active: number;
      terminated: number;
    };
  }>('/admin/teachers?page=1&pageSize=100');
  return response.teachers.map(mapTeacher);
}

export interface ListAdminTeachersParams {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: 'All' | Teacher['status'];
}

function teacherStatusToApi(status?: ListAdminTeachersParams['status']) {
  if (!status || status === 'All') return undefined;
  return status === 'Terminated' ? 'TERMINATED' : 'ACTIVE';
}

function buildTeachersQuery(params: ListAdminTeachersParams) {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set('page', String(params.page));
  if (params.pageSize) searchParams.set('pageSize', String(params.pageSize));
  if (params.search?.trim()) searchParams.set('search', params.search.trim());
  const status = teacherStatusToApi(params.status);
  if (status) searchParams.set('status', status);
  const query = searchParams.toString();
  return query ? `?${query}` : '';
}

export async function listAdminTeachersPage(
  params: ListAdminTeachersParams = {},
) {
  const response = await apiFetch<{
    teachers: ApiTeacher[];
    pagination: {
      page: number;
      pageSize: number;
      total: number;
      totalPages: number;
    };
    summary: {
      total: number;
      active: number;
      terminated: number;
    };
  }>(`/admin/teachers${buildTeachersQuery(params)}`);

  return {
    teachers: response.teachers.map(mapTeacher),
    pagination: response.pagination,
    summary: response.summary,
  };
}

export async function createAdminTeacher(input: CreateTeacherInput) {
  const response = await apiFetch<{ teacher: ApiTeacher; inviteSent?: boolean }>('/admin/teachers', {
    method: 'POST',
    body: JSON.stringify({
      ...input,
      defaultPassword: input.defaultPassword || undefined,
      timezone: input.timezone,
      gender: input.gender === 'Male' ? 'MALE' : 'FEMALE',
    }),
  });
  return { teacher: mapTeacher(response.teacher), inviteSent: response.inviteSent ?? false };
}

/** Emails the tutor a fresh link to set their password. */
export function resendAdminTeacherInvite(teacherId: string) {
  return apiFetch<{ inviteSent: boolean }>(`/admin/teachers/${teacherId}/invite`, {
    method: 'POST',
  });
}

export async function updateAdminTeacherSubjects(teacherId: string, subjects: string[]) {
  const response = await apiFetch<{ teacher: ApiTeacher }>(`/admin/teachers/${teacherId}/subjects`, {
    method: 'PATCH',
    body: JSON.stringify({ subjects }),
  });
  return mapTeacher(response.teacher);
}

export async function updateAdminTeacherRate(
  teacherId: string,
  hourlyRate: number,
) {
  const response = await apiFetch<{ teacher: ApiTeacher }>(
    `/admin/teachers/${teacherId}/rate`,
    {
      method: 'PATCH',
      body: JSON.stringify({ hourlyRate }),
    },
  );
  return mapTeacher(response.teacher);
}

export async function terminateAdminTeacher(
  teacherId: string,
  reason: string,
) {
  const response = await apiFetch<{ teacher: ApiTeacher }>(
    `/admin/teachers/${teacherId}/terminate`,
    {
      method: 'POST',
      body: JSON.stringify({ reason }),
    },
  );
  return mapTeacher(response.teacher);
}

export async function listAdminStudents() {
  const response = await apiFetch<{
    students: ApiStudent[];
    pagination: {
      page: number;
      pageSize: number;
      total: number;
      totalPages: number;
    };
    summary: {
      total: number;
      pending: number;
      matched: number;
    };
  }>('/admin/students?page=1&pageSize=100&assignmentStatus=ALL');
  return response.students.map((student) => mapStudent(student as never));
}

export interface ListAdminStudentsParams {
  page?: number;
  pageSize?: number;
  search?: string;
  hasIntake?: boolean;
  assignmentStatus?: 'All' | 'Pending' | 'Matched';
}

function buildStudentsQuery(params: ListAdminStudentsParams) {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set('page', String(params.page));
  if (params.pageSize) searchParams.set('pageSize', String(params.pageSize));
  if (params.search?.trim()) searchParams.set('search', params.search.trim());
  if (params.hasIntake !== undefined) {
    searchParams.set('hasIntake', String(params.hasIntake));
  }
  if (params.assignmentStatus && params.assignmentStatus !== 'All') {
    searchParams.set('assignmentStatus', params.assignmentStatus.toUpperCase());
  }
  const query = searchParams.toString();
  return query ? `?${query}` : '';
}

export async function listAdminStudentsPage(
  params: ListAdminStudentsParams = {},
) {
  const response = await apiFetch<{
    students: ApiStudent[];
    pagination: {
      page: number;
      pageSize: number;
      total: number;
      totalPages: number;
    };
    summary: {
      total: number;
      pending: number;
      matched: number;
    };
  }>(`/admin/students${buildStudentsQuery(params)}`);

  return {
    students: response.students.map((student) => mapStudent(student as never)),
    pagination: response.pagination,
    summary: response.summary,
  };
}

export async function createAdminStudent(input: {
  parentId: string;
  fullName: string;
  age: number;
  grade: GradeLevel;
  gradeOther?: string;
  school?: string;
  intake?: IntakeForm;
}) {
  const schedule = Object.entries(input.intake?.preferredSchedule ?? {}).map(
    ([day, time]) => ({
      day: dayToApi[day as DayOfWeek],
      time: timeToApi[time],
    }),
  );
  const response = await apiFetch<{ student: ApiStudent }>('/admin/students', {
    method: 'POST',
    body: JSON.stringify({
      parentId: input.parentId,
      fullName: input.fullName,
      age: input.age,
      grade: gradeToApi[input.grade],
      gradeOther: input.grade === 'Other' ? input.gradeOther : undefined,
      school: input.school,
      intake: input.intake
        ? {
            subject: input.intake.subject,
            subjects: input.intake.subjects?.length
              ? input.intake.subjects
              : [input.intake.subject],
            subjectOther: input.intake.subjectOther,
            learningGoal: learningGoalToApi[input.intake.learningGoal],
            currentLevel: currentLevelToApi[input.intake.currentLevel],
            specificTopics: input.intake.specificTopics,
            teacherGenderPref: genderToApi[input.intake.teacherGenderPref],
            specialNotes: input.intake.specialNotes,
            timezone: input.intake.timezone ?? 'UTC',
            sessionsPerWeek: String(input.intake.sessionsPerWeek),
            budget: input.intake.budget,
            schedule,
          }
        : undefined,
    }),
  });
  return mapStudent(response.student as never);
}

export async function assignAdminTeacherToStudent(
  studentId: string,
  teacherId: string,
  subject?: string,
  meetLink?: string,
) {
  const response = await apiFetch<{ student: ApiStudent }>(
    `/admin/students/${studentId}/assign-teacher`,
    {
      method: 'POST',
      body: JSON.stringify({ teacherId, subject, meetLink }),
    },
  );
  return mapStudent(response.student as never);
}

export async function unassignAdminTeacherFromStudent(
  studentId: string,
  subject?: string,
) {
  const response = await apiFetch<{ student: ApiStudent }>(
    `/admin/students/${studentId}/unassign-teacher`,
    {
      method: 'POST',
      body: JSON.stringify({ subject }),
    },
  );
  return mapStudent(response.student as never);
}

export async function listAdminSessions() {
  const response = await apiFetch<{ sessions: ApiSession[] }>(
    '/admin/sessions?page=1&pageSize=100',
  );
  return response.sessions.map((session) => mapSession(session as never));
}

export interface ListAdminSessionsParams {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: 'All' | Session['status'];
}

function sessionStatusToApi(status?: ListAdminSessionsParams['status']) {
  if (!status || status === 'All') return undefined;
  switch (status) {
    case 'Completed':
      return 'COMPLETED';
    case 'Cancelled':
      return 'CANCELLED';
    default:
      return 'UPCOMING';
  }
}

function buildSessionsQuery(params: ListAdminSessionsParams) {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set('page', String(params.page));
  if (params.pageSize) searchParams.set('pageSize', String(params.pageSize));
  if (params.search?.trim()) searchParams.set('search', params.search.trim());
  const status = sessionStatusToApi(params.status);
  if (status) searchParams.set('status', status);
  const query = searchParams.toString();
  return query ? `?${query}` : '';
}

export async function listAdminSessionsPage(
  params: ListAdminSessionsParams = {},
) {
  const response = await apiFetch<{
    sessions: ApiSession[];
    pagination: {
      page: number;
      pageSize: number;
      total: number;
      totalPages: number;
    };
    summary: {
      total: number;
      upcoming: number;
      completed: number;
      cancelled: number;
    };
  }>(`/admin/sessions${buildSessionsQuery(params)}`);

  return {
    sessions: response.sessions.map((session) => mapSession(session as never)),
    pagination: response.pagination,
    summary: response.summary,
  };
}

export interface CreateAdminSessionInput {
  studentId: string;
  subject: string;
  startsAt: string;
  durationMins?: number;
  meetLink?: string;
}

export async function createAdminSession(input: CreateAdminSessionInput) {
  const response = await apiFetch<{ session: ApiSession }>('/admin/sessions', {
    method: 'POST',
    body: JSON.stringify({
      studentId: input.studentId,
      subject: input.subject,
      startsAt: input.startsAt,
      durationMins: input.durationMins ?? 60,
      meetLink: input.meetLink || undefined,
    }),
  });
  return mapSession(response.session as never);
}

function mapBookingRequest(request: ApiBookingRequest): SessionBookingRequest {
  const matchedAssignment = request.student?.subjectAssignments?.find(
    (assignment) => assignment.subject.toLowerCase() === request.subject.toLowerCase(),
  );

  return {
    id: request.id,
    childId: request.studentId,
    childName: request.student?.fullName,
    teacherId: matchedAssignment?.teacher?.id ?? undefined,
    teacherName: matchedAssignment?.teacher?.user?.name ?? undefined,
    studentTimezone:
      request.timezone ?? request.student?.intake?.timezone ?? undefined,
    teacherTimezone:
      request.teacherTimezone ?? matchedAssignment?.teacher?.timezone ?? undefined,
    subject: request.subject,
    day: dayFromApi[request.day] ?? 'Mon',
    timeBlock: timeFromApi[request.timeBlock] ?? 'Evening',
    startTime: request.startTime,
    startDate: request.startDate,
    sessionsRequested: request.sessionsRequested,
    status:
      request.status === 'SCHEDULED'
        ? 'Scheduled'
        : request.status === 'CANCELLED'
          ? 'Cancelled'
          : 'Pending',
    createdAt: request.createdAt,
  };
}

export async function listAdminBookingRequests() {
  const response = await apiFetch<{ requests: ApiBookingRequest[] }>(
    '/admin/sessions/booking-requests',
  );
  return response.requests.map(mapBookingRequest);
}

export async function scheduleAdminBookingRequest(
  requestId: string,
  input: { meetLink: string; startDate?: string; startTime?: string },
) {
  await apiFetch(`/admin/sessions/booking-requests/${requestId}/schedule`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function declineAdminBookingRequest(requestId: string, reason: string) {
  await apiFetch(`/admin/sessions/booking-requests/${requestId}/decline`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export type TeacherHourSlot = { day: string; time: string };

export async function listAdminTeacherHours() {
  const response = await apiFetch<{ hours: Record<string, TeacherHourSlot[]> }>(
    '/admin/teachers/weekly-hours/all',
  );
  return response.hours;
}

export async function saveAdminTeacherHours(teacherId: string, hours: TeacherHourSlot[]) {
  await apiFetch(`/admin/teachers/${teacherId}/weekly-hours`, {
    method: 'PUT',
    body: JSON.stringify({ hours }),
  });
}

export async function updateAdminSessionMeetingLink(
  sessionId: string,
  meetLink: string,
) {
  const response = await apiFetch<{ session: ApiSession }>(
    `/admin/sessions/${sessionId}/meeting-link`,
    {
      method: 'PATCH',
      body: JSON.stringify({ meetLink }),
    },
  );
  return mapSession(response.session as never);
}

export async function listAdminCancellationRequests() {
  const response = await apiFetch<{ cancellations: ApiCancellation[] }>(
    '/admin/sessions/cancellations',
  );
  return response.cancellations;
}

export async function approveAdminCancellation(requestId: string) {
  await apiFetch(`/admin/sessions/cancellations/${requestId}/approve`, {
    method: 'POST',
  });
}

export async function rejectAdminCancellation(requestId: string) {
  await apiFetch(`/admin/sessions/cancellations/${requestId}/reject`, {
    method: 'POST',
  });
}

/** For a learner who cannot sign in: emails a reset link; `whatsappUrl` opens a ready-written message. */
export function sendResetLink(userId: string) {
  return apiFetch<{ name: string; emailed: boolean; whatsappUrl: string | null }>(
    `/admin/accounts/${encodeURIComponent(userId)}/reset-link`,
    { method: 'POST' },
  );
}
