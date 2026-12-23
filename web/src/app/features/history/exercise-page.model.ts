import { GroupHistory, Machine, Session, SetLine, Side, TopSet } from '../../core/models';

/** Every machine at once, or one of them by template id. */
export const ALL_MACHINES = 'all';

/** The machine used last: the one a lifter most likely stands at next. */
export function defaultMachine(history: GroupHistory): string {
  return history.sessions.at(-1)?.template_id ?? history.machines[0]?.template_id ?? ALL_MACHINES;
}

/** Sessions on the selected machine, newest first. */
export function sessionsOn(history: GroupHistory, machine: string): Session[] {
  return history.sessions
    .filter((s) => machine === ALL_MACHINES || s.template_id === machine)
    .reverse();
}

/** What Hevy would show as "previous" for each set: the last session on that machine. */
export function previousOn(history: GroupHistory, machine: string): Session | null {
  return sessionsOn(history, machine)[0] ?? null;
}

/** Hevy's set markers: W for warm-up, F for failure, D for drop set, else its number. */
export function setMarkers(sets: SetLine[]): string[] {
  let working = 0;
  return sets.map((set) => {
    switch (set.set_type) {
      case 'warmup':
        return 'W';
      case 'failure':
        working++;
        return 'F';
      case 'dropset':
        return 'D';
      default:
        return String(++working);
    }
  });
}

/** Both sides together, or one side at a time: tracked apart, loads are not comparable. */
export type Mode = 'bilateral' | 'unilateral';

export function modeOf(side: Side): Mode {
  return side === 'both' ? 'bilateral' : 'unilateral';
}

export function hasUnilateral(history: GroupHistory): boolean {
  return history.sessions.some((s) => s.sets.some((set) => set.side !== 'both'));
}

/**
 * The history as if only the sets done in `mode` had been logged: sessions without a working
 * set in that mode drop out, and each machine's last and best sets are worked out again.
 */
export function inMode(history: GroupHistory, mode: Mode): GroupHistory {
  const sessions = history.sessions.flatMap((session) => {
    const sets = session.sets.filter((set) => modeOf(set.side) === mode);
    const working = sets.filter((set) => set.set_type !== 'warmup');
    if (!working.length) return [];
    return [{ ...session, sets, working_sets: working.length, top_set: heaviest(working) }];
  });
  const machines = history.machines.map((machine) => summary(machine, sessions));
  return { ...history, sessions, machines };
}

function summary(machine: Machine, sessions: Session[]): Machine {
  const own = sessions.filter((s) => s.template_id === machine.template_id);
  const last = own.at(-1);
  return {
    ...machine,
    sessions: own.length,
    last: last ? { start_time: last.start_time, top_set: last.top_set } : null,
    best: own.length ? heaviest(own.map((s) => s.top_set)) : null,
  };
}

function heaviest(sets: TopSet[]): TopSet {
  const top = sets.reduce((best, set) => (isHeavier(set, best) ? set : best));
  return { weight_kg: top.weight_kg, reps: top.reps };
}

function isHeavier(a: TopSet, b: TopSet): boolean {
  const [wa, wb] = [a.weight_kg ?? 0, b.weight_kg ?? 0];
  return wa > wb || (wa === wb && (a.reps ?? 0) > (b.reps ?? 0));
}

/** The heaviest left and right sets of the latest session that has both. */
export interface SideBalance {
  start_time: string;
  left: TopSet;
  right: TopSet;
}

export function sideBalance(sessions: Session[]): SideBalance | null {
  for (const session of [...sessions].reverse()) {
    const side = (which: Side) =>
      session.sets.filter((set) => set.side === which && set.set_type !== 'warmup');
    const [left, right] = [side('left'), side('right')];
    if (left.length && right.length) {
      return { start_time: session.start_time, left: heaviest(left), right: heaviest(right) };
    }
  }
  return null;
}
