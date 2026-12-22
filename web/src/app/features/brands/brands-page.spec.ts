import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { I18n } from '../../core/i18n';
import { Brands } from '../../core/models';
import { BrandsPage } from './brands-page';

const BRANDS: Brands = {
  brands: [
    {
      id: 'matrix',
      name: 'Matrix',
      color: 2,
      custom: false,
      aliases: [],
      exercises: [{ template_id: 'c-1', title: 'Leg Curl (Matrix)', chosen: false, line: null }],
    },
  ],
  known: [{ id: 'matrix', name: 'Matrix' }],
  suggestions: [
    {
      name: 'Eleiko',
      exercises: [
        { template_id: 'c-2', title: 'Leg Press (Eleiko)', chosen: false, line: null },
        { template_id: 'c-3', title: 'Hack Squat eleiko', chosen: false, line: null },
      ],
    },
  ],
  unbranded: [
    { template_id: 'c-4', title: 'Cable Fly', chosen: false, line: null },
    { template_id: 'c-5', title: 'Pec Deck', chosen: false, line: null },
  ],
};

describe('BrandsPage', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    TestBed.inject(I18n).lang.set('en');
    http = TestBed.inject(HttpTestingController);
  });

  async function show() {
    const fixture = TestBed.createComponent(BrandsPage);
    TestBed.tick();
    http.expectOne('api/brands').flush(BRANDS);
    await fixture.whenStable();
    return { fixture, page: fixture.nativeElement as HTMLElement };
  }

  function button(page: HTMLElement, text: string): HTMLButtonElement {
    return [...page.querySelectorAll('button')].find((b) => b.textContent?.includes(text))!;
  }

  it('creates a suggested brand in one tap', async () => {
    const { page } = await show();

    button(page, 'Create').click();

    const request = http.expectOne('api/brands');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ name: 'Eleiko', template_ids: [] });
  });

  it('recolours a brand from its sheet, before the server answers', async () => {
    const { fixture, page } = await show();
    button(page, 'Matrix').click();
    await fixture.whenStable();

    page.querySelectorAll<HTMLButtonElement>('.colors button')[5].click();
    await fixture.whenStable();

    const request = http.expectOne('api/brands/matrix');
    expect(request.request.body).toEqual({ color: 5 });
    const checked = page.querySelector('.colors [aria-checked=true]');
    expect(checked?.getAttribute('aria-label')).toBe('Colour 6');
  });

  it('gives a brand to an exercise from the picker', async () => {
    const { fixture, page } = await show();
    button(page, 'Cable Fly').click();
    await fixture.whenStable();

    const chip = [...page.querySelectorAll<HTMLButtonElement>('app-brand-picker .chip')].find((b) =>
      b.textContent?.includes('Matrix'),
    )!;
    chip.click();
    await fixture.whenStable();

    const request = http.expectOne('api/exercises/c-4/brand');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ brand_id: 'matrix' });
    expect(page.textContent).not.toContain('Cable Fly');
  });

  it('gives one brand to a selection of exercises', async () => {
    const { fixture, page } = await show();
    button(page, 'Select').click();
    await fixture.whenStable();
    button(page, 'Cable Fly').click();
    button(page, 'Pec Deck').click();
    await fixture.whenStable();
    expect(page.textContent).toContain('2 exercises selected');

    button(page, 'Give a brand').click();
    await fixture.whenStable();
    [...page.querySelectorAll<HTMLButtonElement>('app-brand-picker .chip')]
      .find((b) => b.textContent?.includes('Matrix'))!
      .click();

    expect(http.match((r) => r.url.startsWith('api/exercises/')).length).toBe(2);
  });
});
