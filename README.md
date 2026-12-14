# JMR’s LLM Adventure — The Deep Roads

**[Play in 3D](https://jmrothberg.github.io/JMR-LLM-Adventure/)** · [Play Classic](https://jmrothberg.github.io/JMR-LLM-Adventure/browser_adventure/classic.html) · [All JMR games](https://jmrothberg.github.io/) · [Share on X](https://twitter.com/intent/tweet?text=Play%20The%20Deep%20Roads%20in%203D&url=https%3A%2F%2Fjmrothberg.github.io%2FJMR-LLM-Adventure%2F)

[![A dragon guards the Starfire Gem](browser_adventure/realm/art/starfire.png)](https://jmrothberg.github.io/JMR-LLM-Adventure/)

Explore two first-person fantasy adventures in a WebGL 2 browser. No install or account is required. Each quest saves separately in the current browser.

| Adventure | Goal | Preview |
| --- | --- | --- |
| Starfire Gem | Cross the underground river, awaken the forge, and bring the gem home. | [Dragon’s Vault](https://jmrothberg.github.io/JMR-LLM-Adventure/browser_adventure/realm/art/starfire.mp4) |
| The Winter Bell | Recover a lost note, sing to the frost wyrm, and restore the bell. | [Choir of Ice](https://jmrothberg.github.io/JMR-LLM-Adventure/browser_adventure/realm/art/frostwyrm.mp4) |

## Controls

| Action | Control |
| --- | --- |
| Move and turn | W/S or ↑/↓ move forward and back. A/D or Shift + ←/→ strafe. Turn with ←/→ or drag to look. |
| Interact | Face a nearby object and press E, or choose an action on screen. |
| Type | Press Enter, type a command, then press Enter again. |
| Speak | Click **Speak** or press V and allow microphone access. Pause to send each command automatically. Press V again to stop. |
| Sound and movies | **Voice on** toggles spoken replies. Escape skips a cutscene. |

## How it works

The quests, dialogue, puzzles, and endings are authored. Three.js renders the rooms and animated creatures. The game uses pre-rendered art and video.

- **Optional language model.** In a WebGPU browser with shader-f16 support, **Enable local AI** loads [LFM3 1.7B](https://huggingface.co/mlc-ai/LFM3-1.7B-q8f16_1-MLC) through WebLLM, about 1.8 GiB on first use. It matches requests to available actions. Buttons and basic commands work without it.
- **Voice.** Whisper transcribes English on the device. Listening pauses during spoken replies and cutscenes. Speech output uses the browser’s voices and starts enabled. Microphone access requires HTTPS or localhost.
- **Classic** is a separate text adventure with Gemma and Z-Image Turbo. It requires WebGPU and several gigabytes of model downloads.

## Run locally

From the repository root, run `python3 -m http.server 8139 --bind 127.0.0.1` and open [localhost](http://127.0.0.1:8139/). See [local models, production tools, and tests](browser_adventure/README.md).
