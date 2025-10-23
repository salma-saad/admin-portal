import { Injectable } from '@angular/core';

declare global {
	interface Window { google?: any }
}

@Injectable({ providedIn: 'root' })
export class GoogleMapsLoaderService {
	private loadingPromise: Promise<void> | null = null;

	load(apiKey: string): Promise<void> {
		if (window.google && window.google.maps) {
			return Promise.resolve();
		}
		if (this.loadingPromise) {
			return this.loadingPromise;
		}
		this.loadingPromise = new Promise<void>((resolve, reject) => {
			const script = document.createElement('script');
			// Include geometry library for heading calculations
			script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=geometry`;
			script.async = true;
			script.defer = true;
			script.onload = () => resolve();
			script.onerror = () => reject(new Error('Failed to load Google Maps script'));
			document.head.appendChild(script);
		});
		return this.loadingPromise;
	}
}


