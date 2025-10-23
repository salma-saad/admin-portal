import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

export interface Technician {
	id: number;
	name: string;
	status: 'Online' | 'Offline';
}

export interface TechnicianLocation {
	latitude: number;
	longitude: number;
	timestamp: string;
}

@Injectable({ providedIn: 'root' })
export class TechnicianService {
	private readonly technicians: Technician[] = [
		{ id: 1, name: 'Ahmed Ali', status: 'Online' },
		{ id: 2, name: 'Sara Mohamed', status: 'Online' },
		{ id: 3, name: 'Omar Fathy', status: 'Offline' }
	];

	getTechnicians(): Technician[] {
		return this.technicians;
	}

	getTechnicianLiveLocation(techId: number): Observable<TechnicianLocation> {
		// Check if we should use real backend API or mock
		const useRealBackend = typeof window !== 'undefined' && !!(window as any).USE_REAL_BACKEND;
		
		if (useRealBackend) {
			// TODO: Replace with real backend API when ready
			// return this.http.get<TechnicianLocation>(`/api/technicians/${techId}/location`);
			console.log('[TechnicianService] Real backend not implemented yet, falling back to mock');
		}
		
		// Use SSE (mock or real)
		const useSse = typeof window !== 'undefined' && !!(window as any).USE_SSE;
		if (useSse) {
			return new Observable(observer => {
				// TODO: Change this URL to real backend when ready
				const port = (window as any).MOCK_SSE_PORT || 4300;
				const url = `http://localhost:${port}/sse?techId=${encodeURIComponent(String(techId))}`;
				console.log('[TechnicianService] Using SSE', { techId, url });
				
				const eventSource = new EventSource(url);
				eventSource.onmessage = (event) => {
					try {
						const data = JSON.parse(event.data);
						console.log('[TechnicianService] SSE message', data);
						observer.next(data as TechnicianLocation);
					} catch (e) {
						console.error('[TechnicianService] Error parsing SSE data:', e);
					}
				};
				eventSource.onerror = (error) => {
					console.error('[TechnicianService] SSE error:', error);
					// keep trying; if server closes, EventSource will retry
				};
				return () => {
					console.log('[TechnicianService] Closing SSE connection');
					eventSource.close();
				};
			});
		}
		
		// fallback: local random-walk mock
		return new Observable(observer => {
			console.log('[TechnicianService] Using local random-walk mock', { techId });
			let lat = 30.0444;
			let lng = 31.2357;
			const interval = setInterval(() => {
				// Larger step and slower interval for clearer route line
				lat += (Math.random() - 0.5) * 0.01;
				lng += (Math.random() - 0.5) * 0.01;
				observer.next({ latitude: lat, longitude: lng, timestamp: new Date().toISOString() });
			}, 3000);
			return () => clearInterval(interval);
		});
	}
}


