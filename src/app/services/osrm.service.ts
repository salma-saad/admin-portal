import { Injectable } from '@angular/core';

export interface OSRMRoute {
	coordinates: Array<[number, number]>; // [lng, lat] format
	distance: number; // meters
	duration: number; // seconds
}

@Injectable({ providedIn: 'root' })
export class OsrmService {
	// Use public OSRM server (change to your own server in production)
	private readonly osrmUrl = 'https://router.project-osrm.org/route/v1/driving';

	/**
	 * Get route between two points using OSRM
	 * @param start {lat, lng}
	 * @param end {lat, lng}
	 * @returns Route with real street coordinates
	 */
	async getRoute(
		start: { lat: number; lng: number },
		end: { lat: number; lng: number }
	): Promise<OSRMRoute | null> {
		try {
			// OSRM uses lng,lat order (not lat,lng!)
			const url = `${this.osrmUrl}/${start.lng},${start.lat};${end.lng},${end.lat}?geometries=geojson&overview=full&steps=true`;
			
			console.log('[OsrmService] Fetching route from OSRM:', url);
			
			const response = await fetch(url);
			if (!response.ok) {
				console.error('[OsrmService] OSRM request failed:', response.status);
				return null;
			}
			
			const data = await response.json();
			if (!data.routes || data.routes.length === 0) {
				console.error('[OsrmService] No routes found');
				return null;
			}
			
			const route = data.routes[0];
			const coordinates = route.geometry.coordinates; // [lng, lat] pairs
			
			console.log('[OsrmService] Route fetched:', {
				points: coordinates.length,
				distance: route.distance,
				duration: route.duration
			});
			
			return {
				coordinates,
				distance: route.distance,
				duration: route.duration
			};
		} catch (error) {
			console.error('[OsrmService] Error fetching route:', error);
			return null;
		}
	}

	/**
	 * Get multi-segment route through multiple waypoints
	 * @param waypoints Array of {lat, lng}
	 * @returns Combined route following all waypoints
	 */
	async getMultiSegmentRoute(
		waypoints: Array<{ lat: number; lng: number }>
	): Promise<OSRMRoute | null> {
		try {
			// Build OSRM waypoints string: lng,lat;lng,lat;...
			const waypointsStr = waypoints
				.map(p => `${p.lng},${p.lat}`)
				.join(';');
			
			const url = `${this.osrmUrl}/${waypointsStr}?geometries=geojson&overview=full&steps=true`;
			
			console.log('[OsrmService] Fetching multi-segment route from OSRM');
			
			const response = await fetch(url);
			if (!response.ok) {
				console.error('[OsrmService] OSRM request failed:', response.status);
				return null;
			}
			
			const data = await response.json();
			if (!data.routes || data.routes.length === 0) {
				console.error('[OsrmService] No routes found');
				return null;
			}
			
			const route = data.routes[0];
			const coordinates = route.geometry.coordinates;
			
			console.log('[OsrmService] Multi-segment route fetched:', {
				points: coordinates.length,
				distance: route.distance,
				duration: route.duration
			});
			
			return {
				coordinates,
				distance: route.distance,
				duration: route.duration
			};
		} catch (error) {
			console.error('[OsrmService] Error fetching multi-segment route:', error);
			return null;
		}
	}
}

