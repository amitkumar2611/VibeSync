(function (root) {
  "use strict";

  let sequence = 0;
  const maximumDuration = 180;
  const minimumClip = 0.25;
  const copy = (value) => JSON.parse(JSON.stringify(value));
  const id = () =>
    root.crypto?.randomUUID?.() || `reel-${Date.now()}-${++sequence}`;
  const clamp = (value, minimum, maximum) =>
    Math.min(maximum, Math.max(minimum, value));

  function duration(project) {
    return (
      Math.round(
        project.clips.reduce((total, clip) => total + clip.duration, 0) *
          1000000,
      ) / 1000000
    );
  }

  function capacity(clip) {
    return clip.kind === "video"
      ? Math.max(0, (clip.out - clip.in) / clip.speed)
      : maximumDuration;
  }

  function fit(project, seconds) {
    const target = Number(seconds);
    if (
      !Number.isFinite(target) ||
      target < minimumClip ||
      target > maximumDuration
    )
      throw new Error("Choose a reel length between 0.25 and 180 seconds.");
    if (!project.clips.length) throw new Error("Add at least one clip.");
    if (target < project.clips.length * minimumClip)
      throw new Error("Allow at least 0.25 seconds for each clip.");
    if (
      project.clips.reduce((total, clip) => total + capacity(clip), 0) <
      target - 0.001
    )
      throw new Error(
        "The selected videos are too short. Add photos or shorten the reel.",
      );
    let remaining = target;
    let available = project.clips.map((clip, index) => index);
    const lengths = project.clips.map(() => 0);
    while (available.length) {
      const share = remaining / available.length;
      const limited = available.filter(
        (index) => capacity(project.clips[index]) < share,
      );
      if (!limited.length) {
        for (const index of available) lengths[index] = share;
        break;
      }
      for (const index of limited) {
        lengths[index] = capacity(project.clips[index]);
        remaining -= lengths[index];
      }
      available = available.filter((index) => !limited.includes(index));
    }
    project.clips.forEach((clip, index) => {
      clip.duration = lengths[index];
    });
    return project;
  }

  function create(media, seconds = 30) {
    if (!Array.isArray(media) || !media.length || media.length > 12)
      throw new Error("Choose between 1 and 12 media files.");
    const project = {
      version: 2,
      id: id(),
      name: "Untitled reel",
      ratio: "9:16",
      resolution: 720,
      fps: 30,
      mode: "auto",
      audio: { bed: 0, offset: 0, volume: 0.75, original: 0, fade: true },
      clips: media.map((item) => {
        const sourceDuration = item.video
          ? Number(item.duration)
          : maximumDuration;
        if (!Number.isFinite(sourceDuration) || sourceDuration < minimumClip)
          throw new Error("Each video must be at least 0.25 seconds long.");
        return {
          id: id(),
          mediaId: item.id,
          name: item.name || (item.video ? "Video" : "Photo"),
          kind: item.video ? "video" : "photo",
          in: 0,
          out: sourceDuration,
          duration: Math.min(3, sourceDuration),
          speed: 1,
          animation: item.video ? "none" : "zoom",
          transition: "crossfade",
          transitionDuration: 0.4,
          zoom: 1,
          panX: 0,
          panY: 0,
          rotation: 0,
          brightness: 1,
          contrast: 1,
          saturation: 1,
          text: "",
          textColor: "#ffffff",
        };
      }),
    };
    return fit(project, seconds);
  }

  function locate(project, seconds) {
    const time = clamp(
      Number(seconds) || 0,
      0,
      Math.max(0, duration(project) - 0.000001),
    );
    let start = 0;
    for (const [index, clip] of project.clips.entries()) {
      if (time < start + clip.duration)
        return {
          clip,
          index,
          start,
          local: time - start,
          progress: (time - start) / clip.duration,
        };
      start += clip.duration;
    }
    return null;
  }

  function move(project, from, to) {
    if (
      !Number.isInteger(from) ||
      !Number.isInteger(to) ||
      from < 0 ||
      to < 0 ||
      from >= project.clips.length ||
      to >= project.clips.length
    )
      throw new Error("Choose a valid clip position.");
    project.clips.splice(to, 0, project.clips.splice(from, 1)[0]);
    return project;
  }

  function split(project, seconds) {
    const position = locate(project, seconds);
    if (
      !position ||
      position.local < minimumClip ||
      position.clip.duration - position.local < minimumClip
    )
      throw new Error(
        "Place the playhead at least 0.25 seconds from either clip edge.",
      );
    if (project.clips.length >= 60)
      throw new Error("A reel can contain at most 60 clips.");
    const original = position.clip;
    const next = {
      ...copy(original),
      id: id(),
      duration: original.duration - position.local,
    };
    original.duration = position.local;
    if (original.kind === "video") {
      next.in = original.in + position.local * original.speed;
      original.out = next.in;
    }
    project.clips.splice(position.index + 1, 0, next);
    return project;
  }

  function duplicate(project, index) {
    const clip = project.clips[index];
    if (!clip) throw new Error("Select a clip first.");
    if (
      project.clips.length >= 60 ||
      duration(project) + clip.duration > maximumDuration
    )
      throw new Error("This would exceed the 60-clip or 180-second limit.");
    project.clips.splice(index + 1, 0, { ...copy(clip), id: id() });
    return project;
  }

  function remove(project, index) {
    if (project.clips.length < 2)
      throw new Error("Keep at least one clip in the reel.");
    if (!project.clips[index]) throw new Error("Select a clip first.");
    project.clips.splice(index, 1);
    return project;
  }

  function dimensions(project, preview = false) {
    const parts = String(project.ratio).split(":").map(Number);
    const aspect = parts[0] / parts[1];
    if (
      parts.length !== 2 ||
      parts.some((part) => !Number.isFinite(part) || part <= 0) ||
      aspect < 1 / 3 ||
      aspect > 3
    )
      throw new Error("Use an aspect ratio between 1:3 and 3:1.");
    const edge = preview ? 360 : Number(project.resolution);
    if (![360, 720, 1080, 2160].includes(edge))
      throw new Error("Choose 720p, 1080p, or 4K.");
    const even = (value) => Math.round(value / 2) * 2;
    return {
      width: even(edge * Math.max(1, aspect)),
      height: even(edge / Math.min(1, aspect)),
    };
  }

  function exportBudget(project, native = false) {
    const videoBitrate = Math.round(
      (project.quality === "compact"
        ? 2500000
        : project.quality === "high"
          ? 8000000
          : 4500000) *
        (project.resolution / 720) ** 2,
    );
    const maximumBytes = (native ? 128 : 256) * 1024 * 1024;
    const estimatedBytes = Math.ceil(
      ((videoBitrate + 128000) * duration(project)) / 8,
    );
    return {
      videoBitrate,
      maximumBytes,
      estimatedBytes,
      fits: estimatedBytes * 1.1 < maximumBytes,
    };
  }

  function align(project, beats) {
    if (
      !Array.isArray(beats) ||
      !beats.some((beat) => Number.isFinite(beat) && beat > 0)
    )
      throw new Error("No usable beat estimate is available for this audio.");
    const total = duration(project);
    const boundaries = [0];
    let original = 0;
    for (const clip of project.clips.slice(0, -1)) {
      original += clip.duration;
      const candidates = beats.filter(
        (beat) =>
          Number.isFinite(beat) &&
          Math.abs(beat - original) <= 0.4 &&
          beat - boundaries.at(-1) >= minimumClip,
      );
      candidates.sort(
        (left, right) => Math.abs(left - original) - Math.abs(right - original),
      );
      boundaries.push(candidates[0] ?? original);
    }
    boundaries.push(total);
    const lengths = project.clips.map(
      (clip, index) => boundaries[index + 1] - boundaries[index],
    );
    if (
      lengths.some(
        (length, index) =>
          length < minimumClip ||
          length > capacity(project.clips[index]) + 0.001,
      )
    )
      throw new Error(
        "These beat positions exceed the available video footage. Trim less or add photos.",
      );
    project.clips.forEach((clip, index) => {
      clip.duration = lengths[index];
    });
    return project;
  }

  class History {
    constructor(project) {
      this.current = copy(project);
      this.past = [];
      this.future = [];
    }
    apply(change) {
      const next = copy(this.current);
      change(next);
      if (JSON.stringify(next) === JSON.stringify(this.current))
        return copy(this.current);
      this.past.push(this.current);
      if (this.past.length > 40) this.past.shift();
      this.future = [];
      this.current = next;
      return copy(next);
    }
    undo() {
      if (this.past.length) {
        this.future.push(this.current);
        this.current = this.past.pop();
      }
      return copy(this.current);
    }
    redo() {
      if (this.future.length) {
        this.past.push(this.current);
        this.current = this.future.pop();
      }
      return copy(this.current);
    }
  }

  const api = {
    create,
    fit,
    locate,
    move,
    split,
    duplicate,
    remove,
    dimensions,
    exportBudget,
    align,
    History,
    duration,
    capacity,
    copy,
    id,
    clamp,
    maximumDuration,
    minimumClip,
  };
  root.VibeReel = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
