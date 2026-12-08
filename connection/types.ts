export type UserRole = 'student' | 'recruiter' | 'reviewer' | 'admin';

export type NavId =
  | 'home'
  | 'disc'
  | 'mates'
  | 'work'
  | 'verify'
  | 'opps'
  | 'port'
  | 'place'
  | 'ment'
  | 'sec'
  | 'set';

export interface StudentSkill {
  id: string;
  name: string;
  tier: 'self' | 'evidence' | 'verified';
}

export interface StudentProfile {
  id: string;
  userId: string;
  email: string;
  studentCode: string;
  name: string;
  dept: string;
  graduationYear: number;
  cgpa: number;
  roles: string;
  availability: string;
  consent: boolean;
  skills: StudentSkill[];
  completion: number;
}

export interface AuditLogItem {
  id: string;
  message: string;
  createdAt: string;
}

export interface UserSummary {
  appliedProjectsCount: number;
  openTasksCount: number;
  pendingInvitationsCount: number;
  evidenceCount: number;
}

export interface UserBundle {
  token?: string;
  user: {
    id: string;
    email: string;
    role: UserRole;
    emailVerified?: boolean;
  };
  profile: StudentProfile | null;
  summary: UserSummary;
  auditLogs: AuditLogItem[];
}

export interface ProjectItem {
  id: string;
  title: string;
  category: string;
  description: string;
  ownerName: string;
  roles: string[];
  skills: string[];
  applied: boolean;
  createdAt: string;
}

export interface MatchCandidate {
  profileId: string;
  name: string;
  role: string;
  skills: string[];
  factors: number[];
  score: number;
  explanation: string;
  inTeam: boolean;
}

export interface MatchesResponse {
  projectTitle: string;
  factorNames: string[];
  weights: number[];
  candidates: MatchCandidate[];
  coverage: {
    needed: string[];
    covered: string[];
    missing: string[];
  };
}

export interface TaskItem {
  id: string;
  title: string;
  status: number;
}

export interface InvitationItem {
  id: string;
  fromName: string;
  projectName: string;
  done: boolean;
  createdAt: string;
}

export interface WorkspaceResponse {
  tasks: TaskItem[];
  team: string[];
  invitations: InvitationItem[];
}

export interface EvidenceItem {
  id: string;
  skillName: string;
  artifact: string;
  kind: string;
  stage: number;
  stageLabel: string;
  feedback: string;
  reviewerName?: string | null;
  anomalyFlag: boolean;
}

export interface OpportunityItem {
  id: string;
  title: string;
  skills: string[];
  minCgpa: number;
  consent: boolean;
  eligible: boolean;
  cgpaMet: boolean;
  matched: string[];
  missing: string[];
  ruleReason: string;
}

export interface PlacementCandidate {
  studentId: string;
  name: string;
  dept: string;
  cgpa: number;
  skills: string[];
  shortlisted: boolean;
  eligible: boolean;
  cgpaMet: boolean;
  matched: string[];
  missing: string[];
  ruleReason: string;
  fitSuggestion: string;
}

export interface PlacementHubResponse {
  jobs: Array<{
    id: string;
    title: string;
    skills: string[];
    minCgpa: number;
    shortlistCount: number;
  }>;
  activeJob: {
    id: string;
    title: string;
    skills: string[];
    minCgpa: number;
  } | null;
  candidates: PlacementCandidate[];
  hiddenCount: number;
  consentedCount: number;
}

export interface MentorItem {
  id: string;
  name: string;
  expertise: string;
  requested: boolean;
}

export interface SecurityEventItem {
  id: string;
  eventType: string;
  actorId?: string | null;
  actorEmail?: string | null;
  ip: string;
  path: string;
  details: string;
  createdAt: string;
}

export interface AdminUserItem {
  id: string;
  email: string;
  role: UserRole;
  emailVerified: boolean;
  createdAt: string;
  profile?: { name: string; dept: string } | null;
}

export interface PortfolioResponse {
  profile: {
    userId?: string;
    email?: string;
    name: string;
    dept: string;
    graduationYear: number;
    cgpa: number;
    consent: boolean;
    skills: StudentSkill[];
  };
  evidences: Array<{
    id: string;
    artifact: string;
    stage: number;
    stageLabel: string;
  }>;
  completedTasksCount: number;
}
