// Generates lightweight, offline-safe playable WAV data URLs so sample audio tracks
// never depend on external URLs that can return 404 or get blocked by firewalls.

function createChordWavDataUrl(
  frequencies: number[],
  durationSeconds: number = 3,
  pulseHz: number = 0.5,
  sampleRate: number = 11025
): string {
  const numSamples = Math.floor(sampleRate * durationSeconds);
  const bytes = new Uint8Array(44 + numSamples * 2);
  const view = new DataView(bytes.buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      bytes[offset + i] = str.charCodeAt(i);
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  const fadeSamples = Math.min(Math.floor(sampleRate * 0.15), Math.floor(numSamples / 4));
  const ampScale = 0.25 / Math.max(1, frequencies.length);

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const pulse = 0.65 + 0.35 * Math.sin(2 * Math.PI * pulseHz * t);
    let sum = 0;
    for (let f = 0; f < frequencies.length; f++) {
      sum += Math.sin(2 * Math.PI * frequencies[f] * t);
    }
    let env = 1;
    if (i < fadeSamples) env = i / fadeSamples;
    else if (i > numSamples - fadeSamples) env = (numSamples - i) / fadeSamples;

    const sample = Math.max(-1, Math.min(1, sum * ampScale * pulse * env));
    view.setInt16(44 + i * 2, Math.floor(sample * 32767), true);
  }

  let binary = '';
  const chunk = 0x4000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return `data:audio/wav;base64,${btoa(binary)}`;
}

const cachedUrls: Record<string, string> = {};

export function getSampleAudioDataUrl(variant: 'pad' | 'vocal' | 'pulse' | 'rain'): string {
  if (cachedUrls[variant]) return cachedUrls[variant];
  switch (variant) {
    case 'vocal':
      cachedUrls[variant] = createChordWavDataUrl([261.63, 329.63, 392.0], 3.2, 1.4);
      break;
    case 'pulse':
      cachedUrls[variant] = createChordWavDataUrl([110, 164.81, 220, 277.18], 3.2, 2.1);
      break;
    case 'rain':
      cachedUrls[variant] = createChordWavDataUrl([196.0, 246.94, 293.66, 392.0], 3.5, 0.35);
      break;
    case 'pad':
    default:
      cachedUrls[variant] = createChordWavDataUrl([220.0, 261.63, 329.63, 392.0], 3.5, 0.5);
      break;
  }
  return cachedUrls[variant];
}
