/**
 * Security Rules Verification Spec for ALI AI STUDIO
 * Maps the 12 adversarial payloads in security_spec.md to expected PERMISSION_DENIED assertions.
 */
export const dirtyDozenCases = [
  { id: 1, name: 'Unauthenticated read', path: '/users/u1/transactions/t1', op: 'get', auth: null, expect: 'DENY' },
  { id: 2, name: 'Cross-user customer read', path: '/users/u2/customers/c1', op: 'get', auth: { uid: 'u1', email_verified: true }, expect: 'DENY' },
  { id: 3, name: 'Unverified email write', path: '/users/u1/transactions/t1', op: 'create', auth: { uid: 'u1', email_verified: false }, expect: 'DENY' },
  { id: 4, name: 'Identity spoofing userId', path: '/users/u1/transactions/t1', op: 'create', payload: { userId: 'u2' }, expect: 'DENY' },
  { id: 5, name: 'Shadow field isAdmin', path: '/users/u1/transactions/t1', op: 'create', payload: { userId: 'u1', isAdmin: true }, expect: 'DENY' },
  { id: 6, name: 'Oversized doc ID >128', path: `/users/u1/gallery/${'a'.repeat(140)}`, op: 'create', expect: 'DENY' },
  { id: 7, name: 'Invalid doc ID chars', path: '/users/u1/customers/bad$id', op: 'create', expect: 'DENY' },
  { id: 8, name: 'Negative amount', path: '/users/u1/transactions/t1', op: 'create', payload: { amount: -500 }, expect: 'DENY' },
  { id: 9, name: 'Spoofed createdAt', path: '/users/u1/transactions/t1', op: 'create', payload: { createdAt: '2020-01-01T00:00:00Z' }, expect: 'DENY' },
  { id: 10, name: 'Immutable userId update', path: '/users/u1/customers/c1', op: 'update', payload: { userId: 'u2' }, expect: 'DENY' },
  { id: 11, name: 'Orphaned KhataEntry', path: '/users/u1/customers/nonexistent/entries/e1', op: 'create', expect: 'DENY' },
  { id: 12, name: 'Type poisoning on UserProfile', path: '/users/u1', op: 'update', payload: { openingCash: 'unlimited' }, expect: 'DENY' },
];
