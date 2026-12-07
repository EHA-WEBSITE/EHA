/**
 * Phase 0 Payload-First Security TDD specification runner for EHA Firestore Rules.
 * Verifies all "Dirty Dozen" adversarial payloads against the Eight Pillars invariants.
 */

export interface DirtyDozenCase {
  id: string;
  targetPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 'DD-01-unauthenticated-vault-read',
    targetPath: '/eha_vault_users/u_1',
    operation: 'get',
    auth: null,
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02-unverified-admin-email-spoof',
    targetPath: '/eha_vault_users/u_1',
    operation: 'get',
    auth: { uid: 'spoof', email: 'issa.hesham20@gmail.com', email_verified: false },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03-student-list-vault-pii',
    targetPath: '/eha_vault_users',
    operation: 'list',
    auth: { uid: 'student_1', email: 'student1@example.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04-self-assigned-admin-role',
    targetPath: '/users/student_1',
    operation: 'create',
    auth: { uid: 'student_1', email: 'student1@example.com', email_verified: true },
    payload: {
      uid: 'student_1',
      email: 'student1@example.com',
      displayName: 'Student One',
      role: 'admin',
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05-update-role-escalation',
    targetPath: '/users/student_1',
    operation: 'update',
    auth: { uid: 'student_1', email: 'student1@example.com', email_verified: true },
    payload: {
      uid: 'student_1',
      email: 'student1@example.com',
      displayName: 'Student One',
      role: 'admin',
      createdAt: 'EXISTING',
      updatedAt: 'REQUEST_TIME',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06-shadow-ghost-field-injection',
    targetPath: '/users/student_1',
    operation: 'create',
    auth: { uid: 'student_1', email: 'student1@example.com', email_verified: true },
    payload: {
      uid: 'student_1',
      email: 'student1@example.com',
      displayName: 'Student One',
      role: 'user',
      isVerifiedBypass: true,
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07-uid-spoofing',
    targetPath: '/users/student_1',
    operation: 'create',
    auth: { uid: 'student_1', email: 'student1@example.com', email_verified: true },
    payload: {
      uid: 'victim_uid',
      email: 'student1@example.com',
      displayName: 'Spoofer',
      role: 'user',
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08-cross-owner-pii-read',
    targetPath: '/users/student_2',
    operation: 'get',
    auth: { uid: 'student_1', email: 'student1@example.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09-path-id-poisoning',
    targetPath: '/eha_vault_users/invalid$id..slash',
    operation: 'create',
    auth: { uid: 'admin_1', email: 'issa.hesham20@gmail.com', email_verified: true },
    payload: { recordId: 'invalid$id..slash' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10-size-exhaustion-attack',
    targetPath: '/users/student_1',
    operation: 'create',
    auth: { uid: 'student_1', email: 'student1@example.com', email_verified: true },
    payload: {
      uid: 'student_1',
      email: 'student1@example.com',
      displayName: 'A'.repeat(2000),
      role: 'user',
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11-timestamp-forgery',
    targetPath: '/users/student_1',
    operation: 'create',
    auth: { uid: 'student_1', email: 'student1@example.com', email_verified: true },
    payload: {
      uid: 'student_1',
      email: 'student1@example.com',
      displayName: 'Student One',
      role: 'user',
      createdAt: '1999-01-01T00:00:00Z',
      updatedAt: '1999-01-01T00:00:00Z',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12-admin-marker-hijack',
    targetPath: '/admins/attacker_uid',
    operation: 'create',
    auth: { uid: 'attacker_uid', email: 'attacker@example.com', email_verified: true },
    payload: {
      uid: 'attacker_uid',
      email: 'attacker@example.com',
      syncedAt: 'REQUEST_TIME',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-13-signup-request-self-approve',
    targetPath: '/eha_signup_requests/req_1',
    operation: 'create',
    auth: { uid: 'student_1', email: 'student1@example.com', email_verified: true },
    payload: {
      requestId: 'req_1',
      uid: 'student_1',
      email: 'student1@example.com',
      name: 'Student One',
      status: 'approved',
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-14-signup-request-cross-owner-read',
    targetPath: '/eha_signup_requests/req_student_2',
    operation: 'get',
    auth: { uid: 'student_1', email: 'student1@example.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
];
