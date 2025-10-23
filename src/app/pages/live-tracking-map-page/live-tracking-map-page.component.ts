import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { LiveTrackingMapComponent } from '../../components/live-tracking-map/live-tracking-map.component';
import { map } from 'rxjs';

@Component({
	selector: 'app-live-tracking-map-page',
	standalone: true,
	imports: [CommonModule, RouterModule, LiveTrackingMapComponent],
	templateUrl: './live-tracking-map-page.component.html',
	styles: []
})
export class LiveTrackingMapPageComponent implements OnInit {
	technicianId = 0;
	technicianName = '';
	googleMapsApiKey = (window as any)["GOOGLE_MAPS_API_KEY"] ?? '';

	constructor(private readonly route: ActivatedRoute) {}

	ngOnInit(): void {
		this.route.paramMap
			.pipe(map(params => ({ id: Number(params.get('id')), name: params.get('name') ?? '' })))
			.subscribe(v => {
				this.technicianId = v.id;
				this.technicianName = v.name;
			});
	}

	// no-op; back link is in the template
}


