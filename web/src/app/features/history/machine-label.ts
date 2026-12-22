import { I18n } from '../../core/i18n';
import { Machine } from '../../core/models';

/** What the user calls the machine: its brand and line, else what tells it apart. */
export function machineLabel(machine: Machine, i18n: I18n): string {
  if (machine.built_in) return i18n.t('history.builtIn');
  if (!machine.brand) return machine.title;
  const { brand_name, line } = machine.brand;
  return line ? `${brand_name} · ${line}` : brand_name;
}
