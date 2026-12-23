import { Injectable, Pipe, PipeTransform, inject, signal } from '@angular/core';

export type Lang = 'en' | 'fr';

const EN = {
  'app.name': 'Exercise Brand for Hevy',
  'app.independent': 'Independent companion app, not affiliated with or endorsed by Hevy.',
  'nav.languageLabel': 'Passer en français',

  'connect.title': 'One exercise per movement, the machine brand as a tag',
  'connect.pitch':
    'A leg curl on one brand does not load like a leg curl on another, so you made one custom exercise per machine. Your progression is now split across copies. This app finds them, whatever the way you wrote the brand.',
  'connect.button': 'Connect with Hevy',
  'connect.privacy.title': 'What happens with your data',
  'connect.privacy.read':
    'Your exercise list is read from Hevy when you open the page. Nothing is written to your Hevy account.',
  'connect.privacy.keep':
    'We keep only the sign-in to Hevy and what you set up here: brands, colours, machine setups, sets done on one side (by id, never a workout’s content). No AI, no sharing, no ads.',
  'connect.privacy.delete':
    'Delete everything from this app at any time; revoke access in Hevy under Profile › Settings › Apps and AI plugins.',

  'duplicates.title': 'Your exercises duplicated per brand',
  'duplicates.custom': '{n} custom {n|exercise|exercises}',
  'duplicates.branded': '{n} with a machine brand in the title',
  'duplicates.groups': '{n|movement|movements} duplicated',
  'duplicates.brands': 'Brands found',
  'duplicates.variants': '{n} {n|copy|copies}',
  'duplicates.noStandard': 'No built-in Hevy equivalent',
  'duplicates.noBrand': 'no brand',
  'duplicates.empty': 'No exercise duplicated per brand: nothing to tidy up.',
  'duplicates.next': 'Tap a brand to change it, a movement to see it as one exercise.',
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

  'nav.brands': 'My brands',
  'brands.title': 'Your machine brands',
  'brands.intro':
    'Each brand keeps its colour everywhere. Kept by this app only: nothing is written to Hevy.',
  'brands.inExercises': 'in {n} {n|exercise|exercises}',
  'brands.exercises': '{n} {n|exercise|exercises}',
  'brands.delete': 'Delete this brand',
  'brands.color': 'Colour of {name}',
  'brands.colorN': 'Colour {n}',
  'brands.aliases': 'Other ways you write it',
  'brands.aliasesHint': 'Comma separated, e.g. TG, Techno',
  'brands.byYou': '(set by you)',
  'brands.unbranded': 'Exercises without a brand ({n})',
  'brands.unbrandedNote': 'Tap one to give it a brand; hold one to select several.',
  'brands.filter': 'Filter exercises',
  'brands.allBranded': 'Every custom exercise has a brand.',
  'brands.fromTitle': 'As the title says',
  'brands.noBrand': 'No brand',
  'brands.alreadyKnown': 'This brand already exists: {name}. Add the spelling to it instead.',
  'brands.invalid': 'A name of 1 to 40 characters, please.',

  'nav.movements': 'Movements',
  'nav.tabs': 'Sections',
  'duplicates.hasStandard': 'Hevy has a built-in one',
  'brands.suggestion': 'Brand to create?',
  'brands.createShort': 'Create',
  'brands.yours': 'Your brands',
  'brands.none': 'No brand yet.',
  'brands.tick': 'Tick {title}',
  'brands.give': 'Give a brand',
  'brands.colorTitle': 'Colour',
  'brands.its': 'Its exercises',
  'brands.change': 'Change',
  'picker.title': 'Machine brand',
  'picker.search': 'Search or create a brand',
  'picker.yours': 'Your brands',
  'picker.others': 'Other brands',
  'picker.create': 'Create “{name}”',
  'picker.change': 'Change the brand of {title}',
  'toast.notSaved': 'Not saved. Check your connection and try again.',
  'mode.label': 'Sides',
  'mode.bilateral': 'Both sides',
  'mode.unilateral': 'One side',
  'mode.noneYet':
    'No set marked as done on one side yet. Hevy does not record it: mark the sets of a session in the history below, with “Sides”.',
  'sides.title': 'How were the sets done?',
  'sides.mark': 'Sides',
  'sides.setLabel': 'Set {n}',
  'sides.both': '2 sides',
  'sides.each': '1 side',
  'sides.left': 'Left',
  'sides.right': 'Right',
  'sides.short.each': '1 side',
  'sides.short.left': 'L',
  'sides.short.right': 'R',
  'sides.allEach': 'All one side at a time',
  'sides.alternate': 'Left, right, left…',
  'sides.allBoth': 'All on both sides',
  'sides.balance': 'Left and right, {date}',
  'setup.title': 'Machine setup',
  'setup.add': 'Note the setup',
  'setup.edit': 'Edit',
  'setup.none':
    'Seat, back rest, pads: note how {machine} is set for you, to find it again next time.',
  'setup.label': 'Setting',
  'setup.value': 'Value',
  'setup.valueOf': 'Value of {label}',
  'setup.remove': 'Remove {label}',
  'setup.other': 'Other',
  'setup.save': 'Save',
  'setup.common.seat': 'Seat',
  'setup.common.backRest': 'Back rest',
  'setup.common.pad': 'Pad',
  'setup.common.grip': 'Grip',
  'setup.common.stop': 'Range stop',
  'setup.common.pulley': 'Pulley height',
  'brands.ignore': 'Not a brand',
  'brands.ignored': '“{name}” will not be suggested again',
  'brands.deleted': '{name} deleted',
  'brands.select': 'Select',
  'brands.cancelSelection': 'Cancel',
  'brands.selection': 'Selection',
  'brands.selected': '{n} {n|exercise|exercises} selected',
  'brands.giveTo': 'Give a brand',
  'toast.undo': 'Undo',
  'toast.brandChanged': 'Brand changed',
  'toast.brandsChanged': '{n} brands changed',
};

export type TranslationKey = keyof typeof EN;

const FR: Record<TranslationKey, string> = {
  'app.name': 'Exercise Brand pour Hevy',
  'app.independent': 'Application indépendante, ni affiliée à Hevy ni approuvée par Hevy.',
  'nav.languageLabel': 'Switch to English',

  'connect.title': 'Un exercice par mouvement, la marque de la machine en étiquette',
  'connect.pitch':
    'Un leg curl d’une marque ne se charge pas comme celui d’une autre, alors vous avez créé un exercice perso par machine. Votre progression est éclatée entre ces copies. Cette appli les retrouve, quelle que soit la façon dont vous avez écrit la marque.',
  'connect.button': 'Se connecter avec Hevy',
  'connect.privacy.title': 'Ce que deviennent vos données',
  'connect.privacy.read':
    'Votre liste d’exercices est lue dans Hevy à l’ouverture de la page. Rien n’est écrit dans votre compte Hevy.',
  'connect.privacy.keep':
    'Nous ne gardons que la connexion à Hevy et ce que vous réglez ici : marques, couleurs, réglages des machines, séries faites en unilatéral (par identifiant, jamais le contenu d’une séance). Pas d’IA, pas de partage, pas de pub.',
  'connect.privacy.delete':
    'Supprimez tout de cette appli à tout moment ; retirez l’accès dans Hevy sous Profil › Réglages › Apps et plugins IA.',

  'duplicates.title': 'Vos exercices dupliqués par marque',
  'duplicates.custom': '{n} {n|exercice perso|exercices perso}',
  'duplicates.branded': '{n} avec une marque de machine dans le titre',
  'duplicates.groups': '{n|mouvement dupliqué|mouvements dupliqués}',
  'duplicates.brands': 'Marques trouvées',
  'duplicates.variants': '{n} {n|copie|copies}',
  'duplicates.noStandard': 'Pas d’équivalent standard dans Hevy',
  'duplicates.noBrand': 'sans marque',
  'duplicates.empty': 'Aucun exercice dupliqué par marque : rien à ranger.',
  'duplicates.next':
    'Touchez une marque pour la changer, un mouvement pour le voir en un seul exercice.',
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

  'nav.brands': 'Mes marques',
  'brands.title': 'Vos marques de machines',
  'brands.intro':
    'Chaque marque garde sa couleur partout. Gardé par cette appli seulement : rien n’est écrit dans Hevy.',
  'brands.inExercises': 'dans {n} {n|exercice|exercices}',
  'brands.exercises': '{n} {n|exercice|exercices}',
  'brands.delete': 'Supprimer cette marque',
  'brands.color': 'Couleur de {name}',
  'brands.colorN': 'Couleur {n}',
  'brands.aliases': 'Autres façons de l’écrire',
  'brands.aliasesHint': 'Séparées par des virgules, ex. TG, Techno',
  'brands.byYou': '(choisi par vous)',
  'brands.unbranded': 'Exercices sans marque ({n})',
  'brands.unbrandedNote':
    'Touchez-en un pour lui donner une marque ; appui long pour en sélectionner plusieurs.',
  'brands.filter': 'Filtrer les exercices',
  'brands.allBranded': 'Tous vos exercices perso ont une marque.',
  'brands.fromTitle': 'Selon le titre',
  'brands.noBrand': 'Sans marque',
  'brands.alreadyKnown': 'Cette marque existe déjà : {name}. Ajoutez-lui plutôt cette écriture.',
  'brands.invalid': 'Un nom de 1 à 40 caractères, s’il vous plaît.',

  'nav.movements': 'Mouvements',
  'nav.tabs': 'Rubriques',
  'duplicates.hasStandard': 'existe dans Hevy',
  'brands.suggestion': 'Marque à créer ?',
  'brands.createShort': 'Créer',
  'brands.yours': 'Vos marques',
  'brands.none': 'Aucune marque pour l’instant.',
  'brands.tick': 'Cocher {title}',
  'brands.give': 'Choisir',
  'brands.colorTitle': 'Couleur',
  'brands.its': 'Ses exercices',
  'brands.change': 'Changer',
  'picker.title': 'Marque de la machine',
  'picker.search': 'Chercher ou créer une marque',
  'picker.yours': 'Vos marques',
  'picker.others': 'Autres marques',
  'picker.create': 'Créer « {name} »',
  'picker.change': 'Changer la marque de {title}',
  'toast.notSaved': 'Pas enregistré. Vérifiez la connexion et réessayez.',
  'mode.label': 'Côtés',
  'mode.bilateral': 'Bilatéral',
  'mode.unilateral': 'Unilatéral',
  'mode.noneYet':
    'Aucune série marquée en unilatéral pour l’instant. Hevy ne l’enregistre pas : marquez les séries d’une séance dans l’historique ci-dessous, avec « Côtés ».',
  'sides.title': 'Comment ont été faites les séries ?',
  'sides.mark': 'Côtés',
  'sides.setLabel': 'Série {n}',
  'sides.both': '2 côtés',
  'sides.each': '1 côté',
  'sides.left': 'Gauche',
  'sides.right': 'Droite',
  'sides.short.each': '1 côté',
  'sides.short.left': 'G',
  'sides.short.right': 'D',
  'sides.allEach': 'Tout en 1 côté',
  'sides.alternate': 'Gauche, droite, gauche…',
  'sides.allBoth': 'Tout en 2 côtés',
  'sides.balance': 'Gauche et droite, {date}',
  'setup.title': 'Réglages de la machine',
  'setup.add': 'Noter les réglages',
  'setup.edit': 'Modifier',
  'setup.none':
    'Siège, dossier, boudins : notez comment {machine} est réglée pour vous, pour la retrouver la prochaine fois.',
  'setup.label': 'Réglage',
  'setup.value': 'Valeur',
  'setup.valueOf': 'Valeur de {label}',
  'setup.remove': 'Retirer {label}',
  'setup.other': 'Autre',
  'setup.save': 'Enregistrer',
  'setup.common.seat': 'Siège',
  'setup.common.backRest': 'Dossier',
  'setup.common.pad': 'Boudin',
  'setup.common.grip': 'Prise',
  'setup.common.stop': 'Butée',
  'setup.common.pulley': 'Hauteur poulie',
  'brands.ignore': 'Pas une marque',
  'brands.ignored': '« {name} » ne sera plus proposé',
  'brands.deleted': '{name} supprimée',
  'brands.select': 'Sélectionner',
  'brands.cancelSelection': 'Annuler',
  'brands.selection': 'Sélection',
  'brands.selected': '{n} {n|exercice sélectionné|exercices sélectionnés}',
  'brands.giveTo': 'Choisir la marque',
  'toast.undo': 'Annuler',
  'toast.brandChanged': 'Marque changée',
  'toast.brandsChanged': '{n} marques changées',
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
