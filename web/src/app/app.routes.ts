import { Routes } from '@angular/router';

import { DuplicatesPage } from './features/duplicates/duplicates-page';

export const routes: Routes = [
  { path: '', component: DuplicatesPage },
  { path: '**', redirectTo: '' },
];
