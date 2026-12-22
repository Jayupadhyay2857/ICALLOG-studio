/**
 * Real Client-Side Web Audio API Buffer Utilities
 * Handles waveform peak extraction, trimming, deleting middle segments,
 * silencing, reversing, fade-in/out, gain, merging/appending, and 16-bit PCM WAV export.
 */

export function getAudioContext(): AudioContext {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  return new AudioCtx();
}

export async function decodeAudioFile(file: File): Promise<AudioBuffer> {
  const ctx = getAudioContext();
  try {
    const arrayBuffer = await file.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    return decoded;
  } finally {
    if (ctx.state !== 'closed') {
      ctx.close().catch(() => {});
    }
  }
}

export function extractWaveformPeaks(buffer: AudioBuffer, bars = 240): number[] {
  const channelData = buffer.getChannelData(0);
  const blockSize = Math.max(1, Math.floor(channelData.length / bars));
  const peaks: number[] = [];
  let maxPeak = 0.001;

  for (let i = 0; i < bars; i++) {
    const start = i * blockSize;
    let sum = 0;
    const end = Math.min(start + blockSize, channelData.length);
    for (let j = start; j < end; j++) {
      const v = Math.abs(channelData[j]);
      if (v > sum) sum = v;
    }
    peaks.push(sum);
    if (sum > maxPeak) maxPeak = sum;
  }

  return peaks.map((p) => p / maxPeak);
}

export function sliceAudioBuffer(
  buffer: AudioBuffer,
  startSec: number,
  endSec: number
): AudioBuffer {
  const sampleRate = buffer.sampleRate;
  const startSample = Math.max(0, Math.min(buffer.length, Math.floor(startSec * sampleRate)));
  const endSample = Math.max(startSample + 1, Math.min(buffer.length, Math.floor(endSec * sampleRate)));
  const newLength = Math.max(1, endSample - startSample);

  const ctx = getAudioContext();
  const output = ctx.createBuffer(buffer.numberOfChannels, newLength, sampleRate);
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const src = buffer.getChannelData(ch);
    const dst = output.getChannelData(ch);
    dst.set(src.subarray(startSample, endSample));
  }
  ctx.close().catch(() => {});
  return output;
}

export function deleteAudioSegment(
  buffer: AudioBuffer,
  startSec: number,
  endSec: number
): AudioBuffer {
  const sampleRate = buffer.sampleRate;
  const startSample = Math.max(0, Math.min(buffer.length, Math.floor(startSec * sampleRate)));
  const endSample = Math.max(startSample, Math.min(buffer.length, Math.floor(endSec * sampleRate)));
  const cutLength = endSample - startSample;
  if (cutLength <= 0 || cutLength >= buffer.length) {
    return buffer;
  }

  const newLength = buffer.length - cutLength;
  const ctx = getAudioContext();
  const output = ctx.createBuffer(buffer.numberOfChannels, newLength, sampleRate);

  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const src = buffer.getChannelData(ch);
    const dst = output.getChannelData(ch);
    dst.set(src.subarray(0, startSample), 0);
    dst.set(src.subarray(endSample), startSample);
  }
  ctx.close().catch(() => {});
  return output;
}

export function silenceAudioSegment(
  buffer: AudioBuffer,
  startSec: number,
  endSec: number
): AudioBuffer {
  const sampleRate = buffer.sampleRate;
  const startSample = Math.max(0, Math.min(buffer.length, Math.floor(startSec * sampleRate)));
  const endSample = Math.max(startSample, Math.min(buffer.length, Math.floor(endSec * sampleRate)));

  const ctx = getAudioContext();
  const output = ctx.createBuffer(buffer.numberOfChannels, buffer.length, sampleRate);

  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const src = buffer.getChannelData(ch);
    const dst = output.getChannelData(ch);
    dst.set(src);
    for (let i = startSample; i < endSample; i++) {
      dst[i] = 0;
    }
  }
  ctx.close().catch(() => {});
  return output;
}

export function reverseAudioBuffer(buffer: AudioBuffer): AudioBuffer {
  const ctx = getAudioContext();
  const output = ctx.createBuffer(buffer.numberOfChannels, buffer.length, buffer.sampleRate);
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const src = buffer.getChannelData(ch);
    const dst = output.getChannelData(ch);
    for (let i = 0; i < buffer.length; i++) {
      dst[i] = src[buffer.length - 1 - i];
    }
  }
  ctx.close().catch(() => {});
  return output;
}

export function appendAudioBuffers(a: AudioBuffer, b: AudioBuffer): AudioBuffer {
  const sampleRate = a.sampleRate;
  const channels = Math.max(a.numberOfChannels, b.numberOfChannels);
  const resampledBLength = Math.round(b.duration * sampleRate);
  const totalLength = a.length + resampledBLength;

  const ctx = getAudioContext();
  const output = ctx.createBuffer(channels, totalLength, sampleRate);

  for (let ch = 0; ch < channels; ch++) {
    const dst = output.getChannelData(ch);
    const srcA = a.getChannelData(Math.min(ch, a.numberOfChannels - 1));
    dst.set(srcA, 0);

    const srcB = b.getChannelData(Math.min(ch, b.numberOfChannels - 1));
    if (b.sampleRate === sampleRate) {
      dst.set(srcB, a.length);
    } else {
      const ratio = b.sampleRate / sampleRate;
      for (let i = 0; i < resampledBLength; i++) {
        const idx = Math.min(srcB.length - 1, Math.floor(i * ratio));
        dst[a.length + i] = srcB[idx];
      }
    }
  }
  ctx.close().catch(() => {});
  return output;
}

export function applyGainAndFades(
  buffer: AudioBuffer,
  gainMultiplier: number,
  fadeInSec: number,
  fadeOutSec: number
): AudioBuffer {
  const sampleRate = buffer.sampleRate;
  const fadeInSamples = Math.min(buffer.length, Math.max(0, Math.floor(fadeInSec * sampleRate)));
  const fadeOutSamples = Math.min(buffer.length, Math.max(0, Math.floor(fadeOutSec * sampleRate)));

  const ctx = getAudioContext();
  const output = ctx.createBuffer(buffer.numberOfChannels, buffer.length, sampleRate);

  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const src = buffer.getChannelData(ch);
    const dst = output.getChannelData(ch);
    for (let i = 0; i < buffer.length; i++) {
      let env = gainMultiplier;
      if (fadeInSamples > 0 && i < fadeInSamples) {
        env *= i / fadeInSamples;
      }
      if (fadeOutSamples > 0 && i > buffer.length - fadeOutSamples) {
        env *= (buffer.length - i) / fadeOutSamples;
      }
      dst[i] = Math.max(-1, Math.min(1, src[i] * env));
    }
  }
  ctx.close().catch(() => {});
  return output;
}

export function audioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataLength = buffer.length * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataLength);
  const view = new DataView(arrayBuffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) {
      view.setUint8(offset + i, s.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataLength, true);

  const channels: Float32Array[] = [];
  for (let ch = 0; ch < numChannels; ch++) {
    channels.push(buffer.getChannelData(ch));
  }

  let offset = 44;
  for (let i = 0; i < buffer.length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channels[ch][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

export function createDemoBeatBuffer(durationSec = 10, bpm = 122): AudioBuffer {
  const sampleRate = 44100;
  const totalSamples = Math.floor(sampleRate * durationSec);
  const ctx = getAudioContext();
  const buffer = ctx.createBuffer(2, totalSamples, sampleRate);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);

  const beatSamples = (60 / bpm) * sampleRate;
  const notes = [220, 261.63, 329.63, 392.0, 293.66, 349.23];

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const beatPos = (i % beatSamples) / beatSamples;
    const kick = Math.exp(-beatPos * 16) * Math.sin(2 * Math.PI * (55 + 90 * Math.exp(-beatPos * 20)) * beatPos);
    const barIdx = Math.floor(t / 1.5) % notes.length;
    const freq = notes[barIdx];
    const pad =
      0.22 * Math.sin(2 * Math.PI * freq * t) +
      0.12 * Math.sin(2 * Math.PI * freq * 1.5 * t) +
      0.06 * Math.sin(2 * Math.PI * freq * 2 * t);
    const hihat = beatPos > 0.48 && beatPos < 0.56 ? (Math.random() * 2 - 1) * Math.exp(-(beatPos - 0.48) * 60) * 0.25 : 0;

    const val = Math.max(-0.95, Math.min(0.95, kick * 0.55 + pad + hihat));
    left[i] = val;
    right[i] = Math.max(-0.95, Math.min(0.95, val * 0.94 + pad * 0.08));
  }

  ctx.close().catch(() => {});
  return buffer;
}

export function formatTimeMMSS(sec: number): string {
  const safe = Math.max(0, Number.isFinite(sec) ? sec : 0);
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  const whole = Math.floor(rem);
  const tenths = Math.floor((rem - whole) * 10);
  return `${mins.toString().padStart(2, '0')}:${whole.toString().padStart(2, '0')}.${tenths}`;
}
