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
| Interact | Click or tap an item, creature, or doorway. You can also face it and press E or choose an on-screen action. |
| Type | Press Enter, type a command, then press Enter again. |
| Speak | Click **Speak** or press V and allow microphone access. Pause to send each command automatically. Press V again to stop. |
| Talk and ask for hints | Once **LFM3 · Ready** appears, type or say “Tell me about your past.” Choose **Hint** twice for a more direct clue. |
| Sound and movies | **Voice on** toggles spoken replies. Escape skips a cutscene. |

On iPhone and iPad, hold the arrows to move, drag the scene to look around, and swipe the action row for more choices. Tap **Speak** and allow microphone access. Tap **Share** to send the game link.

## Thought bubbles and keepsakes

1. Talk to a character, then tap the thought bubble above their head to open **Journal**. Choose **Enable local art** to paint memories, objects, found pages and endings in the browser.
2. When LFM3 is ready, choose **Ask for keepsake** or say “Make a keepsake about the river.” Each character can design one locket, seal, scroll or mirror per adventure. Tap the floating object to collect it.
3. Open its journal page and select **Use**, or say “Use my keepsake.” Follow the highlighted exit. Use it again at its destination to reveal a hidden memory. Choose **Step through painting** on that page to explore a gallery. Return takes you back to the same room.

Creators and witnesses remember the keepsakes. These side stories preserve all quest requirements. Saved pages and artwork are local to this browser and can be lost if site data is cleared.

## How it works

The quests, puzzle rules, and endings are authored. Each of the eight characters has a distinct model, voice, and backstory. Three.js renders the rooms and animated creatures. The game uses pre-rendered art and video.

- **Local language model.** In a WebGPU browser with shader-f16 support, the game automatically loads [LFM3 1.7B](https://huggingface.co/mlc-ai/LFM3-1.7B-q8f16_1-MLC) through WebLLM, about 1.8 GiB on first use. It interprets requests and writes character replies in the browser. Without it, buttons, basic commands, recorded dialogue, and hints work.
- **Optional local art.** [Diffusers.js](https://github.com/huggingface/diffusers.js) runs [Bonsai](https://huggingface.co/prism-ml/bonsai-image-ternary-4B-mlx-2bit) in a WebGPU worker. The first download is about 3.9 GB in addition to the language model. Use **Pause local art** to stop generation. Devices with limited memory can use the existing room artwork.
- **Voice.** Whisper transcribes English on the device. Listening pauses during spoken replies and cutscenes. One browser voice narrates. Kokoro speaks generated replies on the device after a separate model download. Voice starts enabled. Microphone access requires HTTPS or localhost.
- **Memory.** Each character remembers conversations separately in the current browser. The game saves up to 100 exchanges per character as text, plus selected personal details and witnessed events. Restarting a quest clears its memories.
- **Classic** is a separate text adventure with Gemma and Z-Image Turbo. It requires WebGPU and several gigabytes of model downloads.

## Run locally

From the repository root, run `python3 -m http.server 8139 --bind 127.0.0.1` and open [localhost](http://127.0.0.1:8139/). See [local models, production tools, and tests](browser_adventure/README.md).
