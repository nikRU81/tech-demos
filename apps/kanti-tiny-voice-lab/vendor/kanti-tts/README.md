# Kanti Tiny for JavaScript

Text to speech in 254 KB, voice included. [Hear it at kantiai.com](https://kantiai.com) · [Source](https://github.com/kantiai/kanti-sdk) · [Chip builds](https://github.com/kantiai/kanti-tts)

English text to speech. The voice runs locally in a worker. Install with `npm install kanti-tts` or use a module script directly.

```html
<button id="talk">Speak</button>
<script type="module">
  import { speak } from "https://cdn.jsdelivr.net/npm/kanti-tts@1.0.0/index.js"
  document.querySelector("#talk").onclick = () => speak("Hello, I am Kanti.")
</script>
```

In Vite, webpack or a Next.js client component, import from `"kanti-tts"`. Importing the module during server rendering is safe. Call `speak` in the click, tap or key handler. Without an active gesture the browser API rejects with `KantiError` code `GESTURE`. Use a browser with Web Audio, module workers and DecompressionStream. Allow blob workers and WebAssembly in your content security policy.

```js
import { say, stream, wav, sampleRate } from "kanti-tts"
const pcm = await say("Good morning.")
console.log(pcm.length / sampleRate)
const file = wav(pcm)
await stream("Good evening.", part => console.log(part.length))
```

- `say(text, seed?)` returns a promise for signed 16-bit mono samples in an `Int16Array`. The sample rate is 24000 Hz.
- `stream(text, onSamples, seed?)` sends owned chunks to a synchronous callback. It resolves after the last chunk.
- `speak(text, seed?)` plays the sentence and resolves when playback ends. Node, Deno and Bun use afplay, aplay or Windows PowerShell. For local playback grant Deno subprocess access and access to temporary files.
- `wav(pcm)` returns WAV bytes. The default seed is `0x5EED1234`. Blank text and invalid seeds reject with codes `TEXT` and `SEED`.

For Node 18+ and Bun, use the same imports. For Deno use `import { say } from "npm:kanti-tts@1"`. Use `say` or `stream` for server audio. With the package installed, run `npx kanti-tts "Hello there." out.wav`. A global install gives you `kanti-tts "Hello there." out.wav`.

To rebuild from the [SDK repository](https://github.com/kantiai/kanti-sdk), run `npm/build.sh` with LLVM Clang and wasm-ld on your path. Set `CLANG` to select the compiler. Ship LICENSE, NOTICE and CMUDICT-LICENSE with the voice.

For a ready-made button, import `"kanti-tts/element"` and write `<kanti-say text="Hello there."></kanti-say>`.
