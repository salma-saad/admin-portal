# TechnicianAdminPortal

This Angular 19 standalone POC demonstrates a Technician Admin Portal with a dashboard list and a live Google Maps tracker driven by a mock SSE (RxJS Observable) stream.

## Development server

1) Install deps

```bash
npm install
```

2) Provide Google Maps API key at runtime by exposing a global before app bootstrap. Add this snippet to the head of `src/index.html` and replace YOUR_KEY:

```html
<script>
  window.GOOGLE_MAPS_API_KEY = 'YOUR_KEY';
  // Restrict your key to localhost during development
  // See: https://developers.google.com/maps/documentation/javascript/get-api-key
</script>
```

3) Start dev server

```bash
npm start
```

Open `http://localhost:4200/`.

## Notes

- `TechnicianService` simulates SSE by emitting random coordinates every 2 seconds.
- `GoogleMapsLoaderService` loads the Maps JS API dynamically using the provided key.
- `TechnicianDashboardComponent` opens `LiveTrackingMapComponent` in a modal; closing unsubscribes from the stream.

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Karma](https://karma-runner.github.io) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
