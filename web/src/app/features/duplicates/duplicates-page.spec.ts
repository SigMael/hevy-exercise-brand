import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { I18n } from '../../core/i18n';
import { Duplicates } from '../../core/models';
import { DuplicatesPage } from './duplicates-page';

describe('DuplicatesPage', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    TestBed.inject(I18n).lang.set('en');
  });

  async function show(respond: (http: HttpTestingController) => void) {
    const fixture = TestBed.createComponent(DuplicatesPage);
    // Starts the request; waiting for stability would wait for its response.
    TestBed.tick();
    respond(TestBed.inject(HttpTestingController));
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('offers to connect Hevy when no account is connected', async () => {
    const page = await show((http) =>
      http
        .expectOne('api/duplicates')
        .flush({ error: 'not_connected' }, { status: 401, statusText: 'Unauthorized' }),
    );

    expect(page.querySelector('app-connect a.primary')?.getAttribute('href')).toBe('auth/login');
  });

  it('lists each duplicated movement with its brands', async () => {
    const duplicates: Duplicates = {
      custom_exercises: 5,
      branded_exercises: 2,
      brands: [{ id: 'nautilus', name: 'Nautilus', exercises: 2 }],
      groups: [
        {
          key: 'chest press',
          base: 'Chest Press',
          standard: {
            template_id: '7EB3F7C3',
            title: 'Chest Press (Machine)',
            thumbnail_url: null,
          },
          variants: [
            {
              template_id: 'c-1',
              title: 'Chest Press (Nautilus)',
              brand: { brand_id: 'nautilus', brand_name: 'Nautilus', line: null, chosen: false },
              chosen: false,
            },
          ],
        },
      ],
      colors: { nautilus: 2 },
      known: [{ id: 'nautilus', name: 'Nautilus' }],
    };
    const page = await show((http) => http.expectOne('api/duplicates').flush(duplicates));

    expect(page.querySelector('.hero-label')?.textContent).toBe('movement duplicated');
    expect(page.querySelector('app-group-card h2')?.textContent).toBe('Chest Press');
    expect(page.querySelector('app-group-card .note')?.textContent).toContain(
      'Hevy has a built-in one',
    );
    expect(page.querySelector('app-group-card app-brand-tag')?.textContent).toContain('Nautilus');
  });

  it('says what went wrong when Hevy is down, with a way to retry', async () => {
    const page = await show((http) =>
      http
        .expectOne('api/duplicates')
        .flush({ error: 'hevy_unavailable' }, { status: 502, statusText: 'Bad Gateway' }),
    );

    expect(page.querySelector('[role=alert]')?.textContent).toContain('Hevy did not answer');
  });
});
