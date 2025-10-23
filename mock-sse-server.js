const http = require('http');
const https = require('https');

const PORT = process.env.MOCK_SSE_PORT ? Number(process.env.MOCK_SSE_PORT) : 4300;

function sseHeaders() {
	return {
		'Content-Type': 'text/event-stream',
		'Cache-Control': 'no-cache, no-transform',
		'Connection': 'keep-alive',
		'Access-Control-Allow-Origin': '*'
	};
}

function writeEvent(res, data) {
	res.write(`data: ${JSON.stringify(data)}\n\n`);
}

// Interpolate points between two coordinates for smooth movement
function interpolatePoints(start, end, steps) {
	const points = [];
	for (let i = 0; i <= steps; i++) {
		const ratio = i / steps;
		points.push({
			lat: start.lat + (end.lat - start.lat) * ratio,
			lng: start.lng + (end.lng - start.lng) * ratio
		});
	}
	return points;
}

// Fetch real route from OSRM
function fetchOSRMRoute(startLat, startLng, endLat, endLng) {
	return new Promise((resolve, reject) => {
		const url = `https://router.project-osrm.org/route/v1/driving/${startLng},${startLat};${endLng},${endLat}?geometries=geojson&overview=full&steps=true`;
		
		console.log('[SSE] Fetching route from OSRM...');
		
		https.get(url, (res) => {
			let data = '';
			res.on('data', chunk => data += chunk);
			res.on('end', () => {
				try {
					const json = JSON.parse(data);
					if (json.routes && json.routes.length > 0) {
						const coordinates = json.routes[0].geometry.coordinates;
						// Convert [lng, lat] to {lat, lng}
						const route = coordinates.map(coord => ({
							lat: coord[1],
							lng: coord[0]
						}));
						console.log('[SSE] OSRM route fetched:', {
							points: route.length,
							distance: `${(json.routes[0].distance / 1000).toFixed(1)} km`,
							duration: `${(json.routes[0].duration / 60).toFixed(0)} min`
						});
						resolve(route);
					} else {
						reject(new Error('No routes found'));
					}
				} catch (e) {
					reject(e);
				}
			});
		}).on('error', reject);
	});
}

// Cache the route so both /route and /sse use the SAME route
let cachedRoute = null;

// Generate detailed route using OSRM (real streets!)
async function generateDetailedRoute() {
	// Return cached route if available
	if (cachedRoute) {
		console.log('[SSE] Using cached route:', cachedRoute.length, 'points');
		return cachedRoute;
	}
	
	const startPoint = { lat: 30.0444, lng: 31.2357 }; // Tahrir Square, Downtown Cairo
	const endPoint = { lat: 30.0200, lng: 31.4350 };   // New Cairo - Fifth Settlement
	
	try {
		// Fetch real street route from OSRM
		const osrmRoute = await fetchOSRMRoute(
			startPoint.lat, startPoint.lng,
			endPoint.lat, endPoint.lng
		);
		
		// Don't interpolate too much - use OSRM points directly with minimal interpolation
		// This makes movement faster and more visible
		const detailedRoute = [];
		const interpolationSteps = 0; // No extra interpolation - use OSRM points as-is
		
		if (interpolationSteps > 0) {
			for (let i = 0; i < osrmRoute.length - 1; i++) {
				const segmentPoints = interpolatePoints(
					osrmRoute[i],
					osrmRoute[i + 1],
					interpolationSteps
				);
				detailedRoute.push(...segmentPoints);
			}
			detailedRoute.push(osrmRoute[osrmRoute.length - 1]);
		} else {
			// Use OSRM points directly for faster, more visible movement
			detailedRoute.push(...osrmRoute);
		}
		
		console.log('[SSE] Detailed route generated:', {
			osrmPoints: osrmRoute.length,
			totalPoints: detailedRoute.length
		});
		
		// Cache the route
		cachedRoute = detailedRoute;
		
		return detailedRoute;
	} catch (error) {
		console.error('[SSE] Failed to fetch OSRM route:', error.message);
		console.log('[SSE] Using fallback route');
		
		// Fallback: manual waypoints if OSRM fails
		const fallbackWaypoints = [
			{ lat: 30.0444, lng: 31.2357 }, // Start: Tahrir Square
			{ lat: 30.0465, lng: 31.2420 },
			{ lat: 30.0520, lng: 31.2510 },
			{ lat: 30.0580, lng: 31.2620 },
			{ lat: 30.0640, lng: 31.2750 },
			{ lat: 30.0700, lng: 31.2900 },
			{ lat: 30.0750, lng: 31.3050 },
			{ lat: 30.0720, lng: 31.3200 },
			{ lat: 30.0680, lng: 31.3350 },
			{ lat: 30.0600, lng: 31.3500 },
			{ lat: 30.0520, lng: 31.3650 },
			{ lat: 30.0450, lng: 31.3800 },
			{ lat: 30.0380, lng: 31.3950 },
			{ lat: 30.0310, lng: 31.4100 },
			{ lat: 30.0250, lng: 31.4250 },
			{ lat: 30.0200, lng: 31.4350 }  // End: New Cairo
		];
		
		const detailedRoute = [];
		for (let i = 0; i < fallbackWaypoints.length - 1; i++) {
			const segmentPoints = interpolatePoints(
				fallbackWaypoints[i],
				fallbackWaypoints[i + 1],
				20
			);
			detailedRoute.push(...segmentPoints);
		}
		detailedRoute.push(fallbackWaypoints[fallbackWaypoints.length - 1]);
		
		// Cache fallback route too
		cachedRoute = detailedRoute;
		
		return detailedRoute;
	}
}

const server = http.createServer(async (req, res) => {
	const url = new URL(req.url || '/', `http://${req.headers.host}`);
	
	// Handle CORS preflight (OPTIONS) requests
	if (req.method === 'OPTIONS') {
		res.setHeader('Access-Control-Allow-Origin', '*');
		res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
		res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
		res.statusCode = 204;
		res.end();
		return;
	}
	
	// New endpoint: Get route data (to share with frontend)
	if (url.pathname === '/route') {
		res.setHeader('Content-Type', 'application/json');
		res.setHeader('Access-Control-Allow-Origin', '*');
		res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
		res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
		
		const startPoint = { lat: 30.0444, lng: 31.2357 };
		const endPoint = { lat: 30.0200, lng: 31.4350 };
		
		try {
			// Generate route (will use cache if available)
			await generateDetailedRoute();
			
			console.log(`[ROUTE] Returning cached route: ${cachedRoute.length} points`);
			
			// Return the cached detailed route to frontend
			res.write(JSON.stringify({
				coordinates: cachedRoute,  // Return the SAME route SSE will use
				start: startPoint,
				end: endPoint
			}));
			res.end();
		} catch (error) {
			console.error('[ROUTE] Error:', error.message);
			res.statusCode = 500;
			res.end(JSON.stringify({ error: 'Failed to fetch route' }));
		}
		return;
	}
	
	if (url.pathname === '/sse') {
		Object.entries(sseHeaders()).forEach(([k, v]) => res.setHeader(k, v));
		res.write(': connected\n\n');
		const techId = Number(url.searchParams.get('techId') || '0');
		
		// Use cached route (already generated by /route endpoint)
		const routePoints = await generateDetailedRoute();
		console.log(`[SSE] Using route with ${routePoints.length} points for techId ${techId}`);
		
		let currentIndex = 0;
		
		// Send first point immediately
		console.log(`[SSE] Sending point ${currentIndex}: ${routePoints[currentIndex].lat}, ${routePoints[currentIndex].lng}`);
		writeEvent(res, { 
			latitude: routePoints[currentIndex].lat, 
			longitude: routePoints[currentIndex].lng, 
			timestamp: new Date().toISOString() 
		});
		
		const interval = setInterval(() => {
			currentIndex++;
			if (currentIndex >= routePoints.length) {
				// Loop back to start
				currentIndex = 0;
				console.log(`[SSE] Route completed for techId ${techId}, restarting...`);
			}
			const point = routePoints[currentIndex];
			
			console.log(`[SSE] Sending point ${currentIndex}/${routePoints.length}: ${point.lat.toFixed(6)}, ${point.lng.toFixed(6)}`);
			
			writeEvent(res, { 
				latitude: point.lat, 
				longitude: point.lng, 
				timestamp: new Date().toISOString() 
			});
		}, 500); // Send update every 0.5 seconds for faster, more visible movement
		
		req.on('close', () => {
			console.log(`[SSE] Client disconnected for techId ${techId}`);
			clearInterval(interval);
			res.end();
		});
		return;
	}
	res.statusCode = 200;
	res.setHeader('Content-Type', 'text/plain');
	res.end('Mock SSE server. Use /sse?techId=ID');
});

server.listen(PORT, () => {
	console.log(`Mock SSE server listening on http://localhost:${PORT}`);
	console.log(`Cache cleared. Route will be generated on first request.`);
	// Clear cache on server start to pick up any code changes
	cachedRoute = null;
});


