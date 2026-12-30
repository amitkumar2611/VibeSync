import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const output = join(root, "public", "music");
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
const scores = [
  {
    title: "Quiet water",
    bpm: 84,
    root: 60,
    chords: [0, 9, 5, 7],
    melody: [0, 7, 4, 12, 9, 4, 7, 2],
    voice: "keys",
    drive: 0.15,
  },
  {
    title: "Afterglow",
    bpm: 78,
    root: 62,
    chords: [0, 5, 9, 7],
    melody: [4, 7, 12, 7, 2, 9, 5, 4],
    voice: "pluck",
    drive: 0.2,
  },
  {
    title: "Open road",
    bpm: 108,
    root: 57,
    chords: [0, 7, 5, 0],
    melody: [0, 4, 7, 9, 12, 7, 4, 2],
    voice: "pluck",
    drive: 0.65,
  },
  {
    title: "Dance lights",
    bpm: 128,
    root: 60,
    chords: [9, 5, 0, 7],
    melody: [7, 12, 9, 4, 7, 2, 4, 12],
    voice: "bright",
    drive: 1,
  },
  {
    title: "Midnight",
    bpm: 96,
    root: 57,
    chords: [9, 5, 0, 7],
    melody: [0, 7, 2, 9, 4, 12, 7, 4],
    voice: "pad",
    drive: 0.35,
  },
];

function synthesize(score) {
  const sampleRate = 48000;
  const beat = 60 / score.bpm;
  const duration = beat * 48;
  const frames = Math.ceil(duration * sampleRate);
  const samples = new Float32Array(frames * 2);
  const voice = (note, start, length, volume, kind, pan = 0) => {
    const frequency = 440 * 2 ** ((note - 69) / 12);
    const offset = Math.round(start * sampleRate);
    const count = Math.min(Math.ceil(length * sampleRate), frames - offset);
    const left = Math.sqrt((1 - pan) / 2);
    const right = Math.sqrt((1 + pan) / 2);
    for (let frame = 0; frame < count; frame++) {
      const time = frame / sampleRate;
      const phase = 2 * Math.PI * frequency * time;
      const attack = Math.min(1, time / (kind === "pad" ? 0.18 : 0.012));
      const release = Math.min(1, (length - time) / 0.12);
      const decay = Math.exp(
        -time * (kind === "pad" ? 0.7 : kind === "pluck" ? 3.5 : 2),
      );
      const waveform =
        Math.sin(phase) +
        0.22 * Math.sin(phase * 2) +
        (kind === "bright" ? 0.16 : 0.06) * Math.sin(phase * 3);
      const value = waveform * attack * release * decay * volume;
      samples[(offset + frame) * 2] += value * left;
      samples[(offset + frame) * 2 + 1] += value * right;
    }
  };
  let seed = score.root * 7919 + score.bpm;
  const percussion = (start, kind, volume) => {
    const count = Math.floor(sampleRate * (kind === "kick" ? 0.24 : 0.1));
    const offset = Math.round(start * sampleRate);
    for (let frame = 0; frame < count && offset + frame < frames; frame++) {
      const time = frame / sampleRate;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const noise = seed / 2147483648 - 1;
      const value =
        volume *
        (kind === "kick"
          ? Math.sin(
              2 * Math.PI * (52 * time + 2 * (1 - Math.exp(-30 * time))),
            ) * Math.exp(-20 * time)
          : noise * Math.exp(-time * (kind === "hat" ? 80 : 35)));
      samples[(offset + frame) * 2] += value;
      samples[(offset + frame) * 2 + 1] += value;
    }
  };
  for (let bar = 0; bar < 12; bar++) {
    const chord = score.chords[bar % score.chords.length];
    const notes = [0, chord === 9 ? 3 : 4, 7];
    notes.forEach((interval, index) =>
      voice(
        score.root + chord + interval,
        (bar * 4 + index * 0.06) * beat,
        beat * 3.8,
        0.12,
        "pad",
        (index - 1) * 0.35,
      ),
    );
    for (let step = 0; step < 8; step++) {
      const time = (bar * 4 + step / 2) * beat;
      voice(
        score.root + 12 + score.melody[(bar * 3 + step) % score.melody.length],
        time,
        beat * 0.9,
        0.19,
        score.voice,
        step % 2 ? 0.2 : -0.2,
      );
      if (step % 2 === 0)
        voice(score.root - 12 + chord, time, beat * 0.8, 0.19, "keys");
      percussion(time, "hat", score.drive * 0.035);
      if (step % 4 === 0) percussion(time, "kick", score.drive * 0.28);
      if (step % 4 === 2) percussion(time, "snare", score.drive * 0.07);
    }
  }
  let peak = 0;
  for (const value of samples) peak = Math.max(peak, Math.abs(value));
  const data = Buffer.alloc(samples.length * 2 + 44);
  data.write("RIFF", 0);
  data.writeUInt32LE(data.length - 8, 4);
  data.write("WAVEfmt ", 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(2, 22);
  data.writeUInt32LE(sampleRate, 24);
  data.writeUInt32LE(sampleRate * 4, 28);
  data.writeUInt16LE(4, 32);
  data.writeUInt16LE(16, 34);
  data.write("data", 36);
  data.writeUInt32LE(data.length - 44, 40);
  for (let frame = 0; frame < frames; frame++) {
    const fade = Math.min(
      1,
      frame / sampleRate / 0.1,
      (frames - frame) / sampleRate / 0.2,
    );
    for (let channel = 0; channel < 2; channel++)
      data.writeInt16LE(
        Math.round(
          ((samples[frame * 2 + channel] * fade * 0.72) / peak) * 32767,
        ),
        44 + (frame * 2 + channel) * 2,
      );
  }
  return { data, duration };
}

function verify() {
  const manifest = JSON.parse(
    readFileSync(join(output, "rights.json"), "utf8"),
  );
  assert.equal(manifest.schemaVersion, 1);
  assert.equal(
    manifest.sourceSha256,
    digest(readFileSync(fileURLToPath(import.meta.url))),
  );
  assert.equal(manifest.tracks.length, scores.length);
  for (const [index, track] of manifest.tracks.entries()) {
    assert.equal(track.file, `${index}.mp3`);
    assert.equal(track.sha256, digest(readFileSync(join(output, track.file))));
    assert.equal(track.license, "ISC");
    assert.equal(track.synchronization, true);
    assert.equal(track.distribution, true);
    assert.equal(track.commercialUse, true);
    assert.equal(track.thirdPartySamples, false);
  }
  console.log(
    `Verified ${manifest.tracks.length} synthesized tracks and their rights records.`,
  );
}

if (!process.argv.includes("--verify")) {
  mkdirSync(output, { recursive: true });
  const work = mkdtempSync(join(tmpdir(), "vibesync-music-"));
  try {
    const tracks = scores.map((score, index) => {
      const source = synthesize(score);
      const wave = join(work, `${index}.wav`);
      const file = `${index}.mp3`;
      writeFileSync(wave, source.data);
      execFileSync("ffmpeg", [
        "-nostdin",
        "-v",
        "error",
        "-y",
        "-i",
        wave,
        "-map_metadata",
        "-1",
        "-codec:a",
        "libmp3lame",
        "-b:a",
        "160k",
        join(output, file),
      ]);
      return {
        id: index,
        title: score.title,
        file,
        bpm: score.bpm,
        duration: source.duration,
        sha256: digest(readFileSync(join(output, file))),
        license: "ISC",
        licenseDocument: "MUSIC_LICENSING.md",
        synchronization: true,
        distribution: true,
        commercialUse: true,
        thirdPartySamples: false,
        provenance:
          "New programmatic composition and synthesized master; no imported recordings, samples or existing song melodies.",
      };
    });
    writeFileSync(
      join(output, "rights.json"),
      JSON.stringify(
        {
          schemaVersion: 1,
          source: "scripts/build-music.mjs",
          sourceSha256: digest(readFileSync(fileURLToPath(import.meta.url))),
          tracks,
        },
        null,
        2,
      ) + "\n",
    );
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}
verify();
