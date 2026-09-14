const CACHE_NAME = 'web-txt2img-v1';
// Simple in-memory URL tracker per model for purge; re-created on reload.
const urlTracker = new Map();
export function noteModelUrl(modelId, url) {
    if (!urlTracker.has(modelId))
        urlTracker.set(modelId, new Set());
    urlTracker.get(modelId).add(url);
}
export async function fetchWithCache(input, modelId) {
    if (typeof caches === 'undefined')
        return fetch(input);
    const cache = await caches.open(CACHE_NAME);
    const req = new Request(input);
    const cached = await cache.match(req);
    if (cached)
        return cached.clone();
    const res = await fetch(req);
    if (res.ok) {
        await cache.put(req, res.clone());
        if (modelId)
            noteModelUrl(modelId, req.url);
    }
    return res;
}
export async function fetchArrayBufferWithCacheProgress(url, modelId, onProgress, expectedTotalBytes) {
    const req = new Request(url);
    if (typeof caches !== 'undefined') {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(req);
        if (cached) {
            const buf = await cached.arrayBuffer();
            onProgress?.(buf.byteLength, buf.byteLength);
            if (modelId)
                noteModelUrl(modelId, req.url);
            return buf;
        }
        const res = await fetch(req);
        if (!res.ok || !res.body) {
            // Simulate coarse progress when streaming is unavailable
            const total = Number(res.headers.get('content-length') ?? expectedTotalBytes ?? 0) || undefined;
            let timer;
            let fakeLoaded = 0;
            if (total) {
                const start = performance.now();
                const etaMs = Math.max(5000, Math.min(20000, total / (256 * 1024) * 1000)); // 256KB/s to 20s cap
                timer = setInterval(() => {
                    const elapsed = performance.now() - start;
                    const est = Math.min(total * 0.95, (elapsed / etaMs) * total);
                    if (est > fakeLoaded) {
                        fakeLoaded = est;
                        onProgress?.(fakeLoaded, total);
                    }
                }, 200);
            }
            const buf = await res.arrayBuffer();
            if (timer)
                clearInterval(timer);
            onProgress?.(total ?? buf.byteLength, total ?? buf.byteLength);
            return buf;
        }
        const total = Number(res.headers.get('content-length') ?? '0') || undefined;
        const reader = res.body.getReader();
        const chunks = [];
        let received = 0;
        while (true) {
            const { done, value } = await reader.read();
            if (done)
                break;
            if (value) {
                chunks.push(value);
                received += value.byteLength;
                onProgress?.(received, total);
            }
        }
        const merged = new Uint8Array(received);
        let offset = 0;
        for (const chunk of chunks) {
            merged.set(chunk, offset);
            offset += chunk.byteLength;
        }
        const respToCache = new Response(merged, { headers: res.headers });
        try {
            await cache.put(req, respToCache);
        }
        catch { }
        if (modelId)
            noteModelUrl(modelId, req.url);
        return merged.buffer;
    }
    else {
        const res = await fetch(req);
        const total = Number(res.headers.get('content-length') ?? expectedTotalBytes ?? 0) || undefined;
        // Simulate coarse progress without Cache Storage
        let timer;
        if (total) {
            const start = performance.now();
            const etaMs = Math.max(5000, Math.min(20000, total / (256 * 1024) * 1000));
            timer = setInterval(() => {
                const elapsed = performance.now() - start;
                const est = Math.min(total * 0.95, (elapsed / etaMs) * total);
                onProgress?.(est, total);
            }, 200);
        }
        const buf = await res.arrayBuffer();
        if (timer)
            clearInterval(timer);
        onProgress?.(total ?? buf.byteLength, total ?? buf.byteLength);
        return buf;
    }
}
// OPFS keys per model so purge can drop 2GB+ Z-Image weight files.
const opfsKeyTracker = new Map();
function noteOpfsKey(modelId, key) {
    if (!opfsKeyTracker.has(modelId))
        opfsKeyTracker.set(modelId, new Set());
    opfsKeyTracker.get(modelId).add(key);
}
function opfsFileKey(modelId, filename) {
    return `wti_${modelId}_${filename}`.replace(/[^a-zA-Z0-9._-]/g, '_');
}
function expectedSizeOk(actual, expected) {
    if (!expected || expected <= 0) return actual > 0;
    return actual === expected;
}

/**
 * Fetch a file as a Blob, streaming large weights into OPFS so we never hold a ~2GB
 * ArrayBuffer (Chrome's ~2.1GB cap). Used by Z-Image Turbo external-data files.
 * Local /local_models/ URLs skip OPFS and fetch directly from disk.
 */
export async function fetchBlobWithOpfsProgress(url, modelId, filename, onProgress, expectedTotalBytes) {
    const isLocal = typeof url === 'string' && (url.startsWith('/local_models') || url.includes('/local_models/'));
    const canOpfs = !isLocal && typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.getDirectory === 'function';

    async function fetchStreamingBlob() {
        const res = await fetch(url);
        if (!res.ok)
            throw new Error(`fetch ${url} -> ${res.status}`);
        const total = Number(res.headers.get('content-length') ?? expectedTotalBytes ?? 0) || 0;
        if (!res.body) {
            const buf = await res.arrayBuffer();
            onProgress?.(buf.byteLength, buf.byteLength || total);
            return new Blob([buf]);
        }
        const reader = res.body.getReader();
        const chunks = [];
        let received = 0;
        while (true) {
            const { done, value } = await reader.read();
            if (done)
                break;
            if (value) {
                chunks.push(value);
                received += value.byteLength;
                onProgress?.(received, total || expectedTotalBytes);
            }
        }
        onProgress?.(received, received);
        return new Blob(chunks);
    }

    if (canOpfs) {
        const key = opfsFileKey(modelId, filename);
        const root = await navigator.storage.getDirectory();
        try {
            const fh = await root.getFileHandle(key);
            const file = await fh.getFile();
            // Incomplete prior downloads used to be reused (size > 0). Require the full expected size.
            if (expectedSizeOk(file.size, expectedTotalBytes)) {
                onProgress?.(file.size, file.size);
                noteModelUrl(modelId, url);
                noteOpfsKey(modelId, key);
                return file;
            }
            try { await root.removeEntry(key); } catch { }
        }
        catch { /* cache miss */ }
        const res = await fetch(url);
        if (!res.ok)
            throw new Error(`fetch ${url} -> ${res.status}`);
        const total = Number(res.headers.get('content-length') ?? expectedTotalBytes ?? 0) || 0;
        const fh = await root.getFileHandle(key, { create: true });
        const writable = await fh.createWritable();
        let received = 0;
        try {
            if (!res.body) {
                const buf = await res.arrayBuffer();
                await writable.write(new Uint8Array(buf));
                received = buf.byteLength;
                onProgress?.(received, received || total);
            }
            else {
                const reader = res.body.getReader();
                while (true) {
                    const { done, value } = await reader.read();
                    if (done)
                        break;
                    if (value) {
                        await writable.write(value);
                        received += value.byteLength;
                        onProgress?.(received, total || expectedTotalBytes);
                    }
                }
            }
        }
        finally {
            await writable.close();
        }
        const written = await fh.getFile();
        const expect = expectedTotalBytes || total;
        if (!expectedSizeOk(written.size, expect)) {
            try { await root.removeEntry(key); } catch { }
            throw new Error(`incomplete download ${filename}: got ${written.size} expected ${expect}`);
        }
        noteModelUrl(modelId, url);
        noteOpfsKey(modelId, key);
        return written;
    }

    const blob = await fetchStreamingBlob();
    if (expectedTotalBytes && !expectedSizeOk(blob.size, expectedTotalBytes))
        throw new Error(`incomplete download ${filename}: got ${blob.size} expected ${expectedTotalBytes}`);
    if (modelId)
        noteModelUrl(modelId, url);
    return blob;
}

export async function purgeModelCache(modelId) {
    if (typeof caches !== 'undefined') {
        const cache = await caches.open(CACHE_NAME);
        const urls = Array.from(urlTracker.get(modelId) ?? []);
        await Promise.all(urls.map((u) => cache.delete(u)));
        urlTracker.delete(modelId);
    }
    const keys = opfsKeyTracker.get(modelId);
    if (keys && typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.getDirectory === 'function') {
        try {
            const root = await navigator.storage.getDirectory();
            for (const k of keys) {
                try { await root.removeEntry(k); } catch { }
            }
        }
        catch { }
        opfsKeyTracker.delete(modelId);
    }
}
export async function purgeAllCaches() {
    if (typeof caches === 'undefined')
        return;
    await caches.delete(CACHE_NAME);
    urlTracker.clear();
}
