import endpoints from './endpoints.json';
import { assertBundleIdentity } from './identityGuard';
import type {
  AdminUserItem,
  EvidenceItem,
  MatchesResponse,
  MentorItem,
  OpportunityItem,
  PlacementHubResponse,
  PortfolioResponse,
  ProjectItem,
  SecurityEventItem,
  TaskItem,
  UserBundle,
  UserRole,
  WorkspaceResponse,
} from './types';

export { IdentityMismatchError, assertBundleIdentity } from './identityGuard';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || endpoints.defaults.apiBaseUrl;

// Security: Sessions rely strictly on httpOnly SameSite=Lax cookies managed by the backend.
// Cache is disabled on every request so switching accounts never serves stale profile data.
async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12000);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      cache: 'no-store',
      credentials: 'include',
      signal: controller.signal,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data as T;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Request timed out. Please check that the API server is running.');
    }
    if (err instanceof TypeError) {
      throw new Error(
        `Cannot reach the API server at ${API_BASE}. Start the backend on port ${endpoints.ports.backend}.`
      );
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

async function fetchVerifiedBundle(path: string, options: RequestInit = {}): Promise<UserBundle> {
  const bundle = await apiRequest<UserBundle>(path, options);
  return assertBundleIdentity(bundle);
}

export const authApi = {
  signup(payload: {
    email: string;
    password: string;
    studentCode?: string;
    name?: string;
    dept?: string;
    graduationYear?: number;
  }) {
    return fetchVerifiedBundle(endpoints.routes.auth.signup, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { identifier: string; password: string }) {
    return fetchVerifiedBundle(endpoints.routes.auth.login, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  demoLogin(role: 'general' | 'student' | 'recruiter' | 'reviewer' | 'admin' = 'general') {
    return fetchVerifiedBundle(endpoints.routes.auth.demoLogin, {
      method: 'POST',
      body: JSON.stringify({ role }),
    });
  },

  logout() {
    return apiRequest<{ ok: boolean }>(endpoints.routes.auth.logout, { method: 'POST' });
  },

  me() {
    return fetchVerifiedBundle(endpoints.routes.auth.me);
  },

  requestPasswordReset(email: string) {
    return apiRequest<{ ok: boolean; message: string }>(
      endpoints.routes.auth.requestPasswordReset,
      {
        method: 'POST',
        body: JSON.stringify({ email }),
      }
    );
  },
};

export const profileApi = {
  get() {
    return fetchVerifiedBundle(endpoints.routes.profile.base);
  },

  update(payload: {
    name?: string;
    dept?: string;
    graduationYear?: number;
    roles?: string;
    availability?: string;
    newSkill?: string;
  }) {
    return fetchVerifiedBundle(endpoints.routes.profile.base, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  addSkill(name: string) {
    return fetchVerifiedBundle(endpoints.routes.profile.skills, {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
  },

  removeSkill(skillId: string) {
    return fetchVerifiedBundle(
      `${endpoints.routes.profile.skills}/${encodeURIComponent(skillId)}`,
      {
        method: 'DELETE',
      }
    );
  },

  setConsent(consent: boolean) {
    return fetchVerifiedBundle(endpoints.routes.profile.consent, {
      method: 'PATCH',
      body: JSON.stringify({ consent }),
    });
  },
};

export const projectsApi = {
  list(q = '', category = '') {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (category) params.set('category', category);
    const qs = params.toString();
    return apiRequest<{ projects: ProjectItem[] }>(
      `${endpoints.routes.projects.base}${qs ? `?${qs}` : ''}`
    );
  },

  analyze(description: string) {
    return apiRequest<{
      suggestedTitle: string;
      category: string;
      roles: string[];
      skills: string[];
      size: number;
      duration: string;
      hours: string;
    }>(endpoints.routes.projects.analyze, {
      method: 'POST',
      body: JSON.stringify({ description }),
    });
  },

  create(payload: {
    title: string;
    category: string;
    description: string;
    roles: string[];
    skills: string[];
  }) {
    return apiRequest<{ project: ProjectItem }>(endpoints.routes.projects.base, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  apply(projectId: string) {
    return apiRequest<{ ok: boolean }>(
      `${endpoints.routes.projects.base}/${encodeURIComponent(projectId)}/apply`,
      {
        method: 'POST',
      }
    );
  },
};

export const matchesApi = {
  get() {
    return apiRequest<MatchesResponse>(endpoints.routes.matches.base);
  },

  saveWeights(weights: number[]) {
    return apiRequest<{ ok: boolean; weights: number[] }>(endpoints.routes.matches.weights, {
      method: 'PUT',
      body: JSON.stringify({ weights }),
    });
  },

  toggleTeamMember(profileId: string) {
    return apiRequest<{ inTeam: boolean }>(endpoints.routes.matches.team, {
      method: 'POST',
      body: JSON.stringify({ profileId }),
    });
  },

  sendInvites() {
    return apiRequest<{ ok: boolean; count: number }>(endpoints.routes.matches.invite, {
      method: 'POST',
    });
  },
};

export const workspaceApi = {
  get() {
    return apiRequest<WorkspaceResponse>(endpoints.routes.workspace.base);
  },

  addTask(title: string) {
    return apiRequest<{ task: TaskItem }>(endpoints.routes.workspace.tasks, {
      method: 'POST',
      body: JSON.stringify({ title }),
    });
  },

  moveTask(taskId: string, status: number) {
    return apiRequest<{ task: TaskItem }>(
      `${endpoints.routes.workspace.tasks}/${encodeURIComponent(taskId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }
    );
  },

  deleteTask(taskId: string) {
    return apiRequest<{ ok: boolean }>(
      `${endpoints.routes.workspace.tasks}/${encodeURIComponent(taskId)}`,
      {
        method: 'DELETE',
      }
    );
  },

  acceptInvitation(invitationId: string) {
    return apiRequest<{ ok: boolean }>(
      `${endpoints.routes.workspace.invitations}/${encodeURIComponent(invitationId)}/accept`,
      { method: 'POST' }
    );
  },
};

export const verificationApi = {
  list() {
    return apiRequest<{ stages: string[]; items: EvidenceItem[] }>(
      endpoints.routes.verification.base
    );
  },

  submit(payload: { artifact: string; kind: string; skillName?: string }) {
    return apiRequest<{ item: EvidenceItem }>(endpoints.routes.verification.base, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  advanceReview(evidenceId: string) {
    return apiRequest<{ item: EvidenceItem }>(
      `${endpoints.routes.verification.base}/${encodeURIComponent(evidenceId)}/review`,
      { method: 'POST', body: JSON.stringify({}) }
    );
  },
};

export const placementApi = {
  opportunities() {
    return apiRequest<{ opportunities: OpportunityItem[] }>(endpoints.routes.placement.opportunities);
  },

  hub() {
    return apiRequest<PlacementHubResponse>(endpoints.routes.placement.hub);
  },

  createJob(payload: { title: string; skills: string[]; minCgpa: number }) {
    return apiRequest<{ job: unknown }>(endpoints.routes.placement.jobs, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  toggleShortlist(jobId: string, studentId: string) {
    return apiRequest<{ shortlisted: boolean }>(
      `${endpoints.routes.placement.jobs}/${encodeURIComponent(jobId)}/shortlist`,
      {
        method: 'POST',
        body: JSON.stringify({ studentId }),
      }
    );
  },
};

export const portfolioApi = {
  get() {
    return apiRequest<PortfolioResponse>(endpoints.routes.portfolio.base);
  },

  mentors() {
    return apiRequest<{ mentors: MentorItem[] }>(endpoints.routes.portfolio.mentors);
  },

  requestMentor(mentorId: string) {
    return apiRequest<{ ok: boolean }>(
      `${endpoints.routes.portfolio.mentors}/${encodeURIComponent(mentorId)}/request`,
      {
        method: 'POST',
      }
    );
  },
};

export const adminApi = {
  securityEvents() {
    return apiRequest<{ events: SecurityEventItem[] }>(endpoints.routes.admin.securityEvents);
  },

  users() {
    return apiRequest<{ users: AdminUserItem[] }>(endpoints.routes.admin.users);
  },

  updateRole(userId: string, role: UserRole) {
    return apiRequest<{ user: { id: string; email: string; role: UserRole } }>(
      `${endpoints.routes.admin.users}/${encodeURIComponent(userId)}/role`,
      {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      }
    );
  },
};
