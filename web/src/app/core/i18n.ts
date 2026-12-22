import { Injectable, Pipe, PipeTransform, inject, signal } from '@angular/core';

export type Lang = 'en' | 'fr';

const EN = {
  'app.name': 'Exercise Brand for Hevy',
  'app.independent': 'Independent companion app, not affiliated with or endorsed by Hevy.',
  'nav.language': 'Français',
  'nav.languageLabel': 'Passer en français',

  'connect.title': 'One exercise per movement, the machine brand as a tag',
  'connect.pitch':
    'A leg curl on one brand does not load like a leg curl on another, so you made one custom exercise per machine. Your progression is now split across copies. This app finds them, whatever the way you wrote the brand.',
  'connect.button': 'Connect with Hevy',
  'connect.privacy.title': 'What happens with your data',
  'connect.privacy.read':
    'Your exercise list is read from Hevy when you open the page. Nothing is written to your Hevy account.',
  'connect.privacy.keep': 'We keep only the sign-in to Hevy. No AI, no sharing, no ads.',
  'connect.privacy.delete':
    'Delete everything from this app at any time; revoke access in Hevy under Profile › Settings › Apps and AI plugins.',

  'duplicates.title': 'Your exercises duplicated per brand',
  'duplicates.custom': '{n} custom {n|exercise|exercises}',
  'duplicates.branded': '{n} with a machine brand in the title',
  'duplicates.groups': '{n|movement|movements} duplicated',
  'duplicates.brands': 'Brands found',
  'duplicates.variants': '{n} {n|copy|copies}',
  'duplicates.standard': 'Built-in Hevy exercise: {title}',
  'duplicates.noStandard': 'No built-in Hevy equivalent',
  'duplicates.noBrand': 'no brand',
  'duplicates.empty': 'No exercise duplicated per brand: nothing to tidy up.',
  'duplicates.next':
    'Open a movement to see it as Hevy could show it: one exercise, the machine picked on it. Nothing is ever changed in your Hevy account.',
  'duplicates.loading': 'Reading your exercises in Hevy…',

  'exercise.proposal':
    'Proposal: this exercise page as it could be in Hevy. One exercise per movement, the machine picked on it. Your data, read-only.',
  'exercise.replaces': 'Replaces {n} {n|exercise|exercises} in your Hevy list',
  'exercise.machine': 'Machine',
  'exercise.allMachines': 'All machines',
  'exercise.sessions': 'Sessions',
  'exercise.whileLogging': 'While logging',
  'exercise.set': 'Set',
  'exercise.previous': 'Previous',
  'exercise.reps': 'Reps',
  'exercise.previousNote':
    '“Previous” comes from your last session on {machine} ({date}), not from another machine.',
  'exercise.previousNone':
    'Never done on {machine}: no “previous” to mislead you with another machine’s loads.',
  'exercise.history': 'History',
  'history.back': 'All duplicated movements',
  'history.open': 'See it as one exercise',
  'history.chartTitle': 'Heaviest set of each session',
  'history.chartLabel': 'Heaviest set of each session over time, one line per machine',
  'history.chartNote':
    'One line per machine: a kilo on one brand is not a kilo on another, so lines are not compared, only followed.',
  'history.noWeights': 'No weighted set logged on these machines.',
  'history.topSet': '{kg} kg × {reps}',
  'history.reps': '{reps} reps',
  'history.lastTitle': 'Last time on each machine',
  'history.machine': 'Machine',
  'history.last': 'Last time',
  'history.best': 'Best',
  'history.never': 'Never logged',
  'history.builtIn': 'Hevy built-in',
  'history.sessions': '{n} {n|session|sessions} in all',
  'history.notFound': 'This movement is no longer duplicated in your exercises.',

  'problem.notFound': 'Nothing here any more.',
  'problem.offline': 'No connection. Check your network and try again.',
  'problem.hevyBusy': 'Hevy asks to slow down. Try again in a minute.',
  'problem.hevyDown': 'Hevy did not answer. Try again in a moment.',
  'problem.ours': 'Something went wrong on our side. Try again.',
  'problem.retry': 'Try again',

  'settings.logout': 'Log out',
  'settings.forget': 'Disconnect and delete my data',
  'settings.forgetConfirm': 'Delete everything this app keeps about you?',
};

export type TranslationKey = keyof typeof EN;

const FR: Record<TranslationKey, string> = {
  'app.name': 'Exercise Brand pour Hevy',
  'app.independent': 'Application indépendante, ni affiliée à Hevy ni approuvée par Hevy.',
  'nav.language': 'English',
  'nav.languageLabel': 'Switch to English',

  'connect.title': 'Un exercice par mouvement, la marque de la machine en étiquette',
  'connect.pitch':
    'Un leg curl d’une marque ne se charge pas comme celui d’une autre, alors vous avez créé un exercice perso par machine. Votre progression est éclatée entre ces copies. Cette appli les retrouve, quelle que soit la façon dont vous avez écrit la marque.',
  'connect.button': 'Se connecter avec Hevy',
  'connect.privacy.title': 'Ce que deviennent vos données',
  'connect.privacy.read':
    'Votre liste d’exercices est lue dans Hevy à l’ouverture de la page. Rien n’est écrit dans votre compte Hevy.',
  'connect.privacy.keep':
    'Nous ne gardons que la connexion à Hevy. Pas d’IA, pas de partage, pas de pub.',
  'connect.privacy.delete':
    'Supprimez tout de cette appli à tout moment ; retirez l’accès dans Hevy sous Profil › Réglages › Apps et plugins IA.',

  'duplicates.title': 'Vos exercices dupliqués par marque',
  'duplicates.custom': '{n} {n|exercice perso|exercices perso}',
  'duplicates.branded': '{n} avec une marque de machine dans le titre',
  'duplicates.groups': '{n|mouvement dupliqué|mouvements dupliqués}',
  'duplicates.brands': 'Marques trouvées',
  'duplicates.variants': '{n} {n|copie|copies}',
  'duplicates.standard': 'Exercice Hevy standard : {title}',
  'duplicates.noStandard': 'Pas d’équivalent standard dans Hevy',
  'duplicates.noBrand': 'sans marque',
  'duplicates.empty': 'Aucun exercice dupliqué par marque : rien à ranger.',
  'duplicates.next':
    'Ouvrez un mouvement pour le voir comme Hevy pourrait le montrer : un seul exercice, la machine choisie dessus. Rien n’est jamais modifié dans votre compte Hevy.',
  'duplicates.loading': 'Lecture de vos exercices dans Hevy…',

  'exercise.proposal':
    'Proposition : cette page d’exercice telle qu’elle pourrait être dans Hevy. Un seul exercice par mouvement, la machine choisie dessus. Vos données, en lecture seule.',
  'exercise.replaces': 'Remplace {n} {n|exercice|exercices} de votre liste Hevy',
  'exercise.machine': 'Machine',
  'exercise.allMachines': 'Toutes les machines',
  'exercise.sessions': 'Séances',
  'exercise.whileLogging': 'Pendant la séance',
  'exercise.set': 'Série',
  'exercise.previous': 'Précédent',
  'exercise.reps': 'Rép.',
  'exercise.previousNote':
    '« Précédent » vient de votre dernière séance sur {machine} ({date}), pas d’une autre machine.',
  'exercise.previousNone':
    'Jamais faite sur {machine} : pas de « Précédent » trompeur repris d’une autre machine.',
  'exercise.history': 'Historique',
  'history.back': 'Tous les mouvements dupliqués',
  'history.open': 'Voir en un seul exercice',
  'history.chartTitle': 'Série la plus lourde de chaque séance',
  'history.chartLabel':
    'Série la plus lourde de chaque séance dans le temps, une ligne par machine',
  'history.chartNote':
    'Une ligne par machine : un kilo sur une marque n’est pas un kilo sur une autre, les lignes se suivent sans se comparer.',
  'history.noWeights': 'Aucune série avec charge sur ces machines.',
  'history.topSet': '{kg} kg × {reps}',
  'history.reps': '{reps} répétitions',
  'history.lastTitle': 'Dernière fois sur chaque machine',
  'history.machine': 'Machine',
  'history.last': 'Dernière fois',
  'history.best': 'Record',
  'history.never': 'Jamais utilisée',
  'history.builtIn': 'Exercice Hevy standard',
  'history.sessions': '{n} {n|séance|séances} au total',
  'history.notFound': 'Ce mouvement n’est plus dupliqué dans vos exercices.',

  'problem.notFound': 'Il n’y a plus rien ici.',
  'problem.offline': 'Pas de connexion. Vérifiez le réseau et réessayez.',
  'problem.hevyBusy': 'Hevy demande de ralentir. Réessayez dans une minute.',
  'problem.hevyDown': 'Hevy n’a pas répondu. Réessayez dans un instant.',
  'problem.ours': 'Un problème est survenu de notre côté. Réessayez.',
  'problem.retry': 'Réessayer',

  'settings.logout': 'Se déconnecter',
  'settings.forget': 'Me déconnecter et supprimer mes données',
  'settings.forgetConfirm': 'Supprimer tout ce que cette appli garde sur vous ?',
};

const DICTIONARIES: Record<Lang, Record<TranslationKey, string>> = { en: EN, fr: FR };

@Injectable({ providedIn: 'root' })
export class I18n {
  readonly lang = signal<Lang>(navigator.language.toLowerCase().startsWith('fr') ? 'fr' : 'en');

  /**
   * The text of `key` with its `{name}` placeholders filled in. `{name|one|other}` picks
   * a word by the number `name`: `one` for 1 in English, under 2 in French.
   */
  t(key: TranslationKey, params: Record<string, string | number> = {}): string {
    return DICTIONARIES[this.lang()][key]
      .replace(/\{(\w+)\|([^|}]*)\|([^}]*)\}/g, (_, name: string, one: string, other: string) =>
        this.isOne(params[name]) ? one : other,
      )
      .replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? ''));
  }

  private isOne(value: string | number | undefined): boolean {
    const n = typeof value === 'number' ? value : Number(value);
    return this.lang() === 'fr' ? Math.abs(n) < 2 : n === 1;
  }

  /** `62,5` in French, `62.5` in English, without useless decimals. */
  number(value: number, maxFractionDigits = 1): string {
    return new Intl.NumberFormat(this.lang(), { maximumFractionDigits: maxFractionDigits }).format(
      value,
    );
  }

  toggle(): void {
    this.lang.update((lang) => (lang === 'en' ? 'fr' : 'en'));
    document.documentElement.lang = this.lang();
  }
}

/** `{{ 'key' | t: { n: 3 } }}`, re-evaluated when the language changes. */
@Pipe({ name: 't', pure: false })
export class TranslatePipe implements PipeTransform {
  private readonly i18n = inject(I18n);

  transform(key: TranslationKey, params?: Record<string, string | number>): string {
    return this.i18n.t(key, params);
  }
}
