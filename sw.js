(function() {
	// src/sw-routing.ts
	/**
	* Returns a response promise for requests the worker handles, or `null` to pass the
	* request through to the browser untouched (cross-origin, non-GET). Nothing is ever
	* written to the cache here; the cache holds only the precached build output.
	*/
	function handleRequest(request, deps) {
		if (request.method !== "GET") return null;
		let url;
		try {
			url = new URL(request.url);
		} catch {
			return null;
		}
		if (url.origin !== deps.origin) return null;
		if (request.mode === "navigate") return deps.fetch(request).catch(async (err) => {
			const shell = await deps.matchCache(new URL("index.html", deps.scope).href);
			if (shell) return shell;
			throw err;
		});
		return deps.matchCache(request.url).then((hit) => hit ?? deps.fetch(request));
	}
	/**
	* Makes a fetched response safe to store in the precache. Some hosts (Cloudflare Pages) answer
	* `/index.html` with a redirect to `/`; the followed response is then flagged `redirected`, and
	* browsers refuse a redirected response for a navigation request, so the offline shell would never
	* load. Such a response is rebuilt as a plain 200 with the same body and headers. Anything else is
	* returned as is.
	*/
	async function cleanPrecacheResponse(res) {
		if (!res.redirected) return res;
		const body = await res.blob();
		return new Response(body, {
			status: 200,
			statusText: res.statusText,
			headers: res.headers
		});
	}
	// src/sw.ts
	var CACHE_PREFIX = "myacc-";
	/** Fetches every build file, then stores them all; any failure fails the whole install. */
	async function precache() {
		const requests = [
			"assets/MigrationWizard-CzBVQIjH.css",
			"assets/MigrationWizard-blZOtcm0.js",
			"assets/QuickMigration-BJaI_21V.css",
			"assets/QuickMigration-Qsjzl3I5.js",
			"assets/StatementImport-BPlpPOXH.css",
			"assets/StatementImport-BnhFpNJZ.js",
			"assets/extract-R53O6Oqm.js",
			"assets/index-CSBVk34C.js",
			"assets/index-HPqEwnon.css",
			"assets/migrate-Drhr7otA.js",
			"assets/pdf-BtDmaPWW.js",
			"assets/pdf.worker-2JLC0YU_.js",
			"assets/pdf.worker-BFJULut3.js",
			"assets/universal-C2vCPUN1.js",
			"icons/apple-touch-icon.png",
			"icons/icon-192.png",
			"icons/icon-512-maskable.png",
			"icons/icon-512.png",
			"index.html",
			"manifest.webmanifest"
		].map((path) => new Request(new URL(path, self.registration.scope).href, { cache: "reload" }));
		const responses = await Promise.all(requests.map(async (request) => {
			const response = await fetch(request);
			if (!response.ok) throw new TypeError("Precache request failed");
			return cleanPrecacheResponse(response);
		}));
		const cache = await caches.open("myacc-8bc2383ca7d822d8");
		try {
			await Promise.all(requests.map((request, i) => cache.put(request, responses[i])));
		} catch (err) {
			await caches.delete("myacc-8bc2383ca7d822d8");
			throw err;
		}
	}
	self.addEventListener("install", (event) => {
		event.waitUntil(precache());
	});
	self.addEventListener("activate", (event) => {
		event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== "myacc-8bc2383ca7d822d8").map((key) => caches.delete(key)))));
	});
	self.addEventListener("fetch", (event) => {
		const request = event.request;
		const response = handleRequest(request, {
			scope: self.registration.scope,
			origin: self.location.origin,
			matchCache: (url) => caches.match(url, { cacheName: "myacc-8bc2383ca7d822d8" }),
			fetch: () => fetch(request)
		});
		if (response) event.respondWith(response);
	});
})();
