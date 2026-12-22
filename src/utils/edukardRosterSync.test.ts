import { describe, it, expect } from 'vitest';
import {
  buildCanonicalStudentKey,
  mergeWalletsWithControlRoster,
} from './edukardRosterSync';
import type { EdukardWallet } from '../types/edukard';

describe('edukardRosterSync', () => {
  it('prioritizes uid:<userAuthId> over mag:<studentId>', () => {
    expect(buildCanonicalStudentKey({ id: 'st-1', userAuthId: 'auth-99' })).toBe('uid:auth-99');
    expect(buildCanonicalStudentKey({ id: 'st-1', userAuthId: '' })).toBe('mag:st-1');
    expect(buildCanonicalStudentKey({ id: 'st-1' })).toBe('mag:st-1');
  });

  it('includes linked Control students who have not joined Edukard yet without duplicating existing wallets', () => {
    const existingWallets: EdukardWallet[] = [
      {
        id: 'w-1',
        room_id: 'room-1',
        student_key: 'uid:auth-1',
        magrana_student_id: 'st-1',
        student_name: 'Ana López',
        coins: 45,
        total_coins_earned: 60,
        packs_opened: 1,
      },
    ];

    const roster = [
      { id: 'st-1', classId: 'cls-a', className: '1º DAW', firstName: 'Ana', lastName: 'López', userAuthId: 'auth-1' },
      { id: 'st-1-b', classId: 'cls-b', className: '1º DAW B', firstName: 'Ana', lastName: 'López', userAuthId: 'auth-1' },
      { id: 'st-2', classId: 'cls-a', className: '1º DAW', firstName: 'Carlos', lastName: 'Ruiz', userAuthId: 'auth-2' },
      { id: 'st-3', classId: 'cls-a', className: '1º DAW', firstName: 'Beatriz', lastName: 'Gil', userAuthId: null },
    ];

    const merged = mergeWalletsWithControlRoster('room-1', existingWallets, roster, 30);
    expect(merged).toHaveLength(3);

    const ana = merged.find((m) => m.student_key === 'uid:auth-1');
    expect(ana?.isPendingJoin).toBe(false);
    expect(ana?.classIds).toEqual(['cls-a', 'cls-b']);
    expect(ana?.coins).toBe(45);

    const carlos = merged.find((m) => m.student_key === 'uid:auth-2');
    expect(carlos?.isPendingJoin).toBe(true);
    expect(carlos?.coins).toBe(30);
    expect(carlos?.student_name).toBe('Carlos Ruiz');

    const beatriz = merged.find((m) => m.student_key === 'mag:st-3');
    expect(beatriz?.isPendingJoin).toBe(true);
    expect(beatriz?.student_name).toBe('Beatriz Gil');
  });
});
