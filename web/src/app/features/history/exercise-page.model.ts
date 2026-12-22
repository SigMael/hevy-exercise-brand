import { GroupHistory, Session, SetLine } from '../../core/models';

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
