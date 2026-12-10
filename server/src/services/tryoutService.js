export const DEFAULT_EVALUATION_CRITERIA = [
  'Physical Fitness',
  'Technical Skills',
  'Tactical Awareness',
  'Teamwork',
  'Discipline',
  'Overall Performance',
];

/**
 * Computes average score (0-100) across numeric criteria entries.
 */
export function computeEvaluationTotal(scores) {
  if (!scores || typeof scores !== 'object') return 0;
  const values = Object.values(scores)
    .map((v) => Number(v))
    .filter((v) => Number.isFinite(v) && v >= 0);

  if (values.length === 0) return 0;
  const sum = values.reduce((acc, v) => acc + v, 0);
  return Number((sum / values.length).toFixed(2));
}

/**
 * Validates whether a student is eligible to apply for a tryout event.
 * Returns { eligible: boolean, reason?: string }.
 */
export function validateTryoutEligibility({ student, tryout, activeAssignment, currentApplicationsCount = 0, now = new Date() }) {
  if (!student || student.role !== 'student') {
    return { eligible: false, reason: 'Only student accounts can apply for tryouts.' };
  }
  if (student.status !== 'active') {
    return { eligible: false, reason: 'Your student account must be active to apply.' };
  }
  if (!['published', 'open'].includes(tryout.status)) {
    return { eligible: false, reason: 'This tryout is not currently open for applications.' };
  }
  if (student.college_id !== tryout.college_id) {
    return { eligible: false, reason: 'You may only apply for tryouts organized by your own college.' };
  }
  if (tryout.application_open_at && new Date(tryout.application_open_at) > now) {
    return { eligible: false, reason: 'Applications for this tryout have not opened yet.' };
  }
  if (tryout.application_deadline && new Date(tryout.application_deadline) < now) {
    return { eligible: false, reason: 'The application deadline for this tryout has passed.' };
  }
  if (currentApplicationsCount >= tryout.slots) {
    return { eligible: false, reason: 'This tryout has reached its maximum slot capacity.' };
  }
  if (student.requires_tryout_auth) {
    return {
      eligible: false,
      reason: 'Your previous sport assignment was released. Obtain College Admin authorization before applying for another sport.',
    };
  }
  if (activeAssignment && activeAssignment.sport_id !== tryout.sport_id) {
    return {
      eligible: false,
      reason: `You already have an active official assignment in ${activeAssignment.sport_name}. Ask your College Admin for cross-sport tryout authorization.`,
    };
  }
  if (activeAssignment && activeAssignment.sport_id === tryout.sport_id) {
    return {
      eligible: false,
      reason: `You are already officially assigned to ${activeAssignment.sport_name}.`,
    };
  }

  return { eligible: true };
}

/**
 * Resolves college and status visibility constraints when listing tryout events.
 * Students may only view published/open tryouts organized by their own college.
 */
export function getTryoutVisibilityScope({ role, userCollegeId, requestedCollegeId }) {
  if (role === 'student') {
    if (!userCollegeId) return { empty: true };
    return {
      empty: false,
      allowedStatuses: ['published', 'open'],
      collegeId: Number(userCollegeId),
      ignoreStatusFilter: true,
    };
  }

  if (role === 'college_admin') {
    if (!userCollegeId) return { empty: true };
    return {
      empty: false,
      allowedStatuses: null,
      collegeId: Number(userCollegeId),
      ignoreStatusFilter: false,
    };
  }

  return {
    empty: false,
    allowedStatuses: null,
    collegeId: requestedCollegeId ? Number(requestedCollegeId) : null,
    ignoreStatusFilter: false,
  };
}
