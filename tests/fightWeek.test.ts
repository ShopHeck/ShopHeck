import { addDays, format, parseISO } from 'date-fns';
import { afterEach, describe, expect, it } from 'vitest';
import {
  campStartDate, campWeekCount, generateTrainingCamp, getCampProgress, getWeekNumberForDate,
} from '../src/utils/campGenerator';
import { campAdherence, scheduleAdherence, sessionKey } from '../src/utils/adherence';
import { computeReadiness } from '../src/utils/readiness';
import { createDefaultState } from '../src/utils/storage';
import { rotateChallenges } from '../src/utils/gamification/challenges';
import { planSegmentForRound, segmentRoundsLabel } from '../src/utils/cornerMode';
import { sparringSessionDates } from '../src/utils/sparringSessions';
import { planSummaryRows } from '../src/components/onboarding/config';
import type { FightCamp, TrainingWeek } from '../src/types';

function camp(overrides: Partial<FightCamp> = {}): FightCamp {
  const fightDate = overrides.fightDate ?? '2027-02-13'; // a Saturday
  const campWeeks = overrides.campWeeks ?? 8;
  return {
    id: 'c1', fightDate, opponent: 'X', weightClass: 'Lightweight', currentWeight: 160,
    targetWeight: 155, rounds: 3, roundDuration: 3, sport: 'Boxing', experienceLevel: 'Amateur',
    campWeeks, startDate: campStartDate(fightDate, campWeeks),
    createdAt: '2026-12-21T12:00:00', ...overrides,
  };
}
/** How start dates were computed before `campStartDate`. */
const legacyStart = (fight: string, weeks: number) => format(addDays(parseISO(fight), -weeks * 7), 'yyyy-MM-dd');
const dayOn = (weeks: TrainingWeek[], iso: string) => {
  const week = weeks.find(w => w.startDate <= iso && iso <= w.endDate);
  return week?.days.find(d => d.dayOfWeek === parseISO(iso).getDay());
};

describe('fight week', () => {
  // Every weekday, because the old bug hid on exactly one of them.
  const fights = Array.from({ length: 7 }, (_, i) => format(addDays(parseISO('2027-02-08'), i), 'yyyy-MM-dd'));

  it.each(fights)('puts the fight on %s in the last week, at the requested length', fightDate => {
    const c = camp({ fightDate });
    const schedule = generateTrainingCamp(c);
    expect(schedule).toHaveLength(8);
    expect(schedule[7].phase).toBe('Taper');
    expect(dayOn(schedule, fightDate)).toMatchObject({ marker: 'fight-day', isRestDay: true, sessions: [] });
    expect(getWeekNumberForDate(c, parseISO(fightDate))).toBe(8);
    expect(getWeekNumberForDate(c, addDays(parseISO(fightDate), -7))).toBe(7);
  });

  it.each(fights)('adds the missing week to an existing camp fighting %s without renumbering', fightDate => {
    const c = camp({ fightDate, startDate: legacyStart(fightDate, 8) });
    const schedule = generateTrainingCamp(c);
    expect(schedule).toHaveLength(campWeekCount(c));
    expect(dayOn(schedule, fightDate)?.marker).toBe('fight-day');
    const monday = parseISO(schedule[0].startDate);
    expect(getWeekNumberForDate(c, monday)).toBe(1);
  });

  it('schedules nothing after the bell', () => {
    const last = generateTrainingCamp(camp({ fightDate: '2027-02-12' }))[7];
    expect(last.days.filter(d => d.marker === 'post-fight').map(d => d.dayOfWeek).sort()).toEqual([0, 6]);
  });

  it('keeps every taper day short', () => {
    for (const sport of ['Boxing', 'Bare Knuckle'] as FightCamp['sport'][]) {
      const taper = generateTrainingCamp(camp({ sport })).filter(w => w.phase === 'Taper');
      expect(taper.length).toBeGreaterThan(0);
      for (const day of taper.flatMap(w => w.days)) {
        expect(day.sessions.reduce((n, s) => n + s.duration, 0)).toBeLessThanOrEqual(90);
        expect(day.sessions.some(s => s.type === 'sparring')).toBe(false);
      }
    }
  });

  it('reads 100% on fight day', () => {
    const c = camp();
    expect(campWeekCount(c)).toBe(8);
    expect(campWeekCount({ ...c, isOffSeason: true })).toBe(8);
    expect(getCampProgress(c, parseISO(c.fightDate))).toBe(100);
  });
});

describe('adherence to date', () => {
  const c = camp();
  const schedule = generateTrainingCamp(c);
  const firstWeek = schedule[0].days.flatMap(d => d.sessions.map((_, i) => sessionKey(c.id, 1, d.dayOfWeek, i)));
  const done = Object.fromEntries(firstWeek.map(k => [k, true]));

  it('is 100% for a fighter who has done everything asked so far', () => {
    const asOf = parseISO(schedule[1].startDate);
    expect(scheduleAdherence(done, c.id, schedule, { asOf }).pct).toBe(100);
    expect(scheduleAdherence(done, c.id, schedule).pct).toBeLessThan(20);
  });

  it('does not count today against the fighter until it is over', () => {
    const asOf = parseISO(schedule[0].startDate);
    expect(scheduleAdherence({}, c.id, schedule, { asOf }).planned).toBe(0);
  });

  it('ignores weeks from before a short-notice camp was created', () => {
    const since = `${schedule[4].startDate}T09:00:00`;
    expect(scheduleAdherence({}, c.id, schedule, { asOf: parseISO(schedule[4].startDate), since }).planned).toBe(0);
  });

  it('leaves a finished camp out of the week it was never shown', () => {
    const old = camp({ startDate: legacyStart('2027-02-13', 8) });
    const state = { ...createDefaultState(), camps: [old] };
    const eight = generateTrainingCamp(old).slice(0, 8);
    state.completedSessions = Object.fromEntries(eight.flatMap(w => w.days.flatMap(d =>
      d.sessions.map((_, i) => [sessionKey(old.id, w.weekNumber, d.dayOfWeek, i), true]))));
    expect(campAdherence(state, old.id, parseISO('2027-06-01')).pct).toBe(100);
  });
});

describe('readiness', () => {
  it('leads with an unsafe cut instead of praising the pace', () => {
    const c = camp({ currentWeight: 175, targetWeight: 155 });
    const now = parseISO('2027-01-10');
    const state = { ...createDefaultState(), activeCamp: c, camps: [c], trainingSchedule: generateTrainingCamp(c) };
    state.weightEntries = [0, 3, 7].map((d, i) => ({
      id: `w${i}`, campId: c.id, date: format(addDays(now, d - 7), 'yyyy-MM-dd'), weight: 175 - d * 1.4,
      notes: '', createdAt: '',
    })) as typeof state.weightEntries;
    const result = computeReadiness(state, now)!;
    expect(result.breakdown.find(b => b.label.startsWith('Weight'))?.detail).toContain('too fast');
    expect(result.insights[0]).toMatch(/%|pace|cut|loss|weight/i);
  });

  it('does not open a short-notice camp already behind', () => {
    const c = camp({ createdAt: '2027-01-25T09:00:00' });
    const state = { ...createDefaultState(), activeCamp: c, camps: [c], trainingSchedule: generateTrainingCamp(c) };
    const volume = computeReadiness(state, parseISO('2027-01-25'))!.breakdown.find(b => b.label.includes('Volume'));
    expect(volume?.detail).not.toContain('behind');
  });
});

describe('sparring logged from the plan', () => {
  it('counts once, whichever form recorded it', () => {
    const spar = (date: string) => ({ date, sessionType: 'sparring' as const });
    expect(sparringSessionDates([spar('2027-01-01'), spar('2027-01-03')], [{ date: '2027-01-01' }]))
      .toEqual(['2027-01-01', '2027-01-03']);
    expect(sparringSessionDates([{ date: '2027-01-01', sessionType: 'skill' }], [])).toEqual([]);
  });
});

describe('weekly challenges follow the plan', () => {
  const schedule = generateTrainingCamp(camp());
  const seeds = Array.from({ length: 60 }, (_, i) => `user-${i}`);
  it('never asks for more sparring than the week prescribes', () => {
    const quiet = schedule.find(w => w.phase !== 'Taper' && !w.days.some(d => d.sessions.some(s => s.type === 'sparring')))!;
    const metrics = seeds.flatMap(s => rotateChallenges('2027-01-04', [], s, quiet)).map(c => c.metric);
    expect(metrics).not.toContain('sparring_sessions');
  });
  it('asks for no hard or high-volume work in a taper', () => {
    for (const s of seeds) {
      const picked = rotateChallenges('2027-02-08', [], s, schedule[7]);
      expect(picked).toHaveLength(3);
      expect(picked.every(c => ['workouts', 'workout_minutes'].includes(c.metric) && c.target <= 90)).toBe(true);
    }
  });
});

describe('game plan rounds', () => {
  it('labels each segment with the rounds Corner Mode shows it in', () => {
    expect(['early', 'mid', 'late'].map(s => segmentRoundsLabel(s as 'early', 3))).toEqual(['Rd 1', 'Rd 2', 'Rd 3']);
    expect(segmentRoundsLabel('late', 12)).toBe('Rds 9–12');
    expect(segmentRoundsLabel('late', 1)).toBeNull();
    expect(planSegmentForRound(3, 3)).toBe('late');
  });
});

describe('onboarding plan summary', () => {
  const tz = process.env.TZ;
  afterEach(() => { process.env.TZ = tz ?? ''; if (tz === undefined) delete process.env.TZ; });

  it('shows the fight date that was picked, west of Greenwich too', () => {
    // CI runs in UTC, where the off-by-one this guards against cannot happen.
    process.env.TZ = 'America/Los_Angeles';
    const rows = planSummaryRows({ isOffSeason: false, fightDate: '2027-02-13', unit: 'lbs' });
    expect(rows.find(r => r.label === 'Fight Date')?.value).toBe('February 13, 2027');
  });
});
