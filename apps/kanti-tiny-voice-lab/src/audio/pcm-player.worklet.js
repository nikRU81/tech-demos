class PcmPlayerProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.pcm = new Float32Array(0);
    this.index = 0;
    this.playing = false;
    this.port.onmessage = (event) => {
      const data = event.data;
      if (data.type === "load") {
        this.pcm = data.pcm;
        this.index = 0;
        this.playing = false;
      } else if (data.type === "play") {
        this.playing = true;
      } else if (data.type === "stop") {
        this.playing = false;
        this.index = 0;
        this.port.postMessage({ type: "progress", index: 0, done: true });
      }
    };
  }

  process(_inputs, outputs) {
    const output = outputs[0][0];
    if (!output) return true;
    if (!this.playing) {
      output.fill(0);
      return true;
    }
    for (let i = 0; i < output.length; i++) {
      if (this.index >= this.pcm.length) {
        output[i] = 0;
        this.playing = false;
        this.port.postMessage({
          type: "progress",
          index: this.pcm.length,
          done: true,
        });
        for (let j = i + 1; j < output.length; j++) output[j] = 0;
        return true;
      }
      output[i] = this.pcm[this.index++];
    }
    this.port.postMessage({
      type: "progress",
      index: this.index,
      done: false,
    });
    return true;
  }
}

registerProcessor("pcm-player", PcmPlayerProcessor);
