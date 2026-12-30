import workletUrl from "./pcm-player.worklet.js?url";
import { SAMPLE_RATE } from "../engine/kantiRunner.ts";

export type PlayheadListener = (index: number, done: boolean) => void;

export class PcmPlayer {
  private context: AudioContext | null = null;
  private node: AudioWorkletNode | null = null;
  private ready: Promise<void> | null = null;
  private listener: PlayheadListener | null = null;

  onPlayhead(listener: PlayheadListener | null) {
    this.listener = listener;
  }

  async ensure(): Promise<void> {
    if (this.ready) return this.ready;
    this.ready = this.boot();
    return this.ready;
  }

  private async boot() {
    const context = new AudioContext({ sampleRate: SAMPLE_RATE });
    await context.audioWorklet.addModule(workletUrl);
    const node = new AudioWorkletNode(context, "pcm-player", {
      numberOfInputs: 0,
      numberOfOutputs: 1,
      outputChannelCount: [1],
    });
    node.connect(context.destination);
    node.port.onmessage = (event: MessageEvent<{ type: string; index: number; done: boolean }>) => {
      if (event.data.type === "progress") {
        this.listener?.(event.data.index, event.data.done);
      }
    };
    this.context = context;
    this.node = node;
  }

  async play(samples: Float32Array) {
    await this.ensure();
    if (!this.context || !this.node) throw new Error("AudioWorklet is unavailable.");
    if (this.context.state !== "running") await this.context.resume();
    this.node.port.postMessage({ type: "load", pcm: samples });
    this.node.port.postMessage({ type: "play" });
  }

  stop() {
    this.node?.port.postMessage({ type: "stop" });
  }
}
