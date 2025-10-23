import { Routes } from '@angular/router';
import { TechnicianDashboardComponent } from './components/technician-dashboard/technician-dashboard.component';
import { LiveTrackingMapPageComponent } from './pages/live-tracking-map-page/live-tracking-map-page.component';

export const routes: Routes = [
	{ path: '', pathMatch: 'full', component: TechnicianDashboardComponent },
	{ path: 'track/:id', component: LiveTrackingMapPageComponent }
];
