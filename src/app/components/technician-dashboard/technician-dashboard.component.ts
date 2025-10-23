import { CommonModule } from '@angular/common';
import { Component, signal } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { Technician, TechnicianService } from '../../services/technician.service';

@Component({
	selector: 'app-technician-dashboard',
	standalone: true,
  imports: [CommonModule, RouterModule],
	template: `
		<div class="p-6">
			<h1 class="text-2xl font-bold mb-4">Technician Dashboard</h1>
			<div class="overflow-x-auto bg-white shadow rounded-lg">
				<table class="min-w-full divide-y divide-gray-200">
					<thead class="bg-gray-50">
						<tr>
							<th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ID</th>
							<th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
							<th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
							<th class="px-4 py-3"></th>
						</tr>
					</thead>
					<tbody class="bg-white divide-y divide-gray-200">
						<tr *ngFor="let tech of technicians">
							<td class="px-4 py-3">{{ tech.id }}</td>
							<td class="px-4 py-3">{{ tech.name }}</td>
							<td class="px-4 py-3">
								<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
								      [class]="tech.status === 'Online' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'">
									{{ tech.status }}
								</span>
							</td>
							<td class="px-4 py-3 text-right">
								<button class="px-3 py-1.5 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
								        [disabled]="tech.status !== 'Online'"
								        (click)="openLiveTrack(tech)">Live Track</button>
							</td>
						</tr>
					</tbody>
				</table>
			</div>

			<!-- Full-page navigation; modal removed -->
		</div>
	`,
	styles: []
})
export class TechnicianDashboardComponent {
	technicians: Technician[] = [];
	isMapOpen = signal(false);
	selectedTech = signal<Technician | null>(null);
	// TODO: replace with env or config
	googleMapsApiKey = (window as any)["GOOGLE_MAPS_API_KEY"] ?? '';

	constructor(private readonly technicianService: TechnicianService, private readonly router: Router) {
		this.technicians = this.technicianService.getTechnicians();
	}

	openLiveTrack(tech: Technician): void {
		const tree = this.router.createUrlTree(['/track', tech.id], { queryParams: { name: tech.name } });
		const url = this.router.serializeUrl(tree);
		const absolute = `${window.location.origin}${url}`;
		window.open(absolute, '_blank');
	}
}


