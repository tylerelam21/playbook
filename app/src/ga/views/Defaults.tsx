import { useState } from 'react';
import { useStore } from '../../store';
import type { Day, Unit } from '../../model/types';
import { DAYS, DAY_NAME, UNIT_NAME } from '../../model/season';
import { PeriodEditor } from './Schedule';

export function Defaults({ unit }: { unit: Unit }) {
  const { practice, setPractice, overrides } = useStore();
  const [day, setDay] = useState<Day>('Mon');
  const d = practice[unit];
  const changedWeeks = Object.keys(overrides).filter((k) => k.split('|')[1] === unit).length;
  return (
    <>
      <div className="label">{UNIT_NAME[unit]} · Practice Defaults</div>
      <h1>Practice Defaults</h1>
      <p className="lede">Set your periods for each day once. Every week starts from these, and you can change any single week from the Schedule.</p>
      <section style={{ marginTop: 32, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="sect">
          <h2>How should cards be organized?</h2>
        </div>
        <div className="seg" role="group" aria-label="Organize cards">
          <button aria-pressed={d.mode === 'period'} onClick={() => setPractice(unit, { mode: 'period' })}>
            A folder for each period
          </button>
          <button aria-pressed={d.mode === 'one'} onClick={() => setPractice(unit, { mode: 'one' })}>
            One folder for the whole day
          </button>
        </div>
        <p className="label" style={{ margin: 0 }}>
          {d.mode === 'period' ? 'On the Schedule, each day opens into its periods: Inside Run, Team and so on.' : 'On the Schedule, each day opens straight to all of its cards. Periods still print on the cards.'}
        </p>
      </section>
      <section style={{ marginTop: 32, maxWidth: 820 }}>
        <div className="sect">
          <h2>Periods by day</h2>
        </div>
        <div className="days" role="tablist" aria-label="Days" style={{ margin: '16px 0 6px' }}>
          {DAYS.map((x) => (
            <button key={x} role="tab" aria-selected={day === x} onClick={() => setDay(x)}>
              {DAY_NAME[x]}
            </button>
          ))}
        </div>
        <PeriodEditor list={d.days[day]} onChange={(l) => setPractice(unit, { days: { ...d.days, [day]: l } })} />
        {changedWeeks > 0 && (
          <p className="label" style={{ marginTop: 14 }}>
            {changedWeeks} day{changedWeeks > 1 ? 's have' : ' has'} periods changed for one week only. Those keep their own list.
          </p>
        )}
      </section>
    </>
  );
}
