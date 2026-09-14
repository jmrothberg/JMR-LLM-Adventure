import { fetchBlobWithOpfsProgress, purgeModelCache } from '../cache.js';

/**
 * Z-Image Turbo (Tongyi 6B S3-DiT) adapter for ORT Web + WebGPU.
 * ONNX from webnn/Z-Image-Turbo (~5.6 GB without safety checker).
 * Pipeline copied from microsoft/webnn-developer-preview demos/z-image-turbo.
 * NSFW safety checker is intentionally NOT loaded (sc_prep + safety_checker skipped).
 */

const HF_REPO = 'webnn/Z-Image-Turbo';
const DEFAULT_MODEL_BASE = `https://huggingface.co/${HF_REPO}/resolve/main`;
const MAX_SEQ = 512;
const DEFAULT_STEPS = 9;
const MIN_STEPS = 3;
const MAX_STEPS = 9;

// File sizes from huggingface.co/api/models/webnn/Z-Image-Turbo/tree/main/onnx
const MODELS = {
    text_encoder: {
        file: 'text_encoder_model_q4f16.onnx',
        size: 57983622,
        external: [
            { file: 'text_encoder_model_q4f16.onnx_data', size: 2036236288 },
            { file: 'text_encoder_model_q4f16.onnx_data_1', size: 124387328 },
        ],
    },
    transformer: {
        file: 'transformer_model_q4f16.onnx',
        size: 129947430,
        external: [
            { file: 'transformer_model_q4f16.onnx_data', size: 2032271360 },
            { file: 'transformer_model_q4f16.onnx_data_1', size: 1507590144 },
        ],
    },
    scheduler_step: {
        file: 'scheduler_step_model_f16.onnx',
        size: 3902,
        external: [],
    },
    vae_pre_process: {
        file: 'vae_pre_process_model_f16.onnx',
        size: 346,
        external: [],
    },
    vae_decoder: {
        file: 'vae_decoder_model_f16.onnx',
        size: 99209498,
        external: [],
    },
};

/** ORT WebGPU often throws a bare number (WASM abort). Keep the file/session in the message. */
function formatErr(e) {
    if (e == null) return 'unknown error';
    if (typeof e === 'number') return `ORT/WASM abort ${e}`;
    if (typeof e === 'string') return e;
    const name = e.name ? String(e.name) : '';
    const msg = e.message != null ? String(e.message) : '';
    const bits = [name && name !== 'Error' ? name : '', msg].filter(Boolean);
    return bits.join(': ') || String(e);
}

export class ZImageTurboAdapter {
    constructor() {
        this.id = 'z-image-turbo';
        this.loaded = false;
        this.backendUsed = null;
        this.ort = null;
        this.sessions = {};
        this.tokenizer = null;
        this.tokenizerProvider = null;
        this.modelBase = DEFAULT_MODEL_BASE;
        this.useLocalTokenizer = false;
    }

    checkSupport(c) {
        // 6B DiT is WebGPU-only — WASM would take many minutes per image.
        return c.webgpu ? ['webgpu'] : [];
    }

    async load(options) {
        const preferred = options.backendPreference;
        const supported = ['webgpu'];
        const chosen = preferred.find((b) => supported.includes(b));
        if (!chosen)
            return { ok: false, reason: 'webgpu_unsupported', message: 'Z-Image Turbo requires WebGPU' };

        if (options.modelBaseUrl) this.modelBase = options.modelBaseUrl.replace(/\/$/, '');
        if (options.tokenizerProvider) this.tokenizerProvider = options.tokenizerProvider;
        this.useLocalTokenizer = /\/local_models\//.test(this.modelBase) || this.modelBase.startsWith('/local_models');

        try {
            let ort = options.ort ?? null;
            if (!ort) {
                // Microsoft Z-Image demo needs ORT 1.29 + JSPI. 1.22 aborts with a bare number.
                const ORT_VER = '1.29.0';
                const dist = (typeof WebAssembly !== 'undefined' && typeof WebAssembly.Suspending === 'function')
                    ? 'jspi' : 'webgpu';
                const ORT_ESM = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VER}/dist/ort.${dist}.bundle.min.mjs`;
                let ortMod = await import(/* webpackIgnore: true */ ORT_ESM).catch(() => null);
                if (!ortMod && dist === 'jspi') {
                    const fallback = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VER}/dist/ort.webgpu.bundle.min.mjs`;
                    ortMod = await import(/* webpackIgnore: true */ fallback).catch(() => null);
                }
                ort = ortMod && (ortMod.default ?? ortMod);
            }
            if (!ort) {
                const gOrt = globalThis.ort;
                if (gOrt) ort = gOrt;
            }
            if (!ort)
                return { ok: false, reason: 'internal_error', message: 'onnxruntime-web 1.29 not available.' };
            this.ort = ort;
        } catch (e) {
            return { ok: false, reason: 'internal_error', message: `Failed to load onnxruntime-web: ${formatErr(e)}` };
        }

        try {
            options.onProgress?.({ phase: 'loading', message: 'Preparing Z-Image Turbo (no NSFW checker)…' });
            this.backendUsed = chosen;
            const ort = this.ort;

            try {
                // Pin wasm next to ORT 1.29. Ignore options.wasmPaths (adventure.html still pins 1.22 for Gemma).
                ort.env.wasm.wasmPaths = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.29.0/dist/';
                if (typeof options.wasmNumThreads === 'number') ort.env.wasm.numThreads = options.wasmNumThreads;
                if (typeof options.wasmSimd === 'boolean') ort.env.wasm.simd = options.wasmSimd;
            } catch { }

            const fallbackTotal = Object.values(MODELS).reduce((acc, m) => {
                return acc + m.size + m.external.reduce((s, e) => s + e.size, 0);
            }, 0);
            const GRAND_APPROX = (typeof options.approxTotalBytes === 'number' ? options.approxTotalBytes : fallbackTotal);
            let bytesDownloaded = 0;

            options.onProgress?.({
                phase: 'loading',
                message: `starting downloads (~${(GRAND_APPROX / (1024 * 1024 * 1024)).toFixed(1)} GB, no safety checker)…`,
                bytesDownloaded: 0, totalBytesExpected: GRAND_APPROX, pct: 0, accuracy: 'exact',
            });

            const onnxBase = `${this.modelBase}/onnx`;
            const baseOpt = {
                executionProviders: [{ name: chosen, deviceType: 'gpu' }],
                enableMemPattern: false,
                enableCpuMemArena: false,
            };

            for (const key of Object.keys(MODELS)) {
                const spec = MODELS[key];
                const graphUrl = `${onnxBase}/${spec.file}`;
                options.onProgress?.({ phase: 'loading', message: `downloading ${spec.file}…`, bytesDownloaded });
                const graphBlob = await fetchBlobWithOpfsProgress(graphUrl, this.id, spec.file, (loaded, total) => {
                    const pct = Math.min(99, Math.round(((bytesDownloaded + loaded) / GRAND_APPROX) * 100));
                    options.onProgress?.({
                        phase: 'loading', message: `downloading ${spec.file}…`, pct,
                        bytesDownloaded: bytesDownloaded + loaded, totalBytesExpected: GRAND_APPROX,
                        asset: spec.file, accuracy: 'exact',
                    });
                }, spec.size);
                bytesDownloaded += graphBlob.size;

                const externalData = [];
                for (const ext of spec.external) {
                    const dataUrl = `${onnxBase}/${ext.file}`;
                    options.onProgress?.({ phase: 'loading', message: `downloading ${ext.file}…`, bytesDownloaded });
                    const dataBlob = await fetchBlobWithOpfsProgress(dataUrl, this.id, ext.file, (loaded) => {
                        const pct = Math.min(99, Math.round(((bytesDownloaded + loaded) / GRAND_APPROX) * 100));
                        options.onProgress?.({
                            phase: 'loading', message: `downloading ${ext.file}…`, pct,
                            bytesDownloaded: bytesDownloaded + loaded, totalBytesExpected: GRAND_APPROX,
                            asset: ext.file, accuracy: 'exact',
                        });
                    }, ext.size);
                    bytesDownloaded += dataBlob.size;
                    externalData.push({ data: dataBlob, path: ext.file });
                }

                const t0 = performance.now();
                const graphBuf = await graphBlob.arrayBuffer();
                const sessOpt = { ...baseOpt };
                if (externalData.length) sessOpt.externalData = externalData;
                let sess;
                try {
                    sess = await ort.InferenceSession.create(graphBuf, sessOpt);
                } catch (e) {
                    throw new Error(`${key} session create failed (${spec.file}, graph=${graphBlob.size}B): ${formatErr(e)}`);
                }
                const ms = performance.now() - t0;
                options.onProgress?.({
                    phase: 'loading', message: `${key} ready in ${ms.toFixed(0)}ms`,
                    bytesDownloaded, totalBytesExpected: GRAND_APPROX, asset: spec.file, accuracy: 'exact',
                });
                this.sessions[key] = sess;
            }

            options.onProgress?.({ phase: 'loading', message: 'Loading Z-Image tokenizer…', pct: 99 });
            try {
                this.tokenizer = await loadZImageTokenizer(this.useLocalTokenizer);
            } catch (e) {
                return { ok: false, reason: 'internal_error', message: `Z-Image tokenizer failed: ${formatErr(e)}` };
            }

            this.loaded = true;
            return { ok: true, backendUsed: chosen, bytesDownloaded };
        } catch (e) {
            console.error('[z-image-turbo] load error', e);
            return { ok: false, reason: 'internal_error', message: formatErr(e) };
        }
    }

    isLoaded() { return this.loaded; }

    async generate(params) {
        if (!this.loaded)
            return { ok: false, reason: 'model_not_loaded', message: 'Call loadModel() first' };

        const { prompt, signal, onProgress, seed: reqSeed } = params;
        if (!prompt || !prompt.trim())
            return { ok: false, reason: 'unsupported_option', message: 'Prompt is required' };

        const width = params.width === 1024 ? 1024 : 512;
        const height = params.height === 1024 ? 1024 : width;
        if (width !== height)
            return { ok: false, reason: 'unsupported_option', message: 'Only square 512 or 1024 is supported' };

        let numSteps = typeof params.steps === 'number' ? Math.round(params.steps) : DEFAULT_STEPS;
        if (numSteps < MIN_STEPS) numSteps = MIN_STEPS;
        if (numSteps > MAX_STEPS) numSteps = MAX_STEPS;
        const timesteps = updateScheduler(numSteps);
        const seed = reqSeed !== undefined ? (reqSeed >>> 0) : Math.floor(Math.random() * 2147483647);

        const latentH = height / 8;
        const latentW = width / 8;
        const latentShape = [1, 16, latentH, latentW];
        const start = performance.now();
        const ort = this.ort;

        try {
            onProgress?.({ phase: 'tokenizing', pct: 2 });
            if (this.tokenizerProvider && !this.tokenizer)
                this.tokenizer = await this.tokenizerProvider();
            if (!this.tokenizer)
                this.tokenizer = await loadZImageTokenizer(this.useLocalTokenizer);
            if (signal?.aborted) return { ok: false, reason: 'cancelled' };

            const teIn = await getTextEncoderInputs(this.tokenizer, prompt, MAX_SEQ);
            const seq = teIn.sequenceLength;

            onProgress?.({ phase: 'encoding', pct: 6 });
            let encOut;
            try {
                encOut = await this.sessions.text_encoder.run({
                    input_ids: new ort.Tensor('int64', teIn.inputIds, [1, seq]),
                    attention_mask: new ort.Tensor('int64', teIn.attentionMask, [1, seq]),
                });
            } catch (e) {
                throw new Error(`text_encoder.run failed: ${e instanceof Error ? e.message : String(e)}`);
            }
            const teTensor = encOut.encoder_hidden_states ?? Object.values(encOut)[0];
            const hiddenStates = copyOrtTensor(ort, teTensor);
            if (signal?.aborted) return { ok: false, reason: 'cancelled' };

            let latents = createLatentsF16(latentShape, seed);

            for (let i = 0; i < numSteps; i++) {
                if (signal?.aborted) return { ok: false, reason: 'cancelled' };
                onProgress?.({ phase: 'denoising', pct: Math.round(10 + (i / numSteps) * 80), count: i + 1, total: numSteps });

                const timestepData = f32ScalarToF16(timesteps[i]);
                let trOut;
                try {
                    trOut = await this.sessions.transformer.run({
                        hidden_states: new ort.Tensor('float16', latents, latentShape),
                        timestep: new ort.Tensor('float16', timestepData, [1]),
                        encoder_hidden_states: hiddenStates,
                    });
                } catch (e) {
                    throw new Error(`transformer.run step ${i} failed: ${e instanceof Error ? e.message : String(e)}`);
                }
                const noisePred = trOut.sample ?? Object.values(trOut)[0];

                const stepInfo = concatF16(f32ScalarToF16(i), f32ScalarToF16(numSteps));
                let schOut;
                try {
                    schOut = await this.sessions.scheduler_step.run({
                        noise_pred: copyOrtTensor(ort, noisePred),
                        latents: new ort.Tensor('float16', latents, latentShape),
                        step_info: new ort.Tensor('float16', stepInfo, [2]),
                    });
                } catch (e) {
                    throw new Error(`scheduler_step.run step ${i} failed: ${e instanceof Error ? e.message : String(e)}`);
                }
                const latentsOut = schOut.latents_out ?? Object.values(schOut)[0];
                latents = copyF16Data(latentsOut.data);
            }

            onProgress?.({ phase: 'decoding', pct: 92 });
            if (signal?.aborted) return { ok: false, reason: 'cancelled' };

            let preOut;
            try {
                preOut = await this.sessions.vae_pre_process.run({
                    latents: new ort.Tensor('float16', latents, latentShape),
                });
            } catch (e) {
                throw new Error(`vae_pre_process.run failed: ${e instanceof Error ? e.message : String(e)}`);
            }
            const scaled = preOut.scaled_latents ?? Object.values(preOut)[0];

            let vaeOut;
            try {
                vaeOut = await this.sessions.vae_decoder.run({
                    latent_sample: copyOrtTensor(ort, scaled),
                });
            } catch (e) {
                throw new Error(`vae_decoder.run failed: ${e instanceof Error ? e.message : String(e)}`);
            }
            let sample = vaeOut.sample ?? Object.values(vaeOut)[0];
            if (signal?.aborted) return { ok: false, reason: 'cancelled' };

            const blob = await tensorToPngBlob(sample);
            const timeMs = performance.now() - start;
            onProgress?.({ phase: 'complete', pct: 100, timeMs });
            return { ok: true, blob, timeMs };
        } catch (e) {
            console.error('[z-image-turbo] generate error', e);
            return { ok: false, reason: 'internal_error', message: e instanceof Error ? e.message : String(e) };
        }
    }

    async unload() {
        try {
            for (const k of Object.keys(this.sessions)) {
                try { this.sessions[k]?.release?.(); } catch { }
            }
        } finally {
            this.sessions = {};
            this.ort = null;
            this.tokenizer = null;
            this.loaded = false;
            this.backendUsed = null;
        }
    }

    async purgeCache() { await purgeModelCache(this.id); }
}

// ── Scheduler (from microsoft/webnn-developer-preview demos/z-image-turbo/scheduler.js) ──

function linspace(start, end, num) {
    const out = new Float32Array(num);
    if (num === 1) { out[0] = start; return out; }
    const step = (end - start) / (num - 1);
    for (let i = 0; i < num; i++) out[i] = start + step * i;
    return out;
}

function updateScheduler(numInferenceSteps) {
    const numTrain = 1000;
    const shift = 3.0;
    const timestepsRev = linspace(1, numTrain, numTrain);
    // reverse in place copy
    const rev = new Float32Array(numTrain);
    for (let i = 0; i < numTrain; i++) rev[i] = timestepsRev[numTrain - 1 - i];
    const sigmasTmp = new Float32Array(numTrain);
    for (let i = 0; i < numTrain; i++) sigmasTmp[i] = rev[i] / numTrain;
    const sigmaMin = (shift * sigmasTmp[numTrain - 1]) / (1 + (shift - 1) * sigmasTmp[numTrain - 1]);
    const sigmaMax = (shift * sigmasTmp[0]) / (1 + (shift - 1) * sigmasTmp[0]);
    const tStart = sigmaMax * numTrain;
    const tEnd = sigmaMin * numTrain;
    const ts = linspace(tStart, tEnd, numInferenceSteps);
    const sigmas = new Float32Array(ts.length);
    for (let i = 0; i < ts.length; i++) {
        const s = ts[i] / numTrain;
        sigmas[i] = (shift * s) / (1 + (shift - 1) * s);
    }
    const schedulerTimesteps = new Float32Array(sigmas.length);
    for (let i = 0; i < sigmas.length; i++) schedulerTimesteps[i] = sigmas[i] * numTrain;
    const timesteps = new Float32Array(schedulerTimesteps.length);
    for (let i = 0; i < schedulerTimesteps.length; i++)
        timesteps[i] = (1000.0 - schedulerTimesteps[i]) / 1000.0;
    timesteps[timesteps.length - 1] = 1.0;
    return timesteps;
}

// ── Tokenizer (Qwen2 chat template, from demo utils.js — no safety checker) ──

async function getTextEncoderInputs(tokenizer, prompt, maxSequenceLength) {
    const messages = [{ role: 'user', content: prompt }];
    let promptWithTemplate;
    try {
        promptWithTemplate = tokenizer.apply_chat_template(messages, {
            tokenize: false,
            add_generation_prompt: true,
            enable_thinking: true,
        });
    } catch {
        promptWithTemplate = tokenizer.apply_chat_template(messages, {
            tokenize: false,
            add_generation_prompt: true,
        });
    }
    const promptInputs = tokenizer([promptWithTemplate], {
        padding: false,
        max_length: maxSequenceLength,
        truncation: true,
        return_tensor: false,
    });
    const ids = promptInputs.input_ids[0];
    const mask = promptInputs.attention_mask[0];
    const inputIds = new BigInt64Array(ids.map(BigInt));
    const attentionMask = new BigInt64Array(mask.map(BigInt));
    return { inputIds, attentionMask, sequenceLength: inputIds.length };
}

let _tokInstance = null;
async function loadZImageTokenizer(useLocal) {
    if (_tokInstance) return _tokInstance;
    const g = globalThis;
    let AutoTokenizerMod = g.AutoTokenizer;
    let env = g.env;
    if (!AutoTokenizerMod || typeof AutoTokenizerMod.from_pretrained !== 'function') {
        const HF_ESM = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.2.0/+esm';
        try {
            const mod = await import(/* webpackIgnore: true */ HF_ESM);
            AutoTokenizerMod = mod.AutoTokenizer;
            env = mod.env;
        } catch {
            try {
                const mod = await import('@huggingface/transformers');
                AutoTokenizerMod = mod.AutoTokenizer;
                env = mod.env;
            } catch {
                throw new Error('Failed to load Z-Image tokenizer (transformers.js).');
            }
        }
    }
    if (env) {
        env.allowLocalModels = !!useLocal;
        env.allowRemoteModels = !useLocal;
        if (!useLocal) {
            env.remoteHost = 'https://huggingface.co/';
            env.remotePathTemplate = '{model}/resolve/{revision}/';
        }
    }
    if (useLocal) {
        // Files live at local_models/webnn/Z-Image-Turbo/tokenizer/*
        env.localModelPath = '/local_models/webnn/Z-Image-Turbo/';
        try {
            _tokInstance = await AutoTokenizerMod.from_pretrained('tokenizer', { local_files_only: true });
        } catch {
            env.localModelPath = '/local_models/';
            _tokInstance = await AutoTokenizerMod.from_pretrained(HF_REPO, {
                subfolder: 'tokenizer',
                local_files_only: true,
            });
        }
        return _tokInstance;
    }
    try {
        _tokInstance = await AutoTokenizerMod.from_pretrained(HF_REPO, {
            subfolder: 'tokenizer',
            revision: 'main',
        });
    } catch {
        _tokInstance = await AutoTokenizerMod.from_pretrained(HF_REPO, { revision: 'main' });
    }
    return _tokInstance;
}

// ── FP16 / tensor helpers ──

const _hasFloat16 = typeof Float16Array !== 'undefined';

function f32ToF16Bits(f) {
    const buf = new ArrayBuffer(4);
    const f32v = new Float32Array(buf);
    const u32v = new Uint32Array(buf);
    f32v[0] = f;
    const bits = u32v[0];
    const sign = (bits >> 31) & 1;
    const exp = (bits >> 23) & 0xff;
    const frac = bits & 0x7fffff;
    if (exp === 0) return sign << 15;
    if (exp === 0xff) return (sign << 15) | 0x7c00 | (frac ? 0x200 : 0);
    const e = exp - 127 + 15;
    if (e >= 31) return (sign << 15) | 0x7c00;
    if (e <= 0) return sign << 15;
    return (sign << 15) | (e << 10) | (frac >> 13);
}

function f32ScalarToF16(v) {
    if (_hasFloat16) {
        const a = new Float16Array(1);
        a[0] = v;
        return a;
    }
    return new Uint16Array([f32ToF16Bits(v)]);
}

function concatF16(a, b) {
    if (_hasFloat16 && a instanceof Float16Array) {
        const out = new Float16Array(2);
        out[0] = a[0]; out[1] = b[0];
        return out;
    }
    const out = new Uint16Array(2);
    out[0] = a[0]; out[1] = b[0];
    return out;
}

function copyF16Data(data) {
    if (_hasFloat16 && data instanceof Float16Array) return data.slice();
    if (data instanceof Uint16Array) return data.slice();
    if (data instanceof Float32Array) {
        if (_hasFloat16) {
            const out = new Float16Array(data.length);
            for (let i = 0; i < data.length; i++) out[i] = data[i];
            return out;
        }
        const out = new Uint16Array(data.length);
        for (let i = 0; i < data.length; i++) out[i] = f32ToF16Bits(data[i]);
        return out;
    }
    return new Uint16Array(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength));
}

function copyOrtTensor(ort, t) {
    const data = t.data;
    const copied = (data instanceof Float32Array) ? new Float32Array(data)
        : copyF16Data(data);
    const dtype = (data instanceof Float32Array) ? 'float32' : 'float16';
    return new ort.Tensor(dtype, copied, t.dims);
}

function mulberry32(seed) {
    let t = seed >>> 0;
    return function () {
        t += 0x6D2B79F5;
        let r = Math.imul(t ^ (t >>> 15), 1 | t);
        r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
        return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
}

function createLatentsF16(shape, seed) {
    const size = shape.reduce((a, b) => a * b, 1);
    const rand = mulberry32(seed);
    const f32 = new Float32Array(size);
    for (let i = 0; i < size; i += 2) {
        let u = rand();
        const v = rand();
        if (u === 0) u = Number.EPSILON;
        const mag = Math.sqrt(-2.0 * Math.log(u));
        f32[i] = mag * Math.cos(2.0 * Math.PI * v);
        if (i + 1 < size) f32[i + 1] = mag * Math.sin(2.0 * Math.PI * v);
    }
    if (_hasFloat16) {
        const out = new Float16Array(size);
        for (let i = 0; i < size; i++) out[i] = f32[i];
        return out;
    }
    const out = new Uint16Array(size);
    for (let i = 0; i < size; i++) out[i] = f32ToF16Bits(f32[i]);
    return out;
}

function f16ScalarToF32(bits) {
    const sign = (bits >> 15) & 1;
    const exp = (bits >> 10) & 0x1f;
    const frac = bits & 0x3ff;
    if (exp === 0) return (sign ? -1 : 1) * 5.9604644775390625e-8 * frac;
    if (exp === 31) return frac ? NaN : (sign ? -Infinity : Infinity);
    return (sign ? -1 : 1) * Math.pow(2, exp - 15) * (1 + frac / 1024);
}

function readF16(data, i) {
    if (data instanceof Float32Array) return data[i];
    if (_hasFloat16 && typeof Float16Array !== 'undefined' && data instanceof Float16Array) return data[i];
    return f16ScalarToF32(data[i]);
}

async function tensorToPngBlob(t) {
    const dims = t.dims;
    const h = dims[2];
    const w = dims[3];
    const data = t.data;
    const out = new Uint8ClampedArray(w * h * 4);
    const channelSize = h * w;
    for (let j = 0; j < channelSize; j++) {
        const r = readF16(data, j);
        const g = readF16(data, j + channelSize);
        const b = readF16(data, j + 2 * channelSize);
        const clamp = (v) => Math.round(Math.min(1, Math.max(0, v / 2 + 0.5)) * 255);
        out[j * 4 + 0] = clamp(r);
        out[j * 4 + 1] = clamp(g);
        out[j * 4 + 2] = clamp(b);
        out[j * 4 + 3] = 255;
    }
    const imageData = new ImageData(out, w, h);
    const hasOffscreen = typeof OffscreenCanvas !== 'undefined';
    const canvas = hasOffscreen ? new OffscreenCanvas(w, h) : document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    ctx.putImageData(imageData, 0, 0);
    const hasHTMLCanvas = typeof globalThis.HTMLCanvasElement !== 'undefined';
    if (hasHTMLCanvas && canvas instanceof globalThis.HTMLCanvasElement) {
        return await new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
    }
    return await canvas.convertToBlob({ type: 'image/png' });
}
