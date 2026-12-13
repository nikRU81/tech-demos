"""Regenerate the offline voice assets. See README for the two local Piper models."""
import json
from pathlib import Path
import subprocess
import sys
import wave
import os

from piper_tts import PiperVoice

root = Path(__file__).resolve().parents[1]
lines = json.loads((root / 'src/lines.json').read_text())
output = root / '.local/voice'
output.mkdir(parents=True, exist_ok=True)
scratch = root / '.local/speech'
scratch.mkdir(parents=True, exist_ok=True)
models = Path(os.environ.get('ORBITA_VOICES', root / '.local/voices'))
selected = set(sys.argv[1:]) or set(lines)
if selected - lines.keys():
    raise ValueError(selected - lines.keys())
for role, name in [('ЦУП', 'irina'), ('ЭФИР', 'denis')]:
    if not any(lines[k][0] == role for k in selected):
        continue
    model = PiperVoice.load(models / f'ru_RU-{name}-medium.onnx')
    # A narrow, slightly compressed intercom and a wider studio channel.
    channel = ('highpass=f=340,lowpass=f=3400,equalizer=f=1650:t=q:w=1:g=3'
               if role == 'ЦУП' else 'highpass=f=90,lowpass=f=9500')
    filters = (f'{channel},atempo=1.09,acompressor=threshold=0.1:ratio=3:attack=8:release=100,'
               'loudnorm=I=-16:TP=-2:LRA=7,aresample=24000')
    for key, (speaker, line) in lines.items():
        if speaker != role or key not in selected:
            continue
        wav = scratch / f'{key}.wav'
        with wave.open(str(wav), 'wb') as audio:
            model.synthesize_wav(line, audio)
        chain = filters
        if key.startswith('count') or key == 'liftoff':
            trim = 'silenceremove=start_periods=1:start_duration=0.012:start_threshold=-48dB:start_silence=0.03'
            chain = f'{trim},areverse,{trim},areverse,{filters}'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-af', chain, '-ac', '1',
                        '-codec:a', 'libmp3lame', '-b:a', '80k', output / f'{key}.mp3'], check=True)
    print(role, len(list(output.glob('*.mp3'))), flush=True)
