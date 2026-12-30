# Chirpy frontend

A small, responsive vanilla JavaScript frontend for the Chirpy REST API. It uses native browser APIs, Vite for development/builds, and Tailwind CSS for styling.

## Run locally

1. Install Node.js 20.19+ or 22.12+ and npm.
2. Start the Chirpy Go API on `http://127.0.0.1:8080`.
3. In this directory, install dependencies and start the frontend:

   ```sh
   npm install
   npm run dev
   ```

4. Open the local URL printed by Vite (normally `http://localhost:5173`).

The development server proxies `/api` requests to `http://127.0.0.1:8080`, so the API does not need CORS changes for local use. To point that proxy elsewhere, copy `.env.example` to `.env.local` and set `VITE_API_PROXY_TARGET`.

## API configuration

`VITE_API_BASE_URL` is the API origin used by the browser. It is empty by default, which keeps requests on the frontend origin and uses the Vite proxy in development.

For a separate frontend/API deployment, set `VITE_API_BASE_URL` to the public API origin **at build time**, for example:

```sh
VITE_API_BASE_URL=https://api.example.com npm run build
```

In PowerShell:

```powershell
$env:VITE_API_BASE_URL = "https://api.example.com"
npm run build
```

If frontend and API are deployed under the same origin, leave `VITE_API_BASE_URL` empty and configure the web server to route `/api` to Chirpy. For separate origins, configure the API to allow the frontend origin and the `Authorization` and `Content-Type` headers. The local Vite proxy avoids that requirement during development.

Build output is written to `dist/`. Deploy that directory to any static web host. Use `npm run preview` to serve the production build locally.

## Included flows

- Public newest-first feed, author filter, and individual chirp detail view.
- Registration, login, refresh-token renewal, logout/revoke, and account email/password updates.
- Authenticated chirp creation with a live 140-character counter and validation.
- Delete controls only for chirps whose `user_id` matches the signed-in account.
- Loading, empty, and error states for feed and detail views.

Access and refresh tokens are stored in browser local storage for this demo-oriented client. Use HTTPS in deployment and avoid shared/public devices when signed in.
