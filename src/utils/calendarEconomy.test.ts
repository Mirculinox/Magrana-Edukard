import { describe, it, expect } from 'vitest';
import {
  computeCalendarEconomy,
  formatShortEsDate,
  getDefaultSchoolTerms,
  type ControlClassInfo,
  type ControlCourse,
} from './calendarEconomy';

describe('calendarEconomy', () => {
  it('formats ISO dates to DD/MM/YYYY safely', () => {
    expect(formatShortEsDate('2026-09-15')).toBe('15/09/2026');
    expect(formatShortEsDate(null)).toBe('—');
  });

  it('generates 3 default school terms based on current academic year', () => {
    const termsOct = getDefaultSchoolTerms(new Date('2026-10-10T12:00:00Z'));
    expect(termsOct).toHaveLength(3);
    expect(termsOct[0].startDate).toBe('2026-09-15');
    expect(termsOct[2].endDate).toBe('2027-06-23');

    const termsFeb = getDefaultSchoolTerms(new Date('2027-02-10T12:00:00Z'));
    expect(termsFeb[0].startDate).toBe('2026-09-15');
  });

  it('computes class days, weekly hours, holidays skipped, and extraWeeksOff reduction', () => {
    const cls: ControlClassInfo = {
      id: 'c1',
      name: '1º DAW',
      subject: 'Programación',
      schedule: {
        lunes: [{ start: '08:00', end: '10:00' }],
        miercoles: [{ start: '10:00', end: '11:00' }],
      },
    };
    const course: ControlCourse = {
      id: 'course1',
      name: '2026-2027',
      terms: [{ id: 't1', name: '1º Trimestre', startDate: '2026-09-14', endDate: '2026-10-11' }], // 4 exact weeks (Mon-Sun)
      holidays: [{ id: 'h1', name: 'Fiesta local', startDate: '2026-09-21', endDate: '2026-09-21' }], // 1 Monday skipped
    };

    const res = computeCalendarEconomy({
      cls,
      course,
      scope: 'full_course',
      extraWeeksOff: 1,
      now: new Date('2026-09-01T12:00:00Z'),
    });

    expect(res.hasSchedule).toBe(true);
    expect(res.weeklyClassDays).toBe(2);
    expect(res.weeklyHours).toBe(3);
    expect(res.holidayDaysSkipped).toBe(1);
    expect(res.holidaysMatchedNames).toEqual(['Fiesta local']);
    expect(res.rawClassDays).toBe(7); // 4 Mondays + 4 Wednesdays - 1 holiday Monday
    expect(res.rawActiveWeeks).toBe(4);
    expect(res.effectiveWeeks).toBe(3); // 4 - 1 extraWeeksOff
    expect(res.effectiveClassDays).toBe(5); // round(7 * 3/4)
  });

  it('handles classes with no schedule gracefully', () => {
    const res = computeCalendarEconomy({
      cls: { id: 'c2', name: 'Sin horario', subject: 'Tutoría', schedule: null },
      course: null,
      scope: 'remaining',
      extraWeeksOff: 0,
      now: new Date('2026-10-01T12:00:00Z'),
    });
    expect(res.hasSchedule).toBe(false);
    expect(res.usedDefaultTerms).toBe(true);
    expect(res.weeklyClassDays).toBe(0);
    expect(res.effectiveWeeks).toBe(1);
  });
});
