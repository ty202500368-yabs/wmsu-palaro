import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeEvaluationTotal,
  getTryoutVisibilityScope,
  validateTryoutEligibility,
} from '../src/services/tryoutService.js';

describe('tryoutService', () => {
  it('computes average evaluation score across criteria', () => {
    const total = computeEvaluationTotal({
      'Physical Fitness': 90,
      'Technical Skills': 85,
      'Tactical Awareness': 80,
      Teamwork: 95,
      Discipline: 90,
      'Overall Performance': 88,
    });
    assert.equal(total, 88);
  });

  it('allows eligible active student from matching college to apply', () => {
    const res = validateTryoutEligibility({
      student: { role: 'student', status: 'active', college_id: 8, requires_tryout_auth: false },
      tryout: { status: 'open', college_id: 8, sport_id: 1, slots: 20 },
      activeAssignment: null,
      currentApplicationsCount: 5,
    });
    assert.equal(res.eligible, true);
  });

  it('blocks student from another college or closed tryout', () => {
    const wrongCollege = validateTryoutEligibility({
      student: { role: 'student', status: 'active', college_id: 1, requires_tryout_auth: false },
      tryout: { status: 'open', college_id: 8, sport_id: 1, slots: 20 },
      activeAssignment: null,
    });
    assert.equal(wrongCollege.eligible, false);

    const closed = validateTryoutEligibility({
      student: { role: 'student', status: 'active', college_id: 8, requires_tryout_auth: false },
      tryout: { status: 'closed', college_id: 8, sport_id: 1, slots: 20 },
      activeAssignment: null,
    });
    assert.equal(closed.eligible, false);
  });

  it('blocks released student without College Admin authorization and blocks active cross-sport assignment', () => {
    const released = validateTryoutEligibility({
      student: { role: 'student', status: 'active', college_id: 8, requires_tryout_auth: true },
      tryout: { status: 'open', college_id: 8, sport_id: 2, slots: 20 },
      activeAssignment: null,
    });
    assert.equal(released.eligible, false);

    const assigned = validateTryoutEligibility({
      student: { role: 'student', status: 'active', college_id: 8, requires_tryout_auth: false },
      tryout: { status: 'open', college_id: 8, sport_id: 2, slots: 20 },
      activeAssignment: { sport_id: 1, sport_name: 'Basketball Men' },
    });
    assert.equal(assigned.eligible, false);
  });

  it('scopes tryout visibility strictly to the student or college_admin own college', () => {
    const studentScope = getTryoutVisibilityScope({
      role: 'student',
      userCollegeId: 8,
      requestedCollegeId: 3,
    });
    assert.deepEqual(studentScope, {
      empty: false,
      allowedStatuses: ['published', 'open'],
      collegeId: 8,
      ignoreStatusFilter: true,
    });

    assert.deepEqual(getTryoutVisibilityScope({ role: 'student', userCollegeId: null }), { empty: true });

    const adminScope = getTryoutVisibilityScope({
      role: 'super_admin',
      userCollegeId: null,
      requestedCollegeId: 5,
    });
    assert.equal(adminScope.collegeId, 5);
    assert.equal(adminScope.allowedStatuses, null);
  });
});
