import type { Day, Unit } from './types';

// The season and how practice is organized: weeks, days, and the periods each
// day is split into. Cards are filed under week / unit / day / period.

export interface Week {
  id: string;
  label: string; // "Week 9", "May"
  opp: string; // "vs Falcons", "Spring camp"
}
export interface SeasonGroup {
  name: string;
  weeks: Week[];
}
export interface Period {
  per: number;
  name: string;
}
export interface UnitDefaults {
  mode: 'period' | 'one'; // a folder per period, or one folder for the day
  days: Record<Day, Period[]>;
}

export const DAYS: Day[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
export const DAY_NAME: Record<Day, string> = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday' };
export const UNIT_NAME: Record<Unit, string> = { offense: 'Offense', defense: 'Defense', special: 'Special Teams' };

export const isCamp = (weekId: string) => ['winter', 'spring', 'summer', 'fall'].includes(weekId);
export const dayLabel = (weekId: string, d: Day) => (isCamp(weekId) ? `Day ${DAYS.indexOf(d) + 1}` : DAY_NAME[d]);
export const dayShort = (weekId: string, d: Day) => (isCamp(weekId) ? `Day ${DAYS.indexOf(d) + 1}` : d);

const per = (n: number, name: string): Period => ({ per: n, name });

export function defaultSeason(): SeasonGroup[] {
  return [
    { name: 'Offseason', weeks: [{ id: 'winter', label: 'Jan–Feb', opp: 'Winter workouts' }, { id: 'spring', label: 'May', opp: 'Spring camp' }, { id: 'summer', label: 'June–July', opp: 'Summer workouts' }] },
    { name: 'Preseason', weeks: [{ id: 'fall', label: 'August', opp: 'Fall camp' }] },
    {
      name: 'Regular season',
      weeks: [
        { id: 'w7', label: 'Week 7', opp: 'vs Eagles' },
        { id: 'w8', label: 'Week 8', opp: 'vs Rams' },
        { id: 'w9', label: 'Week 9', opp: 'vs Falcons' },
        { id: 'w10', label: 'Week 10', opp: 'vs Tigers' },
      ],
    },
  ];
}

export function defaultPractice(): Record<Unit, UnitDefaults> {
  return {
    offense: {
      mode: 'period',
      days: {
        Mon: [per(1, 'Individual'), per(2, 'Inside Run'), per(3, 'Team')],
        Tue: [per(1, 'Individual'), per(2, 'Inside Run'), per(3, '7 on 7'), per(4, 'Team')],
        Wed: [per(1, 'Individual'), per(2, 'Inside Run'), per(3, 'Team'), per(4, '7 on 7'), per(5, 'Red Zone')],
        Thu: [per(1, 'Walk-through'), per(2, 'Team')],
        Fri: [per(1, 'Walk-through')],
      },
    },
    defense: {
      mode: 'period',
      days: {
        Mon: [per(1, 'Individual'), per(2, 'Inside Run'), per(3, 'Team')],
        Tue: [per(1, 'Individual'), per(2, 'Inside Run'), per(3, 'Pass Skelly'), per(4, 'Team')],
        Wed: [per(1, 'Individual'), per(2, 'Pass Skelly'), per(3, 'Team'), per(4, 'Third Down')],
        Thu: [per(1, 'Walk-through'), per(2, 'Team')],
        Fri: [per(1, 'Walk-through')],
      },
    },
    special: {
      mode: 'one',
      days: {
        Mon: [per(1, 'Punt')],
        Tue: [per(1, 'Kickoff'), per(2, 'Kick Return')],
        Wed: [per(1, 'Punt Return'), per(2, 'Field Goal')],
        Thu: [per(1, 'All units')],
        Fri: [per(1, 'All units')],
      },
    },
  };
}

export const overrideKey = (weekId: string, unit: Unit, day: Day) => `${weekId}|${unit}|${day}`;

export function periodsFor(practice: Record<Unit, UnitDefaults>, overrides: Record<string, Period[]>, weekId: string, unit: Unit, day: Day): Period[] {
  return overrides[overrideKey(weekId, unit, day)] ?? practice[unit].days[day];
}

export function allWeeks(season: SeasonGroup[]): Week[] {
  return season.flatMap((g) => g.weeks);
}
