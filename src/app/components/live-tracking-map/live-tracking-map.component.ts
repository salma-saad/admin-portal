import { CommonModule } from '@angular/common';
import { Component, DestroyRef, ElementRef, Input, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { GoogleMapsLoaderService } from '../../services/google-maps-loader.service';
import { TechnicianService } from '../../services/technician.service';
import { OsrmService } from '../../services/osrm.service';

@Component({
	selector: 'app-live-tracking-map',
	standalone: true,
	imports: [CommonModule],
	templateUrl: './live-tracking-map.component.html',
	styles: []
})
export class LiveTrackingMapComponent implements OnInit, OnDestroy {
	@Input() technicianId!: number;
	@Input() technicianName = '';
	@Input() googleMapsApiKey = '';

	@ViewChild('mapContainer', { static: true }) mapContainer!: ElementRef<HTMLDivElement>;

	private map: google.maps.Map | null = null;
	private marker: google.maps.Marker | null = null;
	private routePolyline: google.maps.Polyline | null = null;
	private subscription: any;
	
	// Start and end points for OSRM route calculation
	private readonly startPoint = { lat: 30.0444, lng: 31.2357 }; // Tahrir Square, Downtown Cairo
	private readonly endPoint = { lat: 30.0200, lng: 31.4350 };   // New Cairo - Fifth Settlement
	
	// Will store OSRM route coordinates (real streets)
	private routeCoordinates: Array<{ lat: number; lng: number }> = [];

	constructor(
		private readonly mapsLoader: GoogleMapsLoaderService,
		private readonly technicianService: TechnicianService,
		private readonly osrmService: OsrmService,
		private readonly destroyRef: DestroyRef
	) {}

	async ngOnInit(): Promise<void> {
		await this.mapsLoader.load(this.googleMapsApiKey);
		const center = { lat: this.startPoint.lat, lng: this.startPoint.lng };
		this.map = new google.maps.Map(this.mapContainer.nativeElement, {
			center,
			zoom: 11,
			mapTypeControl: false,
			streetViewControl: false,
			fullscreenControl: false
		});

		console.log('[LiveTrackingMap] Fetching route from backend...');
		
		// Fetch route from backend (ensures frontend and backend use SAME route)
		const port = (window as any).MOCK_SSE_PORT || 4300;
		const routeUrl = `http://localhost:${port}/route`;
		
		try {
			const response = await fetch(routeUrl);
			if (!response.ok) {
				throw new Error('Failed to fetch route from backend');
			}
			
			const routeData = await response.json();
			this.routeCoordinates = routeData.coordinates; // Already in {lat, lng} format
			
			console.log('[LiveTrackingMap] Route fetched from backend:', {
				points: this.routeCoordinates.length,
				start: `${routeData.start.lat}, ${routeData.start.lng}`,
				end: `${routeData.end.lat}, ${routeData.end.lng}`
			});
		} catch (error) {
			console.error('[LiveTrackingMap] Failed to fetch route from backend:', error);
			// Fallback: try OSRM directly
			console.log('[LiveTrackingMap] Trying OSRM directly as fallback...');
			const osrmRoute = await this.osrmService.getRoute(this.startPoint, this.endPoint);
			if (osrmRoute) {
				this.routeCoordinates = osrmRoute.coordinates.map(coord => ({
					lat: coord[1],
					lng: coord[0]
				}));
			} else {
				// Final fallback
				this.routeCoordinates = [this.startPoint, this.endPoint];
			}
		}

		// Draw the route line using backend coordinates (ensures car stays ON line)
		const routePath = this.routeCoordinates.map(p => new google.maps.LatLng(p.lat, p.lng));
		this.routePolyline = new google.maps.Polyline({
			map: this.map,
			path: routePath,
			strokeColor: '#e60000',
			strokeOpacity: 0.9,
			strokeWeight: 5,
			geodesic: false // Don't use geodesic - OSRM already provides real road path
		});

		// Create car icon (SVG path for a simple car shape)
		const carIcon: google.maps.Symbol = {
			path: 'M17.402,0H5.643C2.526,0,0,3.467,0,6.584v34.804c0,3.116,2.526,5.644,5.643,5.644h11.759c3.116,0,5.644-2.527,5.644-5.644 V6.584C23.044,3.467,20.518,0,17.402,0z M22.057,14.188v11.665l-2.729,0.351v-4.806L22.057,14.188z M20.625,10.773 c-1.016,3.9-2.219,8.51-2.219,8.51H4.638l-2.222-8.51C2.417,10.773,11.3,7.755,20.625,10.773z M3.748,21.713v4.492l-2.73-0.349 V14.502L3.748,21.713z M1.018,37.938V27.579l2.73,0.343v8.196L1.018,37.938z M2.575,40.882l2.218-3.336h13.771l2.219,3.336H2.575z M19.328,35.805v-7.872l2.729-0.355v10.048L19.328,35.805z',
			fillColor: '#e60000',
			fillOpacity: 1,
			strokeColor: '#ffffff',
			strokeWeight: 1,
			scale: 0.7,
			anchor: new google.maps.Point(11.5, 23), // Center of the car icon
			rotation: 0
		};

		this.marker = new google.maps.Marker({
			position: center,
			map: this.map,
			title: this.technicianName,
			icon: carIcon
		});

		console.log('[LiveTrackingMap] Map initialized with backend route (real streets)');
		console.log('[LiveTrackingMap] Starting SSE live tracking...');
		
		let previousPos: google.maps.LatLng | null = null;
		
		// Start SSE live tracking - marker moves as SSE sends coordinates
		// SSE will send coordinates from the SAME route we just fetched
		this.subscription = this.technicianService
			.getTechnicianLiveLocation(this.technicianId)
			.subscribe((loc) => {
				console.log('[LiveTrackingMap] SSE location update:', loc);
				if (this.marker && this.map) {
					const nextPos = new google.maps.LatLng(loc.latitude, loc.longitude);
					
					// Calculate heading for arrow direction
					let heading = 0;
					if (previousPos && google.maps.geometry && google.maps.geometry.spherical) {
						heading = google.maps.geometry.spherical.computeHeading(previousPos, nextPos);
					}
					
					const icon = (this.marker.getIcon() as google.maps.Symbol) || undefined;
					if (icon && typeof icon === 'object') {
						icon.rotation = heading;
						this.marker.setIcon(icon);
					}

					// Update marker position (will follow SSE coordinates exactly)
					this.marker.setPosition(nextPos);
					this.map.panTo(nextPos);
					
					previousPos = nextPos;
				}
			});
	}

	ngOnDestroy(): void {
		if (this.subscription) {
			this.subscription.unsubscribe?.();
		}
	}
}


