import { GroupHistory, Machine, Session } from '../../core/models';
import {
  ALL_MACHINES,
  defaultMachine,
  previousOn,
  sessionsOn,
  setMarkers,
} from './exercise-page.model';

function machine(id: string): Machine {
  return {
    template_id: id,
    title: id,
    brand: null,
    built_in: false,
    sessions: 0,
    last: null,
    best: null,
  };
}

function session(id: string, day: number): Session {
  return {
    workout_id: `${id}-${day}`,
    start_time: `2026-11-${String(day).padStart(2, '0')}T18:00:00Z`,
    template_id: id,
    working_sets: 1,
    top_set: { weight_kg: 50, reps: 10 },
    sets: [{ set_type: 'normal', weight_kg: 50, reps: 10 }],
  };
}

const HISTORY: GroupHistory = {
  key: 'leg curl',
  base: 'Leg Curl',
  thumbnail_url: null,
  machines: [machine('a'), machine('b')],
  sessions: [session('a', 1), session('b', 5), session('a', 9)],
  colors: {},
};

describe('exercise page', () => {
  it('starts on the machine used last', () => {
    expect(defaultMachine(HISTORY)).toBe('a');
    expect(defaultMachine({ ...HISTORY, sessions: [] })).toBe('a');
  });

  it('lists the sessions of one machine or all, newest first', () => {
    expect(sessionsOn(HISTORY, 'a').map((s) => s.workout_id)).toEqual(['a-9', 'a-1']);
    expect(sessionsOn(HISTORY, ALL_MACHINES)).toHaveLength(3);
  });

  it('takes "previous" from the last session on the same machine only', () => {
    expect(previousOn(HISTORY, 'b')?.workout_id).toBe('b-5');
    expect(previousOn(HISTORY, 'unused')).toBeNull();
  });

  it('marks warm-up, failure and drop sets the way Hevy does', () => {
    const marks = setMarkers([
      { set_type: 'warmup', weight_kg: 20, reps: 12 },
      { set_type: 'normal', weight_kg: 50, reps: 10 },
      { set_type: 'failure', weight_kg: 50, reps: 8 },
      { set_type: 'dropset', weight_kg: 35, reps: 8 },
      { set_type: 'normal', weight_kg: 50, reps: 8 },
    ]);
    expect(marks).toEqual(['W', '1', 'F', 'D', '3']);
  });
});
