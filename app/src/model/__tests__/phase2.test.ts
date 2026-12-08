import { describe, expect, it } from 'vitest';
import { blankCard } from '../samples';
import { buildSpecial, formationKey } from '../special';
import { defaultBooks, glossary, printLayout } from '../playbook';
import { buildRequest, InterpretRequest, renderUserMessage } from '../../ai/protocol';
import { seedOther } from '../seed';
import { fieldLimits } from '../field';

const ws = { packetName: 'p', ruleset: 'college', orientation: 'defense-view', theme: 'print' } as const;

describe('formations from words', () => {
  it('reads generic formation words', () => {
    expect(formationKey('Trips Rt 11 Inside Zone')).toBe('o-3x1');
    expect(formationKey('Deuce 11 Mesh')).toBe('o-2x2');
    expect(formationKey('Pistol 21 Power')).toBe('o-pistol');
    expect(formationKey('Lead 22 Power')).toBe('o-i');
  });
  it('uses our playbook meaning for our own names', () => {
    expect(formationKey('Roy 11 Bang')).toBeNull();
    expect(formationKey('Roy 11 Bang', defaultBooks())).toBe('o-3x1'); // Roy: 3x1, Y attached
    expect(formationKey('Zorro 11 Bang', defaultBooks())).toBeNull();
  });
});

describe('special teams', () => {
  it('builds 11 on 11 for punt, field goal and kickoff', () => {
    for (const call of ['Spread punt', 'Field goal', 'Kickoff deep']) {
      const c = blankCard('1');
      expect(buildSpecial(c, call)).toBe(true);
      expect(c.players.filter((p) => p.side === 'O')).toHaveLength(11);
      expect(c.players.filter((p) => p.side === 'D')).toHaveLength(11);
    }
  });
  it('says so when the call names no unit', () => {
    expect(buildSpecial(blankCard('1'), 'Middle return')).toBe(false);
  });
  it('keeps every sample special and defense player on the field', () => {
    for (const c of seedOther().filter((x) => x.side !== 'offense')) {
      const lim = fieldLimits(c.hash, 'college');
      for (const p of c.players) {
        expect(p.x).toBeGreaterThanOrEqual(lim.min);
        expect(p.x).toBeLessThanOrEqual(lim.max);
        expect(p.y).toBeGreaterThanOrEqual(-7);
        expect(p.y).toBeLessThanOrEqual(12);
      }
    }
  });
});

describe('templates', () => {
  it('maps each template to the printed layout', () => {
    expect(printLayout({ scout: 'half', install: 'page' }, 'scout')).toEqual({ perPage: 2, big: false, deck: false });
    expect(printLayout({ scout: 'big', install: 'page' }, 'scout')).toEqual({ perPage: 1, big: true, deck: false });
    expect(printLayout({ scout: 'standard', install: 'deck' }, 'install')).toEqual({ perPage: 1, big: false, deck: true });
    expect(printLayout({ scout: 'standard', install: 'two' }, 'install').perPage).toBe(2);
  });
});

describe('interpret request', () => {
  it('sends the staff glossary', () => {
    const c = { ...blankCard('1'), weekId: 'w9', day: 'Wed' as const };
    const req = buildRequest('roy formation', [c], c.id, [], ws, [], glossary(defaultBooks()));
    expect(InterpretRequest.safeParse(req).success).toBe(true);
    const msg = renderUserMessage(req);
    expect(msg).toContain('<staff_terms>');
    expect(msg).toContain('Roy: 3x1, Y attached (formations)');
  });
  it('only sends the active card’s day, so a big season still fits', () => {
    const many = Array.from({ length: 300 }, (_, i) => ({ ...blankCard(String(i)), weekId: i < 12 ? 'w9' : 'w8', day: 'Wed' as const }));
    const req = buildRequest('corners press', many, many[0].id, [], ws, []);
    expect(req.cards).toHaveLength(12);
    expect(InterpretRequest.safeParse(req).success).toBe(true);
  });
});
