'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  adminApi,
  matchesApi,
  placementApi,
  portfolioApi,
  profileApi,
  projectsApi,
  verificationApi,
  workspaceApi,
} from '@/lib/api';
import type {
  AdminUserItem,
  EvidenceItem,
  MatchesResponse,
  MentorItem,
  NavId,
  OpportunityItem,
  PlacementHubResponse,
  PortfolioResponse,
  ProjectItem,
  SecurityEventItem,
  UserBundle,
  UserRole,
  WorkspaceResponse,
} from '@/types/teammatch';

interface AppShellProps {
  bundle: UserBundle;
  onBundleChange: (next: UserBundle) => void;
  onSignOut: () => void;
  onToast: (msg: string) => void;
}

const NAVS: Array<[NavId, string, string]> = [
  ['home', 'Home', '⌂'],
  ['disc', 'Discover Projects', '◇'],
  ['mates', 'Find Teammates', '✦'],
  ['work', 'My Workspace', '▦'],
  ['verify', 'Skill Verification', '✓'],
  ['opps', 'Opportunities', '↗'],
  ['port', 'Career Portfolio', '❏'],
  ['place', 'Placement Hub', '⚑'],
  ['ment', 'Mentors', '☺'],
  ['sec', 'Security Monitor', '🛡'],
  ['set', 'Settings', '⚙'],
];

const RECRUITER_NAV: NavId[] = ['home', 'place', 'set'];
const REVIEWER_NAV: NavId[] = ['home', 'verify', 'set'];
const ADMIN_NAV: NavId[] = ['home', 'verify', 'place', 'sec', 'set'];
const STUDENT_NAV: NavId[] = ['home', 'disc', 'mates', 'work', 'verify', 'opps', 'port', 'ment', 'set'];

const STAT = [
  'Self-declared',
  'Evidence submitted',
  'Evidence reviewed',
  'Practically assessed',
  'Human confirmed',
];

const FN = [
  'Required skill fit',
  'Project interest',
  'Availability',
  'Commitment',
  'Relevant experience',
  'Learning goals',
];

export default function AppShell({
  bundle,
  onBundleChange,
  onSignOut,
  onToast,
}: AppShellProps) {
  const [view, setView] = useState<NavId>('home');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [lightTheme, setLightTheme] = useState(false);
  const [viewError, setViewError] = useState('');
  const [loadingView, setLoadingView] = useState(false);
  const [busyAction, setBusyAction] = useState(false);

  // Phase 2: Projects
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [catFilter, setCatFilter] = useState('');
  const [newProjOpen, setNewProjOpen] = useState(false);
  const [ideaDesc, setIdeaDesc] = useState('');
  const [projAnalysis, setProjAnalysis] = useState<{
    suggestedTitle: string;
    category: string;
    roles: string;
    skills: string;
    size: number;
    duration: string;
    hours: string;
  } | null>(null);

  // Phase 3: Teammate matching
  const [matchesData, setMatchesData] = useState<MatchesResponse | null>(null);
  const [weights, setWeights] = useState<number[]>([35, 20, 15, 15, 10, 5]);

  // Phase 4: Workspace
  const [workspaceData, setWorkspaceData] = useState<WorkspaceResponse | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState('');

  // Phase 5: Skill verification
  const [evidences, setEvidences] = useState<EvidenceItem[]>([]);
  const [evArtifact, setEvArtifact] = useState('');
  const [evKind, setEvKind] = useState('GitHub repository');
  const [evSkill, setEvSkill] = useState('');

  // Phase 6: Opportunities & Placement hub
  const [opportunities, setOpportunities] = useState<OpportunityItem[]>([]);
  const [placementHub, setPlacementHub] = useState<PlacementHubResponse | null>(null);
  const [jobTitle, setJobTitle] = useState('');
  const [jobSkills, setJobSkills] = useState('');
  const [jobMinCgpa, setJobMinCgpa] = useState('7.0');

  // Phase 7: Portfolio & Mentors
  const [portfolioData, setPortfolioData] = useState<PortfolioResponse | null>(null);
  const [mentors, setMentors] = useState<MentorItem[]>([]);

  // Security Monitor (Admin only)
  const [securityEvents, setSecurityEvents] = useState<SecurityEventItem[]>([]);
  const [adminUsers, setAdminUsers] = useState<AdminUserItem[]>([]);

  // Phase 1: Profile form state
  const p = bundle.profile;
  const [name, setName] = useState(p?.name || '');
  const [dept, setDept] = useState(p?.dept || '');
  const [gradYear, setGradYear] = useState(String(p?.graduationYear || 2027));
  const [roles, setRoles] = useState(p?.roles || '');
  const [availability, setAvailability] = useState(p?.availability || '');
  const [newSkill, setNewSkill] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [togglingConsent, setTogglingConsent] = useState(false);

  useEffect(() => {
    if (!bundle.profile) return;
    setName(bundle.profile.name);
    setDept(bundle.profile.dept);
    setGradYear(String(bundle.profile.graduationYear));
    setRoles(bundle.profile.roles);
    setAvailability(bundle.profile.availability);
  }, [bundle.profile]);

  const refreshBundle = useCallback(async () => {
    try {
      const next = await profileApi.get();
      onBundleChange(next);
    } catch {
      // ignore transient refresh failure
    }
  }, [onBundleChange]);

  const loadViewData = useCallback(
    async (targetView: NavId) => {
      setViewError('');
      setLoadingView(true);
      try {
        if (targetView === 'home') {
          const [ws, ev, mt] = await Promise.all([
            workspaceApi.get(),
            verificationApi.list(),
            matchesApi.get(),
          ]);
          setWorkspaceData(ws);
          setEvidences(ev.items);
          setMatchesData(mt);
          setWeights(mt.weights);
        } else if (targetView === 'disc') {
          const res = await projectsApi.list(searchQuery, catFilter);
          setProjects(res.projects);
        } else if (targetView === 'mates') {
          const mt = await matchesApi.get();
          setMatchesData(mt);
          setWeights(mt.weights);
        } else if (targetView === 'work') {
          const ws = await workspaceApi.get();
          setWorkspaceData(ws);
        } else if (targetView === 'verify') {
          const ev = await verificationApi.list();
          setEvidences(ev.items);
        } else if (targetView === 'opps') {
          const res = await placementApi.opportunities();
          setOpportunities(res.opportunities);
        } else if (targetView === 'place') {
          const hub = await placementApi.hub();
          setPlacementHub(hub);
        } else if (targetView === 'port') {
          const port = await portfolioApi.get();
          setPortfolioData(port);
        } else if (targetView === 'ment') {
          const m = await portfolioApi.mentors();
          setMentors(m.mentors);
        } else if (targetView === 'sec') {
          const [evRes, usrRes] = await Promise.all([adminApi.securityEvents(), adminApi.users()]);
          setSecurityEvents(evRes.events);
          setAdminUsers(usrRes.users);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to load data';
        setViewError(msg);
        onToast(msg);
      } finally {
        setLoadingView(false);
      }
    },
    [catFilter, onToast, searchQuery]
  );

  useEffect(() => {
    loadViewData(view);
  }, [view, loadViewData]);

  useEffect(() => {
    if (!newProjOpen && !notifOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNewProjOpen(false);
        setNotifOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [newProjOpen, notifOpen]);

  const role = bundle.user.role;
  const identityValid =
    Boolean(p) &&
    p!.userId === bundle.user.id &&
    (p!.email || '').trim().toLowerCase() === bundle.user.email.trim().toLowerCase();

  useEffect(() => {
    setView('home');
    setViewError('');
    setProjects([]);
    setMatchesData(null);
    setWorkspaceData(null);
    setEvidences([]);
    setOpportunities([]);
    setPlacementHub(null);
    setPortfolioData(null);
    setMentors([]);
    setSecurityEvents([]);
    setAdminUsers([]);
  }, [bundle.user.id]);

  const isRecruiter = role === 'recruiter';
  const isReviewerOrAdmin = role === 'reviewer' || role === 'admin';
  const allowedNavIds =
    role === 'recruiter'
      ? RECRUITER_NAV
      : role === 'reviewer'
        ? REVIEWER_NAV
        : role === 'admin'
          ? ADMIN_NAV
          : STUDENT_NAV;
  const visibleNavs = NAVS.filter((n) => allowedNavIds.includes(n[0]));

  const navigate = (next: NavId) => {
    if (!allowedNavIds.includes(next)) {
      setView('home');
    } else {
      setView(next);
    }
    setMobileOpen(false);
    window.scrollTo(0, 0);
  };

  const toggleSidebar = () => {
    if (window.innerWidth < 780) {
      setMobileOpen((prev) => !prev);
    } else {
      setSidebarCollapsed((prev) => !prev);
    }
  };

  const toggleTheme = () => {
    const next = document.documentElement.classList.toggle('light');
    setLightTheme(next);
  };

  // Phase 1 handlers
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return onToast('Name is required');
    setSavingProfile(true);
    try {
      const updated = await profileApi.update({
        name: name.trim(),
        dept: dept.trim(),
        graduationYear: Number(gradYear) || 2027,
        roles: roles.trim(),
        availability: availability.trim(),
        newSkill: newSkill.trim() || undefined,
      });
      onBundleChange(updated);
      setNewSkill('');
      onToast('Profile saved');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save profile');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleRemoveSkill = async (skillId: string) => {
    try {
      const updated = await profileApi.removeSkill(skillId);
      onBundleChange(updated);
      onToast('Skill removed');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to remove skill');
    }
  };

  const handleConsentChange = async (checked: boolean) => {
    setTogglingConsent(true);
    try {
      const updated = await profileApi.setConsent(checked);
      onBundleChange(updated);
      if (view === 'port') {
        const port = await portfolioApi.get();
        setPortfolioData(port);
      }
      onToast(checked ? 'Consent granted' : 'Consent revoked');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update consent');
    } finally {
      setTogglingConsent(false);
    }
  };

  // Phase 2 handlers
  const handleAnalyzeIdea = async () => {
    try {
      const res = await projectsApi.analyze(ideaDesc);
      setProjAnalysis({
        suggestedTitle: res.suggestedTitle,
        category: res.category,
        roles: res.roles.join(', '),
        skills: res.skills.join(', '),
        size: res.size,
        duration: res.duration,
        hours: res.hours,
      });
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Analysis failed');
    }
  };

  const runGuarded = async (fn: () => Promise<void>) => {
    if (busyAction) return;
    setBusyAction(true);
    try {
      await fn();
    } finally {
      setBusyAction(false);
    }
  };

  const handleCreateProject = () =>
    runGuarded(async () => {
      if (!projAnalysis || !projAnalysis.suggestedTitle.trim()) {
        onToast('Add a title first');
        return;
      }
      try {
        await projectsApi.create({
          title: projAnalysis.suggestedTitle.trim(),
          category: projAnalysis.category.trim() || 'General',
          description: ideaDesc.trim(),
          roles: projAnalysis.roles
            .split(',')
            .map((x) => x.trim())
            .filter(Boolean),
          skills: projAnalysis.skills
            .split(',')
            .map((x) => x.trim())
            .filter(Boolean),
        });
        setNewProjOpen(false);
        setIdeaDesc('');
        setProjAnalysis(null);
        await loadViewData('disc');
        await refreshBundle();
        onToast('Project created');
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'Failed to create project');
      }
    });

  const handleApplyProject = (projectId: string) =>
    runGuarded(async () => {
      try {
        await projectsApi.apply(projectId);
        await loadViewData('disc');
        await refreshBundle();
        onToast('Application sent');
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'Application failed');
      }
    });

  // Phase 3 handlers (local score recompute + persisted weights)
  const calcLocalScore = (factors: number[], w: number[]) => {
    const sum = w.reduce((a, b) => a + b, 0) || 1;
    return Math.round(factors.reduce((acc, v, i) => acc + v * w[i], 0) / sum);
  };

  const handleWeightChange = async (idx: number, val: number) => {
    const next = [...weights];
    next[idx] = val;
    setWeights(next);
    try {
      await matchesApi.saveWeights(next);
    } catch {
      // silent save retry on next change
    }
  };

  const handleToggleTeam = async (profileId: string) => {
    try {
      await matchesApi.toggleTeamMember(profileId);
      await loadViewData('mates');
      await refreshBundle();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update team');
    }
  };

  const handleSendInvites = async () => {
    try {
      const res = await matchesApi.sendInvites();
      await refreshBundle();
      onToast(`Invitations sent (${res.count})`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Pick at least one teammate first');
    }
  };

  // Phase 4 handlers
  const handleAddTask = () =>
    runGuarded(async () => {
      if (!newTaskTitle.trim()) {
        onToast('Type a task name');
        return;
      }
      try {
        await workspaceApi.addTask(newTaskTitle.trim());
        setNewTaskTitle('');
        await loadViewData('work');
        await refreshBundle();
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'Failed to add task');
      }
    });

  const handleMoveTask = async (taskId: string, nextStatus: number) => {
    try {
      await workspaceApi.moveTask(taskId, nextStatus);
      await loadViewData('work');
      await refreshBundle();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to move task');
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    try {
      await workspaceApi.deleteTask(taskId);
      await loadViewData('work');
      await refreshBundle();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to delete task');
    }
  };

  const handleAcceptInvitation = async (invId: string) => {
    try {
      await workspaceApi.acceptInvitation(invId);
      await loadViewData('home');
      await refreshBundle();
      onToast('Invitation accepted');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to accept invitation');
    }
  };

  // Phase 5 handlers
  const handleSubmitEvidence = () =>
    runGuarded(async () => {
      const trimmed = evArtifact.trim();
      if (!trimmed) {
        onToast('Add a link or description');
        return;
      }
      if (/^\s*(javascript|data|vbscript|file):/i.test(trimmed)) {
        onToast('Unsafe URL scheme rejected');
        return;
      }
      try {
        await verificationApi.submit({
          artifact: trimmed,
          kind: evKind,
          skillName: evSkill.trim() || undefined,
        });
        setEvArtifact('');
        setEvSkill('');
        await loadViewData('verify');
        await refreshBundle();
        onToast('Evidence submitted');
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'Failed to submit evidence');
      }
    });

  const handleAdvanceReview = async (id: string) => {
    try {
      const res = await verificationApi.advanceReview(id);
      await loadViewData('verify');
      await refreshBundle();
      onToast(`Status: ${res.item.stageLabel}`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Review update failed');
    }
  };

  // Phase 6 handlers
  const handleCreateJob = async () => {
    if (!jobTitle.trim()) return onToast('Add a job title');
    try {
      await placementApi.createJob({
        title: jobTitle.trim(),
        skills: jobSkills
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean),
        minCgpa: Number(jobMinCgpa) || 7.0,
      });
      setJobTitle('');
      setJobSkills('');
      await loadViewData('place');
      await refreshBundle();
      onToast('Job created');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to create job');
    }
  };

  const handleToggleShortlist = async (jobId: string, studentId: string) => {
    try {
      const res = await placementApi.toggleShortlist(jobId, studentId);
      await loadViewData('place');
      await refreshBundle();
      onToast(res.shortlisted ? 'Shortlisted' : 'Removed from shortlist');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update shortlist');
    }
  };

  // Phase 7 handlers
  const handleRequestMentor = async (mentorId: string) => {
    try {
      await portfolioApi.requestMentor(mentorId);
      await loadViewData('ment');
      await refreshBundle();
      onToast('Request sent');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to send request');
    }
  };

  const navLabel = NAVS.find((n) => n[0] === view)?.[1] || 'Home';
  const crumbs = (
    <div className="mu" style={{ fontSize: 13 }}>
      TeamMatch / {navLabel}
    </div>
  );

  const skillTierLabel = (tier: string) => {
    if (tier === 'verified') return 'Human confirmed';
    if (tier === 'evidence') return 'Evidence submitted';
    return 'Self-declared';
  };

  const displayName = p?.name?.trim() || bundle.user.email;
  const completion = p?.completion ?? 40;
  const pendingInvs = (workspaceData?.invitations || []).filter((i) => !i.done);

  const categories = [...new Set(projects.map((pr) => pr.category))];
  const sortedCandidates = [...(matchesData?.candidates || [])].sort(
    (a, b) => calcLocalScore(b.factors, weights) - calcLocalScore(a.factors, weights)
  );

  const taskCols = ['To do', 'In progress', 'Done'];
  const allTasks = workspaceData?.tasks || [];
  const doneTasksCount = allTasks.filter((t) => t.status === 2).length;

  return (
    <div
      id="app"
      className={`on${sidebarCollapsed ? ' col' : ''}${mobileOpen ? ' open' : ''}`}
    >
      <a className="skip-link" href="#pg">
        Skip to workspace content
      </a>
      <aside id="side" aria-label="Workspace navigation">
        <a
          className="logo"
          href="#home"
          style={{ margin: '4px 8px 18px' }}
          onClick={(e) => {
            e.preventDefault();
            navigate('home');
          }}
        >
          <i />
          <span>TeamMatch</span>
        </a>
        <nav id="nav" aria-label="Main">
          {visibleNavs.map(([id, label, icon]) => (
            <button
              key={id}
              type="button"
              className="nv"
              aria-current={view === id ? 'page' : undefined}
              onClick={() => navigate(id)}
            >
              <span aria-hidden="true">{icon}</span>
              <span className="t">{label}</span>
            </button>
          ))}
        </nav>
        <div
          style={{
            marginTop: 'auto',
            padding: '14px 10px 4px',
            borderTop: '1px solid var(--bd)',
            fontSize: 12,
          }}
        >
          <div className="mu">Signed in as</div>
          <div style={{ fontWeight: 600, color: 'var(--tx)', marginTop: 2 }}>{displayName}</div>
          <div className="mu" style={{ fontSize: 11, wordBreak: 'break-all' }}>
            {bundle.user.email}
          </div>
        </div>
      </aside>

      <div className="main">
        <header className="bar">
          <button
            type="button"
            className="btn sm"
            id="tg"
            aria-label="Toggle sidebar"
            aria-expanded={!sidebarCollapsed}
            onClick={toggleSidebar}
          >
            ☰
          </button>
          <input
            id="q"
            type="search"
            placeholder="Search projects, people, skills"
            aria-label="Search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              if (!isRecruiter && view !== 'disc') setView('disc');
            }}
          />
          <div className="sp" />
          <span className="tag" style={{ borderColor: 'var(--brass)', color: 'var(--tx)' }}>
            {bundle.user.role === 'recruiter' ? 'Recruiter' : 'Student'} · {bundle.user.email}
          </span>
          <button
            type="button"
            className="btn sm"
            id="notif"
            aria-label="Notifications"
            onClick={() => setNotifOpen(true)}
          >
            🔔 <span id="nc">{bundle.summary.pendingInvitationsCount}</span>
          </button>
          <button
            type="button"
            className="btn sm"
            id="theme"
            aria-pressed={lightTheme}
            onClick={toggleTheme}
          >
            Theme
          </button>
          <button type="button" className="btn sm" id="out" onClick={onSignOut}>
            Sign out
          </button>
        </header>

        <main className="pg" id="pg" tabIndex={-1}>
          {!identityValid ? (
            <div className="pn" role="alert" style={{ borderColor: 'var(--warn)' }}>
              <h3>Account identity verification error</h3>
              <p className="mu" style={{ marginTop: 8 }}>
                The authenticated email ({bundle.user.email}) does not match the linked profile
                record. Refusing to display another user&apos;s profile.
              </p>
              <button type="button" className="btn pri sm" style={{ marginTop: 14 }} onClick={onSignOut}>
                Sign out
              </button>
            </div>
          ) : (
            <>
              {viewError && (
            <div
              className="pn"
              role="alert"
              style={{
                marginBottom: 18,
                borderColor: 'var(--warn)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <span>{viewError}</span>
              <button
                type="button"
                className="btn sm"
                disabled={loadingView}
                onClick={() => loadViewData(view)}
              >
                Retry
              </button>
            </div>
          )}
          {view === 'home' && (
            <>
              {crumbs}
              <h2>Welcome back, {displayName}.</h2>
              <p className="mu">
                {p?.studentCode ? (
                  <>
                    ID: <b>{p.studentCode}</b> &middot;{' '}
                  </>
                ) : null}
                Here is where your journey stands. Backed by live SQL database APIs.
              </p>
              <div className="row">
                <div className="pn">
                  <h3>Profile completion</h3>
                  <div className="bar2">
                    <i style={{ width: `${completion}%` }} />
                  </div>
                  <p className="mu" style={{ marginTop: 8 }}>
                    {completion}% complete.{' '}
                    {p?.consent ? '' : 'Grant recruiter consent in Settings to reach 100%.'}
                  </p>
                </div>

                <div className="pn">
                  <h3>Active projects</h3>
                  <p>
                    {bundle.summary.appliedProjectsCount} applied,{' '}
                    {bundle.summary.openTasksCount} open tasks
                  </p>
                  <button
                    type="button"
                    className="btn sm"
                    style={{ marginTop: 10 }}
                    onClick={() => navigate('work')}
                  >
                    Open workspace
                  </button>
                </div>

                <div className="pn">
                  <h3>Team invitations</h3>
                  {pendingInvs.length > 0 ? (
                    pendingInvs.map((inv) => (
                      <div key={inv.id} style={{ marginBottom: 8 }}>
                        <p>
                          {inv.fromName} invited you to <b>{inv.projectName}</b>
                        </p>
                        <button
                          type="button"
                          className="btn sm pri"
                          style={{ marginTop: 8 }}
                          onClick={() => handleAcceptInvitation(inv.id)}
                        >
                          Accept invitation
                        </button>
                      </div>
                    ))
                  ) : (
                    <p className="mu">No pending invitations. Browse projects to find one.</p>
                  )}
                </div>

                <div className="pn">
                  <h3>Skill verification</h3>
                  {evidences.length > 0 ? (
                    evidences.map((e) => (
                      <p key={e.id} style={{ fontSize: 14, marginBottom: 8 }}>
                        {e.artifact}
                        <br />
                        <span className="st">{STAT[e.stage]}</span>
                      </p>
                    ))
                  ) : (
                    <p className="mu">No skill evidence submitted yet.</p>
                  )}
                </div>

                <div className="pn">
                  <h3>Recommended teammates</h3>
                  {sortedCandidates.slice(0, 2).map((cand) => (
                    <p key={cand.profileId} style={{ marginBottom: 6 }}>
                      <b>{cand.name}</b> <span className="mu">{cand.role}</span>
                    </p>
                  ))}
                  <button
                    type="button"
                    className="btn sm"
                    style={{ marginTop: 8 }}
                    onClick={() => navigate('mates')}
                  >
                    See why
                  </button>
                </div>

                <div className="pn">
                  <h3>Recent activity</h3>
                  {bundle.auditLogs.slice(0, 4).map((l) => (
                    <p key={l.id} className="mu" style={{ fontSize: 14 }}>
                      &bull; {l.message}
                    </p>
                  ))}
                </div>
              </div>
            </>
          )}

          {view === 'disc' && (
            <>
              {crumbs}
              <h2>Discover projects</h2>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', margin: '14px 0' }}>
                <select
                  id="fc"
                  aria-label="Category"
                  style={{ width: 'auto' }}
                  value={catFilter}
                  onChange={(e) => setCatFilter(e.target.value)}
                >
                  <option value="">All categories</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn sm pri"
                  id="np"
                  onClick={() => {
                    setProjAnalysis(null);
                    setNewProjOpen(true);
                  }}
                >
                  New project
                </button>
              </div>
              <div className="row" id="pl">
                {projects.length > 0 ? (
                  projects.map((proj) => (
                    <div key={proj.id} className="pn">
                      <h3>{proj.title}</h3>
                      <p className="mu" style={{ fontSize: 14 }}>
                        {proj.category} &middot; by {proj.ownerName}
                      </p>
                      <p style={{ margin: '8px 0' }}>
                        {proj.roles.map((r) => (
                          <span key={r} className="tag">
                            {r}
                          </span>
                        ))}
                        {proj.skills.map((s) => (
                          <span key={s} className="tag">
                            {s}
                          </span>
                        ))}
                      </p>
                      <button
                        type="button"
                        className={`btn sm ${proj.applied ? '' : 'pri'}`}
                        disabled={proj.applied}
                        onClick={() => handleApplyProject(proj.id)}
                      >
                        {proj.applied ? 'Applied' : 'Apply to join'}
                      </button>
                    </div>
                  ))
                ) : (
                  <div className="pn">
                    <p>No projects match. Clear the filter or create the project yourself.</p>
                  </div>
                )}
              </div>
            </>
          )}

          {view === 'mates' && (
            <>
              {crumbs}
              <h2>Find teammates</h2>
              <p className="mu">
                Matching for: <b>{matchesData?.projectTitle || 'Team Project'}</b>. Weights are
                configurable and persisted per user.
              </p>
              <div className="row">
                <div className="pn">
                  <h3>Weights (total {weights.reduce((a, b) => a + b, 0)}%)</h3>
                  {FN.map((label, i) => (
                    <label key={label} className="sw">
                      <span>{label}</span>
                      <input
                        type="range"
                        min={0}
                        max={60}
                        value={weights[i]}
                        aria-label={`${label} weight`}
                        onChange={(e) => handleWeightChange(i, Number(e.target.value))}
                      />
                      <span>{weights[i]}%</span>
                    </label>
                  ))}
                </div>
                <div className="pn" id="cov">
                  <h3>Team skill coverage</h3>
                  {(matchesData?.coverage.needed || []).map((skill) => {
                    const has = matchesData?.coverage.covered.includes(skill);
                    return (
                      <span
                        key={skill}
                        className="tag"
                        style={
                          has ? { borderColor: 'var(--brass)', color: 'var(--tx)' } : undefined
                        }
                      >
                        {has ? '✓ ' : '✗ '}
                        {skill}
                      </span>
                    );
                  })}
                  <p className="mu" style={{ marginTop: 12, fontSize: 14 }}>
                    Missing: {matchesData?.coverage.missing.join(', ') || 'nothing'}. Compare
                    combinations by toggling people; you make the final call.
                  </p>
                  <button
                    type="button"
                    className="btn sm pri"
                    id="inv"
                    style={{ marginTop: 10 }}
                    onClick={handleSendInvites}
                  >
                    Send invitations
                  </button>
                </div>
              </div>
              <div className="row" id="ml">
                {sortedCandidates.map((cand) => (
                  <div key={cand.profileId} className="pn">
                    <h3>
                      {cand.name}{' '}
                      <span className="mu" style={{ fontWeight: 400, fontSize: 14 }}>
                        {cand.role}
                      </span>
                    </h3>
                    <p style={{ fontSize: 28, fontFamily: 'Manrope, Inter, sans-serif', fontWeight: 800 }}>
                      {calcLocalScore(cand.factors, weights)}
                      <span className="mu" style={{ fontSize: 14 }}>
                        {' '}
                        weighted fit
                      </span>
                    </p>
                    {cand.factors.map((val, idx) => (
                      <div key={FN[idx]}>
                        <div style={{ fontSize: 12 }} className="mu">
                          {FN[idx]} {val}
                        </div>
                        <div className="bar2" style={{ marginBottom: 6 }}>
                          <i style={{ width: `${val}%` }} />
                        </div>
                      </div>
                    ))}
                    <p style={{ fontSize: 14, margin: '10px 0' }}>{cand.explanation}</p>
                    <button
                      type="button"
                      className={`btn sm ${cand.inTeam ? '' : 'pri'}`}
                      onClick={() => handleToggleTeam(cand.profileId)}
                    >
                      {cand.inTeam ? 'Remove from team' : 'Add to team'}
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          {view === 'work' && (
            <>
              {crumbs}
              <h2>My workspace</h2>
              <p className="mu">
                Team: you
                {workspaceData?.team.length ? `, ${workspaceData.team.join(', ')}` : ''}.
                Milestone: MVP demo.
              </p>
              <div className="bar2" style={{ margin: '12px 0 22px' }}>
                <i
                  style={{
                    width: `${allTasks.length ? (doneTasksCount / allTasks.length) * 100 : 0}%`,
                  }}
                />
              </div>
              <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
                <input
                  id="nt"
                  placeholder="New task"
                  aria-label="New task"
                  style={{ maxWidth: 320 }}
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAddTask();
                  }}
                />
                <button type="button" className="btn sm pri" id="at" onClick={handleAddTask}>
                  Add task
                </button>
              </div>
              <div className="kan">
                {taskCols.map((colName, colIdx) => {
                  const items = allTasks.filter((t) => t.status === colIdx);
                  return (
                    <div key={colName} className="col pn">
                      <h4>
                        {colName} ({items.length})
                      </h4>
                      {items.length > 0 ? (
                        items.map((t) => (
                          <div key={t.id} className="tk">
                            <div>{t.title}</div>
                            <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                              {colIdx < 2 ? (
                                <button
                                  type="button"
                                  className="btn sm"
                                  onClick={() => handleMoveTask(t.id, colIdx + 1)}
                                >
                                  Move to {taskCols[colIdx + 1]}
                                </button>
                              ) : (
                                <span className="st" style={{ display: 'inline-block' }}>
                                  Complete
                                </span>
                              )}
                              <button
                                type="button"
                                className="btn sm"
                                aria-label="Delete task"
                                onClick={() => handleDeleteTask(t.id)}
                                style={{ borderColor: 'var(--bd)' }}
                              >
                                &times;
                              </button>
                            </div>
                          </div>
                        ))
                      ) : (
                        <p className="mu" style={{ fontSize: 13 }}>
                          Nothing here yet.
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {view === 'verify' && (
            <>
              {crumbs}
              <h2>Skill verification</h2>
              <p className="mu">
                Anomaly flags are review signals for a human reviewer, never proof of misconduct.
              </p>
              <div className="row">
                <div className="pn">
                  <h3>Submit evidence</h3>
                  <label htmlFor="et">Link or description</label>
                  <input
                    id="et"
                    placeholder="github.com/you/repo"
                    value={evArtifact}
                    onChange={(e) => setEvArtifact(e.target.value)}
                  />
                  <label htmlFor="ek">Type</label>
                  <select id="ek" value={evKind} onChange={(e) => setEvKind(e.target.value)}>
                    <option>GitHub repository</option>
                    <option>Project evidence</option>
                    <option>Practical assessment</option>
                  </select>
                  <label htmlFor="esk">Skill (optional)</label>
                  <input
                    id="esk"
                    placeholder="e.g. Python, React"
                    value={evSkill}
                    onChange={(e) => setEvSkill(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn pri sm"
                    id="se"
                    style={{ marginTop: 16 }}
                    onClick={handleSubmitEvidence}
                  >
                    Submit evidence
                  </button>
                </div>

                <div className="pn">
                  <h3>Verification history</h3>
                  <table className="tb">
                    <thead>
                      <tr>
                        <th>Item</th>
                        <th>Status</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {evidences.map((e) => (
                        <tr key={e.id}>
                          <td>
                            {e.artifact}
                            <br />
                            <span className="mu">{e.feedback}</span>
                          </td>
                          <td>
                            <span className="st">{STAT[e.stage]}</span>
                          </td>
                          <td>
                            {e.stage < 4 && isReviewerOrAdmin ? (
                              <button
                                type="button"
                                className="btn sm"
                                onClick={() => handleAdvanceReview(e.id)}
                              >
                                Advance review
                              </button>
                            ) : e.stage < 4 ? (
                              <span className="mu" style={{ fontSize: 12 }}>
                                Pending reviewer
                              </span>
                            ) : null}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {view === 'opps' && (
            <>
              {crumbs}
              <h2>Opportunities</h2>
              <div className="row">
                {opportunities.map((j) => (
                  <div key={j.id} className="pn">
                    <h3>{j.title}</h3>
                    {j.skills.map((s) => (
                      <span key={s} className="tag">
                        {s}
                      </span>
                    ))}
                    <p className="mu" style={{ margin: '10px 0' }}>
                      Minimum CGPA {j.minCgpa}. <b>{j.ruleReason}.</b>{' '}
                      {j.consent
                        ? 'Your profile is visible to recruiters.'
                        : 'Your profile is hidden until you consent.'}
                    </p>
                    <button type="button" className="btn sm" onClick={() => navigate('set')}>
                      Manage consent
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          {view === 'port' && portfolioData && (
            <>
              {crumbs}
              <h2>{portfolioData.profile.name}</h2>
              <p className="mu">
                {portfolioData.profile.dept}, class of {portfolioData.profile.graduationYear}.
                Visibility:{' '}
                <b>
                  {portfolioData.profile.consent ? 'Shared with consenting recruiters' : 'Private'}
                </b>
              </p>
              <div className="row">
                <div className="pn">
                  <h3>Skills</h3>
                  {portfolioData.profile.skills.map((s) => (
                    <p key={s.id} style={{ marginBottom: 6 }}>
                      {s.name} <span className="st">{skillTierLabel(s.tier)}</span>
                    </p>
                  ))}
                </div>
                <div className="pn">
                  <h3>Evidence</h3>
                  {portfolioData.evidences.map((e) => (
                    <p key={e.id} style={{ fontSize: 14, marginBottom: 6 }}>
                      {e.artifact} <span className="st">{e.stageLabel}</span>
                    </p>
                  ))}
                </div>
                <div className="pn">
                  <h3>Contributions</h3>
                  <p>{portfolioData.completedTasksCount} tasks completed</p>
                  <p style={{ marginTop: 6 }}>
                    Institution CGPA: <b>{portfolioData.profile.cgpa}</b>
                  </p>
                  <p className="mu" style={{ fontSize: 13, marginTop: 6 }}>
                    College-sourced records (grades) are shown separately and never editable here.
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="btn pri"
                id="sh"
                style={{ marginTop: 20 }}
                onClick={() => handleConsentChange(!portfolioData.profile.consent)}
              >
                {portfolioData.profile.consent
                  ? 'Make portfolio private'
                  : 'Share with recruiters'}
              </button>
            </>
          )}

          {view === 'place' && placementHub && (
            <>
              {crumbs}
              <h2>Placement hub</h2>
              <p className="mu">
                Eligibility is rule-based first. Match notes are suggestions; people make hiring
                decisions. Candidates without consent are not shown.
              </p>
              <div className="row">
                <div className="pn">
                  <h3>Create job</h3>
                  <label htmlFor="jt">Title</label>
                  <input
                    id="jt"
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                  />
                  <label htmlFor="js">Skills (comma separated)</label>
                  <input
                    id="js"
                    value={jobSkills}
                    onChange={(e) => setJobSkills(e.target.value)}
                  />
                  <label htmlFor="jc">Minimum CGPA</label>
                  <input
                    id="jc"
                    type="number"
                    step="0.1"
                    value={jobMinCgpa}
                    onChange={(e) => setJobMinCgpa(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn pri sm"
                    id="cj"
                    style={{ marginTop: 16 }}
                    onClick={handleCreateJob}
                  >
                    Create job
                  </button>
                </div>

                <div className="pn">
                  <h3>Candidates for {placementHub.activeJob?.title || 'Role'}</h3>
                  <table className="tb">
                    <tbody>
                      {placementHub.candidates.map((c) => (
                        <tr key={c.studentId}>
                          <td>
                            <b>{c.name}</b> <span className="mu">({c.cgpa})</span>
                            <br />
                            <span className="mu">
                              {c.ruleReason}. {c.fitSuggestion}
                            </span>
                          </td>
                          <td>
                            {c.cgpaMet && placementHub.activeJob ? (
                              <button
                                type="button"
                                className="btn sm"
                                onClick={() =>
                                  handleToggleShortlist(placementHub.activeJob!.id, c.studentId)
                                }
                              >
                                {c.shortlisted ? 'Shortlisted' : 'Shortlist'}
                              </button>
                            ) : null}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="mu" style={{ fontSize: 13, marginTop: 8 }}>
                    {placementHub.hiddenCount} candidate(s) hidden: consent not given.
                  </p>
                </div>
              </div>
            </>
          )}

          {view === 'ment' && (
            <>
              {crumbs}
              <h2>Mentors</h2>
              <div className="row">
                {mentors.map((m) => (
                  <div key={m.id} className="pn">
                    <h3>{m.name}</h3>
                    <p className="mu">{m.expertise}</p>
                    <button
                      type="button"
                      className={`btn sm ${m.requested ? '' : 'pri'}`}
                      style={{ marginTop: 12 }}
                      disabled={m.requested}
                      onClick={() => handleRequestMentor(m.id)}
                    >
                      {m.requested ? 'Request sent' : 'Request mentorship'}
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          {view === 'sec' && role === 'admin' && (
            <>
              {crumbs}
              <h2>Security monitor &amp; RBAC</h2>
              <p className="mu">
                Server-recorded security events (failed logins, forbidden role attempts, rate limits,
                and admin role changes). Passwords and tokens are never logged.
              </p>
              <div className="row">
                <div className="pn">
                  <h3>User roles (server-enforced)</h3>
                  <table className="tb">
                    <thead>
                      <tr>
                        <th>User</th>
                        <th>Role</th>
                      </tr>
                    </thead>
                    <tbody>
                      {adminUsers.map((u) => (
                        <tr key={u.id}>
                          <td>
                            <b>{u.profile?.name || u.email}</b>
                            <br />
                            <span className="mu" style={{ fontSize: 12 }}>
                              {u.email}
                            </span>
                          </td>
                          <td>
                            <select
                              aria-label={`Role for ${u.email}`}
                              value={u.role}
                              onChange={async (e) => {
                                try {
                                  await adminApi.updateRole(u.id, e.target.value as UserRole);
                                  await loadViewData('sec');
                                  onToast('Role updated');
                                } catch (err) {
                                  onToast(
                                    err instanceof Error ? err.message : 'Role update failed'
                                  );
                                }
                              }}
                            >
                              <option value="student">student</option>
                              <option value="recruiter">recruiter</option>
                              <option value="reviewer">reviewer</option>
                              <option value="admin">admin</option>
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="pn">
                  <h3>Recent security events</h3>
                  <table className="tb">
                    <thead>
                      <tr>
                        <th>Event</th>
                        <th>Actor / Path</th>
                      </tr>
                    </thead>
                    <tbody>
                      {securityEvents.map((ev) => (
                        <tr key={ev.id}>
                          <td>
                            <span className="st">{ev.eventType}</span>
                            <br />
                            <span className="mu" style={{ fontSize: 12 }}>
                              {ev.details}
                            </span>
                          </td>
                          <td className="mu" style={{ fontSize: 12 }}>
                            {ev.actorEmail || ev.ip}
                            <br />
                            {ev.path}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {view === 'set' && (
            <>
              {crumbs}
              <h2>Settings and profile</h2>
              <div className="row">
                <div className="pn">
                  <h3>Profile</h3>
                  <form onSubmit={handleSaveProfile}>
                    <label htmlFor="pcode">Student / College ID (read-only)</label>
                    <input id="pcode" value={p?.studentCode || ''} disabled />
                    <label htmlFor="pn">Name</label>
                    <input
                      id="pn"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                    <label htmlFor="pd">Department</label>
                    <input
                      id="pd"
                      value={dept}
                      onChange={(e) => setDept(e.target.value)}
                      required
                    />
                    <label htmlFor="py">Graduation year</label>
                    <input
                      id="py"
                      type="number"
                      min={2020}
                      max={2035}
                      value={gradYear}
                      onChange={(e) => setGradYear(e.target.value)}
                    />
                    <label htmlFor="pr">Preferred roles</label>
                    <input
                      id="pr"
                      value={roles}
                      onChange={(e) => setRoles(e.target.value)}
                    />
                    <label htmlFor="pa">Availability</label>
                    <input
                      id="pa"
                      value={availability}
                      onChange={(e) => setAvailability(e.target.value)}
                    />
                    <label htmlFor="pcgpa">CGPA (institution-sourced, read-only)</label>
                    <input id="pcgpa" value={p?.cgpa ?? ''} disabled />
                    <label htmlFor="ps">Add skill (self-declared)</label>
                    <input
                      id="ps"
                      placeholder="e.g. Docker"
                      value={newSkill}
                      onChange={(e) => setNewSkill(e.target.value)}
                    />

                    {p && p.skills.length > 0 && (
                      <div style={{ marginTop: 12 }} className="cmp">
                        {p.skills.map((sk) => (
                          <span key={sk.id} className="tag" style={{ color: 'var(--tx)' }}>
                            {sk.name} ({skillTierLabel(sk.tier)})
                            {sk.tier === 'self' && (
                              <button
                                type="button"
                                aria-label={`Remove ${sk.name}`}
                                onClick={() => handleRemoveSkill(sk.id)}
                                style={{
                                  background: 'none',
                                  border: 0,
                                  marginLeft: 6,
                                  cursor: 'pointer',
                                  color: 'var(--mu)',
                                }}
                              >
                                &times;
                              </button>
                            )}
                          </span>
                        ))}
                      </div>
                    )}

                    <button
                      type="submit"
                      className="btn pri sm"
                      id="sp"
                      disabled={savingProfile}
                      style={{ marginTop: 16 }}
                    >
                      {savingProfile ? 'Saving...' : 'Save profile'}
                    </button>
                  </form>
                </div>

                <div className="pn">
                  <h3>Privacy</h3>
                  <p className="mu">
                    Recruiters can see your portfolio only with your consent. You can revoke at any
                    time.
                  </p>
                  <label className="sw">
                    <input
                      type="checkbox"
                      id="cs"
                      checked={Boolean(p?.consent)}
                      disabled={togglingConsent}
                      onChange={(e) => handleConsentChange(e.target.checked)}
                    />
                    <span style={{ width: 'auto' }}>
                      Allow consenting recruiters to view my portfolio
                    </span>
                  </label>
                  <h3 style={{ marginTop: 20 }}>Audit log</h3>
                  {bundle.auditLogs.slice(0, 6).map((l) => (
                    <p key={l.id} className="mu" style={{ fontSize: 13 }}>
                      &bull; {l.message}
                    </p>
                  ))}
                </div>
              </div>
            </>
          )}
            </>
          )}
        </main>
      </div>

      {newProjOpen && (
        <div
          className="mod on"
          role="dialog"
          aria-modal="true"
          aria-labelledby="newProjTitle"
          onClick={(e) => {
            if (e.target === e.currentTarget) setNewProjOpen(false);
          }}
        >
          <div className="card">
            <h3 id="newProjTitle">New project</h3>
            <label htmlFor="d">Describe your idea</label>
            <textarea
              id="d"
              placeholder="A web app that summarises lecture notes..."
              value={ideaDesc}
              onChange={(e) => setIdeaDesc(e.target.value)}
            />
            <button
              type="button"
              className="btn sm"
              style={{ marginTop: 12 }}
              onClick={handleAnalyzeIdea}
            >
              Analyse description
            </button>
            {projAnalysis && (
              <div>
                <p className="mu" style={{ fontSize: 13, margin: '12px 0' }}>
                  Keyword analyser. Edit anything before saving.
                </p>
                <label htmlFor="pt">Title</label>
                <input
                  id="pt"
                  value={projAnalysis.suggestedTitle}
                  onChange={(e) =>
                    setProjAnalysis({ ...projAnalysis, suggestedTitle: e.target.value })
                  }
                />
                <label htmlFor="pc">Category</label>
                <input
                  id="pc"
                  value={projAnalysis.category}
                  onChange={(e) => setProjAnalysis({ ...projAnalysis, category: e.target.value })}
                />
                <label htmlFor="pr2">Roles</label>
                <input
                  id="pr2"
                  value={projAnalysis.roles}
                  onChange={(e) => setProjAnalysis({ ...projAnalysis, roles: e.target.value })}
                />
                <label htmlFor="ps2">Skills</label>
                <input
                  id="ps2"
                  value={projAnalysis.skills}
                  onChange={(e) => setProjAnalysis({ ...projAnalysis, skills: e.target.value })}
                />
                <p className="mu" style={{ margin: '10px 0' }}>
                  Suggested: team of {projAnalysis.size}, about {projAnalysis.duration},{' '}
                  {projAnalysis.hours}
                </p>
                <button type="button" className="btn pri sm" onClick={handleCreateProject}>
                  Create project
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {notifOpen && (
        <div
          className="mod on"
          role="dialog"
          aria-modal="true"
          aria-labelledby="notifModalTitle"
          onClick={(e) => {
            if (e.target === e.currentTarget) setNotifOpen(false);
          }}
        >
          <div className="card">
            <h3 id="notifModalTitle">Notifications</h3>
            {pendingInvs.length > 0 ? (
              pendingInvs.map((inv) => (
                <p key={inv.id} style={{ marginTop: 10 }}>
                  {inv.fromName} invited you to {inv.projectName}
                </p>
              ))
            ) : (
              <p className="mu" style={{ marginTop: 10 }}>
                You are all caught up.
              </p>
            )}
            <button
              type="button"
              className="btn sm"
              style={{ marginTop: 14 }}
              onClick={() => setNotifOpen(false)}
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
