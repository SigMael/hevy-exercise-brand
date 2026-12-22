import { Routes } from '@angular/router';

import { DuplicatesPage } from './features/duplicates/duplicates-page';
import { HistoryPage } from './features/history/history-page';

export const routes: Routes = [
  { path: '', component: DuplicatesPage },
  { path: 'groups/:key', component: HistoryPage },
  { path: '**', redirectTo: '' },
];
