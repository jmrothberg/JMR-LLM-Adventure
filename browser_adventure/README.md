# Browser adventure

[Play The Deep Roads](https://jmrothberg.github.io/JMR-LLM-Adventure/) · [Controls and requirements](../README.md) · [Play Classic](https://jmrothberg.github.io/JMR-LLM-Adventure/browser_adventure/classic.html)

Serve the repository root so Classic can also load `vendor/`.

```sh
python3 -m http.server 8139 --bind 127.0.0.1
```

Open [the game](http://127.0.0.1:8139/) in Chrome or Edge. The public build uses bundled Whisper Tiny English and automatically starts loading LFM3 on compatible devices. These optional commands install local model files under the Git-ignored `browser_adventure/local_models/` directory.

```sh
python3 scripts/realm_models.py
python3 scripts/speech_models.py
```

On localhost the game loads a completed LFM3 mirror automatically. Whisper Small uses WebGPU when available, with a quantized CPU fallback. The microphone starts off. Click **Speak** once to listen across turns.

## Files

| Path | Purpose |
| --- | --- |
| `adventure.html`, `realm/game.mjs` | Interface, controls, saves, and cutscenes |
| `default_cave.json`, `realm/quests.mjs` | Locations, puzzle conditions, inventory, and exits |
| `realm/world.mjs`, `realm/cavern.mjs`, `realm/sculpt.mjs`, `realm/fire.mjs` | Three.js rooms, backgrounds, articulated creatures, and effects |
| `realm/voice.mjs`, `realm/capture.mjs`, `realm/transcribe.mjs`, `realm/dialogue.mjs` | WebLLM, microphone capture, local Whisper inference, and character voices |
| `realm/cast.mjs`, `realm/memories.mjs`, `realm/advice.mjs`, `realm/voices/` | Character histories, Kokoro voices, per-quest memory, hints, and recordings |
| `realm/journal.mjs`, `realm/journal.css`, `realm/relics.mjs` | Thought bubbles, saved illustrations, collectible designs, memory locations and route hints |
| `realm/paint.mjs`, `realm/diffusers.min.js` | Diffusers.js 0.0.1-preview.1 and Bonsai in a WebGPU worker. Image blobs use Cache Storage, model weights use IndexedDB. |
| `realm/art/` | Textures, illustrated vistas, keyframes, and MP4 cutscenes |
| `classic.html` | Gemma and Z-Image text adventure |

The art pipeline uses local MCP Studio, including SenseNova U1.5 for keyframes and LTX‑2.5 MLX for video and audio. Players only download the exported media and browser runtime.

Run `node --test browser_adventure/tests/*.test.mjs` from the repository root to check both quests and Classic world logic.
