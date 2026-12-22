import { TestBed } from '@angular/core/testing';

import { I18n } from './i18n';

describe('I18n', () => {
  it('picks the singular or plural form by language', () => {
    const i18n = TestBed.inject(I18n);

    i18n.lang.set('en');
    expect(i18n.t('duplicates.groups', { n: 1 })).toBe('movement duplicated');
    expect(i18n.t('duplicates.groups', { n: 0 })).toBe('movements duplicated');

    i18n.lang.set('fr');
    expect(i18n.t('duplicates.groups', { n: 0 })).toBe('mouvement dupliqué');
    expect(i18n.t('duplicates.groups', { n: 3 })).toBe('mouvements dupliqués');
  });
});
