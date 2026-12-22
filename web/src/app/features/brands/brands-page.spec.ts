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
  unbranded: [{ template_id: 'c-4', title: 'Cable Fly', chosen: false, line: null }],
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
    return fixture.nativeElement as HTMLElement;
  }

  it('creates a suggested brand in one tap', async () => {
    const page = await show();
    const create = [...page.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Create “Eleiko”'),
    )!;

    create.click();

    const request = http.expectOne('api/brands');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ name: 'Eleiko', template_ids: [] });
  });

  it('recolours a brand', async () => {
    const page = await show();
    const colors = page.querySelectorAll<HTMLButtonElement>('.colors button');
    expect(colors[2].getAttribute('aria-checked')).toBe('true');

    colors[5].click();

    const request = http.expectOne('api/brands/matrix');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ color: 5 });
  });
});
