// VibeSync Creative Director: deterministic, on-device creative decisions
// derived from the local media analysis. No network, no DOM, Node-testable.
(function (root) {
  "use strict";

  const model = root.VibeReel;
  const clamp = (value, minimum, maximum) =>
    Math.min(maximum, Math.max(minimum, value));
  const round = (value, places = 2) => Number(Number(value).toFixed(places));

  // Conservative destination specifications. The application has no live
  // feed of platform rules; the review date is shown to the user so the
  // destination app remains the final authority before posting.
  const platforms = {
    "Instagram Reel": { ratio: "9:16", max: 90, ideal: [12, 30] },
    "Instagram Story": { ratio: "9:16", max: 60, ideal: [6, 15] },
    "Instagram Post": { ratio: "4:5", max: 60, ideal: [10, 30] },
    "Facebook Reel": { ratio: "9:16", max: 90, ideal: [12, 30] },
    "Facebook Story": { ratio: "9:16", max: 20, ideal: [6, 15] },
    "WhatsApp Status": { ratio: "9:16", max: 30, ideal: [8, 20] },
    "YouTube Shorts": { ratio: "9:16", max: 180, ideal: [15, 45] },
    Snapchat: { ratio: "9:16", max: 60, ideal: [6, 20] },
    TikTok: { ratio: "9:16", max: 180, ideal: [12, 45] },
    LinkedIn: { ratio: "16:9", max: 180, ideal: [15, 60] },
  };
  const specificationReview = "2026-12";
  function platformSpec(name) {
    const spec = platforms[name] || platforms["Instagram Reel"];
    return {
      name: platforms[name] ? name : "Instagram Reel",
      ratio: spec.ratio,
      maximumSeconds: spec.max,
      idealSeconds: spec.ideal.slice(),
      resolution: 1080,
      fps: 30,
      reviewed: specificationReview,
      verification:
        name === "YouTube Shorts"
          ? "Official duration/aspect guidance checked 2026-12-30"
          : name === "Instagram Reel"
            ? "Official aspect/resolution/FPS guidance checked 2026-12-30; duration is an app limit"
            : "Conservative app profile; destination account limits not verified",
      source:
        name === "YouTube Shorts"
          ? "https://support.google.com/youtube/answer/15424877"
          : name === "Instagram Reel"
            ? "https://help.instagram.com/1038071743007909"
            : null,
    };
  }

  // Each style is a complete editing recipe, not a filter name.
  const styles = [
    {
      id: "cinematic",
      label: "Cinematic",
      summary: "Slow push-ins, long crossfades and a gently contrasted grade.",
      photoSeconds: 3.4,
      videoSeconds: 5,
      animations: ["zoom", "zoom-out"],
      transition: "crossfade",
      transitionDuration: 0.7,
      grade: { brightness: 1, contrast: 1.06, saturation: 0.96 },
      musicMoods: ["Cinematic", "Emotional", "Classic"],
      musicPace: "Medium",
      slowMotion: true,
      fade: true,
      hashtags: ["cinematic", "filmlook", "storytelling"],
    },
    {
      id: "golden-hour",
      label: "Golden hour",
      summary: "Warm, soft light with unhurried pans and dreamy music.",
      photoSeconds: 3.2,
      videoSeconds: 4.5,
      animations: ["pan", "zoom"],
      transition: "crossfade",
      transitionDuration: 0.6,
      grade: { brightness: 1.03, contrast: 1.02, saturation: 1.05 },
      musicMoods: ["Dreamy", "Romantic", "Peaceful"],
      musicPace: "Gentle",
      fade: true,
      hashtags: ["goldenhour", "sunsetlight", "warmtones"],
    },
    {
      id: "travel-vlog",
      label: "Travel vlog",
      summary: "Quick establishing shots, slides between places, upbeat pace.",
      photoSeconds: 2.2,
      videoSeconds: 4,
      animations: ["zoom", "pan"],
      transition: "slide",
      transitionDuration: 0.4,
      grade: { brightness: 1.02, contrast: 1.04, saturation: 1.08 },
      musicMoods: ["Travel", "Energetic", "Family"],
      musicPace: "Medium",
      fade: true,
      hashtags: ["travel", "wanderlust", "traveldiaries"],
    },
    {
      id: "romantic",
      label: "Romantic",
      summary: "Soft zoom-outs, long dissolves and gentle strings.",
      photoSeconds: 3.6,
      videoSeconds: 5,
      animations: ["zoom-out", "zoom"],
      transition: "crossfade",
      transitionDuration: 0.8,
      grade: { brightness: 1.03, contrast: 1, saturation: 1.02 },
      musicMoods: ["Romantic", "Dreamy", "Emotional"],
      musicPace: "Gentle",
      slowMotion: true,
      fade: true,
      hashtags: ["love", "together", "romantic"],
    },
    {
      id: "emotional",
      label: "Emotional",
      summary: "Held frames, restrained colour and slow-motion moments.",
      photoSeconds: 3.8,
      videoSeconds: 5.5,
      animations: ["zoom", "none"],
      transition: "crossfade",
      transitionDuration: 0.9,
      grade: { brightness: 1, contrast: 1.03, saturation: 0.9 },
      musicMoods: ["Emotional", "Peaceful", "Classic"],
      musicPace: "Gentle",
      slowMotion: true,
      fade: true,
      hashtags: ["moments", "feelings", "memories"],
    },
    {
      id: "family-memories",
      label: "Family memories",
      summary: "Chronological order, gentle pans and warm, natural colour.",
      photoSeconds: 3,
      videoSeconds: 4.5,
      animations: ["pan", "zoom"],
      transition: "crossfade",
      transitionDuration: 0.6,
      grade: { brightness: 1.02, contrast: 1.01, saturation: 1.03 },
      musicMoods: ["Family", "Emotional", "Peaceful"],
      musicPace: "Gentle",
      chronological: true,
      originalAudio: 0.6,
      fade: true,
      hashtags: ["family", "familytime", "memories"],
    },
    {
      id: "friendship",
      label: "Friendship",
      summary: "Lively slides, bright colour and a medium-fast beat.",
      photoSeconds: 2.4,
      videoSeconds: 4,
      animations: ["zoom", "pan"],
      transition: "slide",
      transitionDuration: 0.4,
      grade: { brightness: 1.02, contrast: 1.03, saturation: 1.08 },
      musicMoods: ["Family", "Party", "Travel"],
      musicPace: "Medium",
      originalAudio: 0.5,
      fade: true,
      hashtags: ["friends", "squad", "goodtimes"],
    },
    {
      id: "adventure",
      label: "Adventure",
      summary: "Fast cuts on the beat with punchy contrast.",
      photoSeconds: 1.8,
      videoSeconds: 3.5,
      animations: ["zoom", "zoom-out"],
      transition: "cut",
      transitionDuration: 0,
      grade: { brightness: 1.01, contrast: 1.08, saturation: 1.06 },
      musicMoods: ["Energetic", "Travel", "Party"],
      musicPace: "Fast",
      beatCut: true,
      fade: false,
      hashtags: ["adventure", "outdoors", "explore"],
    },
    {
      id: "festival",
      label: "Festival and celebration",
      summary: "Bright flashes between cuts and a party tempo.",
      photoSeconds: 1.9,
      videoSeconds: 3.5,
      animations: ["zoom", "zoom-out"],
      transition: "flash",
      transitionDuration: 0.3,
      grade: { brightness: 1.03, contrast: 1.05, saturation: 1.12 },
      musicMoods: ["Party", "Energetic", "Family"],
      musicPace: "Fast",
      beatCut: true,
      originalAudio: 0.4,
      fade: false,
      hashtags: ["celebration", "festival", "goodvibes"],
    },
    {
      id: "luxury",
      label: "Luxury",
      summary: "Unhurried zoom-outs, deep contrast and a cool, clean grade.",
      photoSeconds: 3.3,
      videoSeconds: 4.5,
      animations: ["zoom-out"],
      transition: "crossfade",
      transitionDuration: 0.5,
      grade: { brightness: 0.99, contrast: 1.1, saturation: 0.94 },
      musicMoods: ["Cinematic", "Classic", "Relaxing"],
      musicPace: "Medium",
      fade: true,
      hashtags: ["luxury", "elegant", "finerthings"],
    },
    {
      id: "vintage",
      label: "Vintage",
      summary: "Faded colour, softened contrast and slow dissolves.",
      photoSeconds: 3.2,
      videoSeconds: 4.5,
      animations: ["zoom", "pan"],
      transition: "crossfade",
      transitionDuration: 0.8,
      grade: { brightness: 1.04, contrast: 0.94, saturation: 0.78 },
      musicMoods: ["Classic", "Emotional", "Dreamy"],
      musicPace: "Gentle",
      fade: true,
      hashtags: ["vintage", "throwback", "nostalgia"],
    },
    {
      id: "documentary",
      label: "Documentary",
      summary: "Original order, natural colour and the original sound kept.",
      photoSeconds: 3,
      videoSeconds: 6,
      animations: ["none", "zoom"],
      transition: "cut",
      transitionDuration: 0,
      grade: { brightness: 1, contrast: 1.02, saturation: 1 },
      musicMoods: ["Peaceful", "Cinematic", "Relaxing"],
      musicPace: "Gentle",
      chronological: true,
      originalAudio: 0.9,
      fade: true,
      hashtags: ["documentary", "reallife", "behindthescenes"],
    },
    {
      id: "peaceful",
      label: "Peaceful and relaxing",
      summary: "Long, calm frames with the gentlest motion and soft fades.",
      photoSeconds: 4,
      videoSeconds: 6,
      animations: ["zoom", "pan"],
      transition: "crossfade",
      transitionDuration: 1,
      grade: { brightness: 1.02, contrast: 1, saturation: 1 },
      musicMoods: ["Peaceful", "Relaxing", "Dreamy"],
      musicPace: "Gentle",
      fade: true,
      hashtags: ["calm", "slowliving", "breathe"],
    },
    {
      id: "energetic",
      label: "Energetic",
      summary: "Beat-matched cuts, bold saturation and no lingering.",
      photoSeconds: 1.5,
      videoSeconds: 3,
      animations: ["zoom", "zoom-out"],
      transition: "cut",
      transitionDuration: 0,
      grade: { brightness: 1.02, contrast: 1.08, saturation: 1.12 },
      musicMoods: ["Energetic", "Party", "Travel"],
      musicPace: "Fast",
      beatCut: true,
      fade: false,
      hashtags: ["energy", "hype", "letsgo"],
    },
    {
      id: "minimal",
      label: "Minimal and elegant",
      summary: "Still frames, a single clean dissolve and quiet music.",
      photoSeconds: 3.6,
      videoSeconds: 5,
      animations: ["none"],
      transition: "crossfade",
      transitionDuration: 0.5,
      grade: { brightness: 1.01, contrast: 1.02, saturation: 0.98 },
      musicMoods: ["Peaceful", "Classic", "Cinematic"],
      musicPace: "Gentle",
      fade: true,
      hashtags: ["minimal", "simple", "clean"],
    },
    {
      id: "trending",
      label: "Trending pace",
      summary:
        "Short, beat-cut edit in the fast-paced format that short-video feeds favour. No live trend data is used.",
      photoSeconds: 1.4,
      videoSeconds: 2.6,
      animations: ["zoom", "zoom-out"],
      transition: "slide",
      transitionDuration: 0.25,
      grade: { brightness: 1.03, contrast: 1.07, saturation: 1.14 },
      musicMoods: ["Energetic", "Party", "Travel"],
      musicPace: "Fast",
      beatCut: true,
      maximumSeconds: 15,
      fade: false,
      hashtags: ["reels", "shorts", "viralvibes"],
    },
  ];
  const styleById = Object.fromEntries(
    styles.map((style) => [style.id, style]),
  );

  const sceneWords = {
    "Live performance": ["concert", "live music", "performance"],
    "Outdoor adventure": ["outdoors", "scenery", "adventure"],
    "Coast or water": ["water", "waterside", "nature"],
    "City architecture": ["city", "architecture", "skyline"],
    "Garden or flowers": ["flowers", "garden", "bloom"],
    "Celebration objects": ["celebration", "party", "festive"],
    Sport: ["sport", "game", "active"],
    "Food or dining": ["food", "dining", "foodie"],
    Pets: ["pets", "animals", "furryfriends"],
    "Road travel": ["roadtrip", "drive", "onTheRoad"],
    "Concentrated warm lights": ["lights", "nightlights", "glow"],
    Portrait: ["portrait", "moments", "cinematic"],
    "Group portrait": ["together", "moments", "memories"],
    "Wedding details": ["wedding", "celebration", "details"],
    Vehicle: ["drive", "motion", "cinematic"],
    Wildlife: ["nature", "wildlife", "outdoors"],
  };

  function metricsOf(item) {
    const metrics = item.metrics || {};
    const light = Number.isFinite(metrics.light) ? metrics.light : 128;
    const warmth = Number.isFinite(metrics.warmth)
      ? metrics.warmth
      : /Warm/.test(item.tone || "")
        ? 20
        : /Cool/.test(item.tone || "")
          ? -20
          : 0;
    return {
      light,
      warmth,
      vividness: Number.isFinite(metrics.vividness) ? metrics.vividness : 60,
      sharpness: Number.isFinite(metrics.sharpness) ? metrics.sharpness : 1,
      motion: Number.isFinite(metrics.motion) ? metrics.motion : 0,
    };
  }

  function profile(media, occasion = "Not specified") {
    if (!Array.isArray(media) || !media.length)
      throw new Error("Add at least one photo or video.");
    const scenes = {};
    let warm = 0,
      dark = 0,
      bright = 0,
      vivid = 0,
      motion = 0,
      videoSeconds = 0,
      videos = 0;
    const moods = {};
    for (const item of media) {
      const metrics = metricsOf(item);
      scenes[item.scene || "Uncertain"] =
        (scenes[item.scene || "Uncertain"] || 0) + 1;
      moods[item.autoMood || item.mood || "Peaceful"] =
        (moods[item.autoMood || item.mood || "Peaceful"] || 0) + 1;
      if (metrics.warmth > 10) warm++;
      if (metrics.light < 90) dark++;
      if (metrics.light > 155) bright++;
      vivid += metrics.vividness;
      motion += metrics.motion;
      if (item.video) {
        videos++;
        videoSeconds += Number(item.duration) || 0;
      }
    }
    const count = media.length;
    const dominantScene = Object.entries(scenes).sort(
      (left, right) => right[1] - left[1],
    )[0][0];
    const dominantMood = Object.entries(moods).sort(
      (left, right) => right[1] - left[1],
    )[0][0];
    return {
      count,
      photos: count - videos,
      videos,
      videoSeconds: round(videoSeconds, 1),
      scenes,
      dominantScene,
      moods,
      dominantMood,
      warmRatio: round(warm / count),
      darkRatio: round(dark / count),
      brightRatio: round(bright / count),
      vividness: round(vivid / count, 1),
      motion: round(motion / count, 1),
      occasion: occasion || "Not specified",
      sceneChanges: media.reduce(
        (total, item) => total + (item.sceneChanges?.length || 0),
        0,
      ),
    };
  }

  function rankStyles(summary, preferences = null) {
    const scene = (name) => summary.scenes[name] || 0;
    const share = (name) => scene(name) / summary.count;
    const occasion = summary.occasion || "Not specified";
    const mood = (name) => (summary.moods[name] || 0) / summary.count;
    const rows = styles
      .filter((style) => style.id !== "trending")
      .map((style) => {
        let score = 0.5;
        const reasons = [];
        const add = (points, reason) => {
          if (points <= 0) return;
          score += points;
          reasons.push(reason);
        };
        switch (style.id) {
          case "cinematic":
            add(share("Portrait") * 6, "portrait composition");
            add(share("City architecture") * 3, "city architecture");
            add(summary.darkRatio * 2.5, "low-light frames");
            add(summary.videos ? 1 : 0, "video footage");
            add(mood("Cinematic") * 3, "cinematic colour and light");
            add(0.8, "balanced default");
            break;
          case "golden-hour":
            add(
              summary.warmRatio * 4 * (1 - summary.darkRatio),
              "warm colour temperature in daylight",
            );
            add(
              share("Coast or water") + share("Outdoor adventure"),
              "open scenery",
            );
            add(summary.brightRatio * 0.5, "soft, bright light");
            add(mood("Dreamy") * 2, "dreamy tones");
            break;
          case "travel-vlog":
            add(
              (share("Outdoor adventure") +
                share("Road travel") +
                share("Coast or water")) *
                3,
              "travel scenery",
            );
            add(summary.videos ? 1.5 : 0, "moving footage");
            add(summary.count >= 5 ? 1 : 0, "several locations");
            add(
              Object.keys(summary.scenes).length >= 3 ? 1 : 0,
              "a variety of scenes",
            );
            add(mood("Travel") * 3, "travel cues");
            break;
          case "romantic":
            add(share("Wedding details") * 6, "wedding-detail cues");
            add(
              ["Romantic", "Wedding"].includes(occasion) ? 10 : 0,
              `${occasion} occasion`,
            );
            add(share("Garden or flowers") * 2, "flowers");
            add(mood("Romantic") * 3, "romantic tones");
            add(summary.warmRatio * 0.5, "warm light");
            break;
          case "emotional":
            add(mood("Emotional") * 3, "emotional tones");
            add(summary.vividness < 45 ? 1 : 0, "muted colour");
            add(summary.darkRatio > 0.5 ? 0.8 : 0, "low light");
            break;
          case "family-memories":
            add(occasion === "Family gathering" ? 10 : 0, "family occasion");
            add(mood("Family") * 3, "family cues");
            add(summary.photos >= 6 ? 1 : 0, "a full set of photos");
            break;
          case "friendship":
            add(
              share("Group portrait") * 6,
              "group composition, without inferring relationships",
            );
            add(occasion === "Friends" ? 10 : 0, "friends occasion");
            add(share("Celebration objects") * 1.5, "celebration objects");
            break;
          case "adventure":
            add(share("Outdoor adventure") * 3, "outdoor adventure");
            add(share("Sport") * 3, "sport");
            add(
              summary.motion > 30 ? 2 : summary.motion > 15 ? 1 : 0,
              "camera movement",
            );
            add(occasion === "Fitness" ? 3 : 0, "fitness occasion");
            break;
          case "festival":
            add(share("Celebration objects") * 3, "celebration objects");
            add(share("Concentrated warm lights") * 3, "festive lights");
            add(
              ["Festival", "Birthday"].includes(occasion) ? 10 : 0,
              `${occasion} occasion`,
            );
            add(mood("Party") * 2, "party mood");
            break;
          case "luxury":
            add(share("Food or dining") * 2.5, "dining");
            add(share("City architecture") * 1, "architecture");
            add(
              summary.vividness > 95 && summary.brightRatio > 0.4 ? 1 : 0,
              "bright, vivid frames",
            );
            break;
          case "vintage":
            add(
              summary.warmRatio > 0.5 && summary.vividness < 50 ? 2.5 : 0,
              "warm, faded colour",
            );
            add(summary.darkRatio > 0.4 ? 0.5 : 0, "soft shadows");
            break;
          case "documentary":
            add(summary.videos > summary.photos ? 3 : 0, "mostly video");
            add(summary.videoSeconds > 20 ? 1 : 0, "long footage");
            add(share("Live performance") * 1, "live performance");
            break;
          case "peaceful":
            add(share("Wildlife") * 5, "nature scene");
            add(share("Coast or water") * 3, "water");
            add(share("Garden or flowers") * 2, "garden");
            add(mood("Peaceful") * 3 + mood("Relaxing") * 2, "calm tones");
            add(summary.motion < 8 ? 0.5 : 0, "still frames");
            add(share("Pets") * 2, "pets");
            add(occasion === "Pets" ? 2 : 0, "pets occasion");
            break;
          case "energetic":
            add(share("Vehicle") * 5, "vehicle scene");
            add(share("Live performance") * 3, "live performance");
            add(share("Concentrated warm lights") * 2, "stage or night lights");
            add(share("Sport") * 3, "sport");
            add(mood("Energetic") * 3, "energetic cues");
            add(summary.motion > 38 ? 2 : 0, "high movement");
            add(occasion === "Fitness" ? 2 : 0, "fitness occasion");
            break;
          case "minimal":
            add(summary.count <= 3 ? 2 : 0, "a small selection");
            add(
              summary.warmRatio < 0.3 && summary.vividness < 70 ? 1 : 0,
              "neutral colour",
            );
            add(share("Food or dining") * 1, "dining");
            break;
        }
        const learned = preferences ? preferences.bias(style.id) : 0;
        if (learned)
          reasons.push(
            learned > 0 ? "your past choices" : "previously skipped",
          );
        score += learned;
        return { style, score: round(score, 3), reasons };
      })
      .sort(
        (left, right) =>
          right.score - left.score ||
          left.style.id.localeCompare(right.style.id),
      );
    return rows;
  }

  function signatureDistance(left, right) {
    if (
      !Array.isArray(left) ||
      !Array.isArray(right) ||
      left.length !== right.length ||
      !left.length
    )
      return Infinity;
    let total = 0;
    for (let index = 0; index < left.length; index++)
      total += Math.abs(left[index] - right[index]);
    return total / left.length;
  }

  // Remove near-duplicate photos and clearly unusable frames, never the whole set.
  function curate(media) {
    const kept = [];
    const removed = [];
    const sharpnessValues = media
      .filter((item) => !item.video)
      .map((item) => metricsOf(item).sharpness)
      .sort((left, right) => left - right);
    const median = sharpnessValues.length
      ? sharpnessValues[Math.floor(sharpnessValues.length / 2)]
      : 1;
    for (const item of media) {
      const metrics = metricsOf(item);
      if (media.length > 2 && !item.video) {
        if (metrics.light < 14 || metrics.light > 243) {
          removed.push({
            id: item.id,
            name: item.name,
            reason: "almost entirely dark or blown out",
          });
          continue;
        }
        if (metrics.sharpness < Math.min(0.35 * median, 0.12) && median > 0) {
          removed.push({
            id: item.id,
            name: item.name,
            reason: "much softer than the other photos",
          });
          continue;
        }
      }
      const twin = kept.find(
        (other) =>
          !other.video &&
          !item.video &&
          signatureDistance(other.signature, item.signature) < 9,
      );
      if (twin) {
        if (metrics.sharpness > metricsOf(twin).sharpness) {
          removed.push({
            id: twin.id,
            name: twin.name,
            reason: "near-duplicate of a sharper photo",
          });
          kept[kept.indexOf(twin)] = item;
        } else
          removed.push({
            id: item.id,
            name: item.name,
            reason: "near-duplicate photo",
          });
        continue;
      }
      kept.push(item);
    }
    if (!kept.length && media.length) {
      kept.push(media[0]);
      return {
        kept,
        removed: removed.filter((item) => item.id !== media[0].id),
      };
    }
    return { kept, removed };
  }

  const arcRank = (item) => {
    const scene = item.scene || "";
    const metrics = metricsOf(item);
    if (/Concentrated warm lights/.test(scene)) return 4;
    if (/Outdoor adventure|Coast or water|City architecture|Garden/.test(scene))
      return 0;
    if (item.video && metrics.motion > 15) return 1;
    if (/Sport|Live performance|Road travel/.test(scene)) return 1;
    if (/Food|Pets|Celebration/.test(scene)) return 2;
    if (metrics.warmth > 18 && metrics.light < 140) return 3;
    return 2;
  };

  function order(media, style) {
    const indexed = media.map((item, index) => ({ item, index }));
    if (style.chronological) return media.slice();
    indexed.sort(
      (left, right) =>
        arcRank(left.item) - arcRank(right.item) || left.index - right.index,
    );
    return indexed.map(({ item }) => item);
  }

  function enhance(clip, item, style) {
    const metrics = metricsOf(item);
    let brightness =
      metrics.light < 70
        ? 1.12
        : metrics.light < 95
          ? 1.06
          : metrics.light > 190
            ? 0.94
            : 1;
    let contrast = metrics.vividness < 40 ? 1.04 : 1;
    let saturation =
      metrics.vividness < 35 ? 1.1 : metrics.vividness > 110 ? 0.95 : 1;
    brightness *= style.grade.brightness;
    contrast *= style.grade.contrast;
    saturation *= style.grade.saturation;
    clip.brightness = round(clamp(brightness, 0.88, 1.18));
    clip.contrast = round(clamp(contrast, 0.94, 1.15));
    clip.saturation = round(clamp(saturation, 0.75, 1.2));
    if (item.faces?.length) {
      clip.brightness = clamp(clip.brightness, 0.9, 1.1);
      clip.contrast = clamp(clip.contrast, 0.96, 1.07);
      clip.saturation = clamp(clip.saturation, 0.9, 1.08);
    }
    if (clip.kind !== "video")
      clip.cleanup = {
        denoise: metrics.light < 90 ? 0.16 : 0,
        sharpen: metrics.light >= 90 && metrics.sharpness < 0.4 ? 0.12 : 0,
      };
    clip.stabilize = clip.kind === "video" && metrics.motion > 1;
    if (
      item.focus &&
      Number.isFinite(item.focus.x) &&
      Number.isFinite(item.focus.y)
    ) {
      clip.panX = round(clamp((0.5 - item.focus.x) * 2, -1, 1));
      clip.panY = round(clamp((0.5 - item.focus.y) * 2, -1, 1));
    }
    return clip;
  }

  function fitSubject(clip, item, ratio) {
    if (clip.fit !== "cover" || !(item.width > 0 && item.height > 0)) return;
    const [frameWidth, frameHeight] = ratio.split(":").map(Number);
    const relative = frameWidth / frameHeight / (item.width / item.height);
    const visible = { x: Math.min(1, relative), y: Math.min(1, 1 / relative) };
    const faces = (item.faces || []).filter((face) =>
      [face.x, face.y, face.width, face.height].every(Number.isFinite),
    );
    if (faces.length) clip.animation = "none";
    for (const [axis, dimension, property] of [
      ["x", "width", "panX"],
      ["y", "height", "panY"],
    ]) {
      const span = visible[axis];
      if (span >= 0.9999) {
        clip[property] = 0;
        continue;
      }
      const start = faces.length
        ? Math.max(0, Math.min(...faces.map((face) => face[axis])) - 0.025)
        : 0;
      const end = faces.length
        ? Math.min(
            1,
            Math.max(...faces.map((face) => face[axis] + face[dimension])) +
              0.025,
          )
        : 1;
      if (faces.length && end - start > span) {
        clip.fit = "contain";
        clip.panX = clip.panY = 0;
        return;
      }
      const centre = faces.length
        ? (start + end) / 2
        : Number.isFinite(item.focus?.[axis])
          ? item.focus[axis]
          : 0.5;
      const lower = faces.length ? Math.max(0, end - span) : 0;
      const upper = faces.length ? Math.min(start, 1 - span) : 1 - span;
      const origin = clamp(centre - span / 2, lower, upper);
      clip[property] = clamp(1 - (2 * origin) / (1 - span), -1, 1);
    }
  }

  function chooseDuration(
    summary,
    style,
    spec,
    requested,
    capacity = model.maximumDuration,
  ) {
    const floor = summary.count * model.minimumClip;
    const available = Math.max(
      floor,
      Math.min(capacity, model.maximumDuration),
    );
    if (Number.isFinite(requested) && requested > 0)
      return clamp(
        round(requested, 3),
        floor,
        Math.min(spec.maximumSeconds, available),
      );
    const natural =
      summary.photos * style.photoSeconds +
      summary.videos *
        Math.min(
          style.videoSeconds,
          Math.max(1.5, summary.videoSeconds / Math.max(1, summary.videos)),
        );
    const ceiling = Math.min(
      spec.maximumSeconds,
      style.maximumSeconds || model.maximumDuration,
      available,
    );
    // Beat-cut styles may legitimately run shorter than the advisory minimum.
    const lower =
      Math.min(
        summary.count === 1 && summary.photos === 1 ? 6 : spec.idealSeconds[0],
        ceiling,
      ) * (style.beatCut ? 0.7 : 1);
    return Math.min(
      ceiling,
      round(
        clamp(
          natural,
          Math.max(floor, lower),
          Math.min(spec.idealSeconds[1], ceiling),
        ),
        3,
      ),
    );
  }

  function distribute(project, target, weights) {
    const minimum = model.minimumClip;
    const clips = project.clips;
    const capacities = clips.map((clip) => model.capacity(clip) - minimum);
    const total = capacities.reduce(
      (sum, value) => sum + value,
      clips.length * minimum,
    );
    const length = clamp(
      target,
      clips.length * minimum,
      Math.min(total, model.maximumDuration),
    );
    let remaining = length - clips.length * minimum;
    let open = clips.map((_, index) => index);
    const lengths = clips.map(() => 0);
    while (open.length) {
      const weightSum = open.reduce((sum, index) => sum + weights[index], 0);
      const limited = open.filter(
        (index) => capacities[index] < (remaining * weights[index]) / weightSum,
      );
      if (!limited.length) {
        for (const index of open)
          lengths[index] = (remaining * weights[index]) / weightSum;
        break;
      }
      for (const index of limited) {
        lengths[index] = capacities[index];
        remaining -= capacities[index];
      }
      open = open.filter((index) => !limited.includes(index));
    }
    clips.forEach((clip, index) => {
      clip.duration = minimum + lengths[index];
    });
    return project;
  }

  function musicChoice(
    style,
    summary,
    beds,
    preferences = null,
    exclude = [],
    language = null,
  ) {
    const preferred = language || preferences?.preferredLanguage?.();
    const scored = beds.map((bed, index) => {
      const tags = bed[3].split(" ");
      let score = 0;
      for (const [rank, mood] of style.musicMoods.entries())
        if (tags.includes(mood)) score += 3 - rank * 0.5;
      if (bed[2] === style.musicPace) score += 2;
      if (tags.includes(summary.dominantMood)) score += 1;
      if (preferred && bed[4]?.regions?.includes(preferred)) score += 1.5;
      if (preferences) score += preferences.bedBias(index);
      return {
        index,
        score,
        relevant: style.musicMoods.some((mood) => tags.includes(mood)),
      };
    });
    const fresh = scored.filter(
      (entry) => entry.relevant && !exclude.includes(entry.index),
    );
    const candidates = fresh.length ? fresh : scored;
    candidates.sort(
      (left, right) => right.score - left.score || left.index - right.index,
    );
    return candidates[0]?.index || 0;
  }

  const phrases = {
    cinematic: [
      "Every frame tells it.",
      "Light, shadow, and a little time.",
      "Shot the way it felt.",
    ],
    "golden-hour": [
      "Chasing the last light.",
      "Golden all the way down.",
      "Sunlit and slow.",
    ],
    "travel-vlog": [
      "New roads, same wonder.",
      "Packed light, left early.",
      "Somewhere worth the miles.",
    ],
    romantic: [
      "Just us.",
      "Soft light, softer moments.",
      "The kind of day you keep.",
    ],
    emotional: [
      "Wish I could keep this moment.",
      "Quietly unforgettable.",
      "Some days stay with you.",
    ],
    "family-memories": [
      "Together is my favourite place.",
      "Small moments, big love.",
      "The people who feel like home.",
    ],
    friendship: [
      "Good people, good days.",
      "Same crew, new stories.",
      "Laughing about it already.",
    ],
    adventure: [
      "Higher, farther, happier.",
      "Out there is where we are.",
      "Earned every view.",
    ],
    festival: [
      "Lights on, hearts full.",
      "One more dance.",
      "Celebrate everything.",
    ],
    luxury: [
      "Details make the day.",
      "Slow mornings, fine things.",
      "Elegance in every frame.",
    ],
    vintage: [
      "Never out of style.",
      "Looks like a memory already.",
      "Faded in the best way.",
    ],
    documentary: [
      "As it happened.",
      "No script, just the day.",
      "Real moments, kept.",
    ],
    peaceful: [
      "A little room to breathe.",
      "Taking it slow.",
      "Stillness, found.",
    ],
    energetic: ["Turn it up.", "No slow days here.", "Full speed, full heart."],
    minimal: ["Just this.", "Less, but better.", "Simple as that."],
    trending: [
      "Can't stop replaying this.",
      "Say less.",
      "That's the whole mood.",
    ],
  };
  const multilingual = [
    {
      language: "Hindi",
      memories: "यादें",
      journey: "सफ़र",
      light: "सुनहरी रोशनी",
      celebration: "जश्न",
    },
    {
      language: "Telugu",
      memories: "జ్ఞాపకాలు",
      journey: "ప్రయాణం",
      light: "బంగారు వెలుగు",
      celebration: "వేడుక",
    },
    {
      language: "Tamil",
      memories: "நினைவுகள்",
      journey: "பயணம்",
      light: "பொன் ஒளி",
      celebration: "கொண்டாட்டம்",
    },
    {
      language: "Kannada",
      memories: "ನೆನಪುಗಳು",
      journey: "ಪ್ರಯಾಣ",
      light: "ಬಂಗಾರದ ಬೆಳಕು",
      celebration: "ಸಂಭ್ರಮ",
    },
    {
      language: "Malayalam",
      memories: "ഓർമ്മകൾ",
      journey: "യാത്ര",
      light: "സ്വർണ്ണ വെളിച്ചം",
      celebration: "ആഘോഷം",
    },
    {
      language: "Punjabi",
      memories: "ਯਾਦਾਂ",
      journey: "ਸਫ਼ਰ",
      light: "ਸੁਨਹਿਰੀ ਰੌਸ਼ਨੀ",
      celebration: "ਜਸ਼ਨ",
    },
    {
      language: "Bengali",
      memories: "স্মৃতি",
      journey: "যাত্রা",
      light: "সোনালি আলো",
      celebration: "উৎসব",
    },
    {
      language: "Marathi",
      memories: "आठवणी",
      journey: "प्रवास",
      light: "सोनेरी प्रकाश",
      celebration: "उत्सव",
    },
  ];

  function captions(style, summary, spec, options = {}) {
    const lines = phrases[style.id] || phrases.minimal;
    const sceneWord = sceneWords[summary.dominantScene]?.[0];
    const sceneLine = sceneWord
      ? `${summary.count > 1 ? `${summary.count} moments` : "One moment"} of ${sceneWord}`
      : `${summary.count > 1 ? `${summary.count} moments` : "One moment"} from the camera roll`;
    const occasion =
      summary.occasion && summary.occasion !== "Not specified"
        ? ` · ${summary.occasion}`
        : "";
    const theme = /travel|adventure|road/.test(style.id)
      ? "journey"
      : /golden/.test(style.id)
        ? "light"
        : /festival|friend|energetic|trending/.test(style.id)
          ? "celebration"
          : "memories";
    const tags = [
      ...new Set(
        [
          ...style.hashtags,
          ...(sceneWords[summary.dominantScene] || []),
          summary.occasion !== "Not specified"
            ? summary.occasion.replace(/\s+/g, "")
            : null,
          spec.name.replace(/\s+/g, ""),
        ]
          .filter(Boolean)
          .map((tag) => "#" + tag.replace(/[^\w]/g, "")),
      ),
    ].slice(0, 12);
    return {
      title: `${style.label} · ${sceneLine}`,
      caption: `${lines[0]} ${sceneLine.toLowerCase()}${occasion}.`,
      quote: lines[1],
      description: `${sceneLine}${occasion}, edited in a ${style.label.toLowerCase()} style with ${summary.videos ? (summary.photos ? "photo and video" : "video") : "photo"} moments${options.location ? ` near ${options.location}` : ""}.`,
      story: lines[2],
      hashtags: tags,
      alternatives: multilingual.map((entry) => ({
        language: entry.language,
        text: entry[theme],
      })),
    };
  }

  function plan(media, options = {}) {
    if (!model) throw new Error("The reel model is not loaded.");
    const curated = options.curated || curate(media);
    const summary = profile(curated.kept, options.occasion);
    const preferences = options.preferences || null;
    const ranked = rankStyles(summary, preferences);
    const eligible = ranked.filter(
      (row) => !(options.excludeStyles || []).includes(row.style.id),
    );
    const style = styleById[options.style] || (eligible[0] || ranked[0]).style;
    const variation = Math.max(0, Math.trunc(Number(options.variation) || 0));
    const spec = platformSpec(options.platform);
    const ratio = ["9:16", "16:9", "1:1", "4:5"].includes(options.ratio)
      ? options.ratio
      : spec.ratio;
    let ordered = order(curated.kept, style);
    if (variation && !style.chronological && ordered.length > 1) {
      const offset = 1 + ((variation - 1) % (ordered.length - 1));
      ordered = [...ordered.slice(offset), ...ordered.slice(0, offset)];
    }
    const capacity = ordered.reduce(
      (total, item) =>
        total +
        (item.video ? Number(item.duration) || 0 : model.maximumDuration),
      0,
    );
    const target = chooseDuration(
      profile(ordered, options.occasion),
      style,
      spec,
      Number(options.seconds),
      capacity,
    );
    const project = model.create(
      ordered.map((item) => ({
        id: item.id,
        name: item.name,
        video: item.video,
        duration: item.duration,
      })),
      target,
    );
    const decisions = [];
    for (const [index, clip] of project.clips.entries()) {
      const item = ordered[index];
      clip.fit = options.framing === "cover" ? "cover" : "contain";
      clip.animation =
        options.reducedMotion || clip.kind === "video"
          ? "none"
          : style.animations[(index + variation) % style.animations.length];
      clip.parallax =
        !options.reducedMotion &&
        clip.kind !== "video" &&
        ["cinematic", "golden-hour", "romantic", "emotional"].includes(
          style.id,
        );
      clip.transition = options.reducedMotion
        ? "cut"
        : index === 0
          ? "cut"
          : style.transition;
      clip.transitionDuration = style.transitionDuration;
      enhance(clip, item, style);
      fitSubject(clip, item, ratio);
      if (clip.kind === "video") {
        const available = clip.out - clip.in;
        const explicitLength = Number(options.seconds) > 0;
        const wanted = Math.min(
          available,
          explicitLength ? target : style.videoSeconds,
        );
        const alternative = variation
          ? (item.sceneChanges?.[
              (variation - 1) % Math.max(1, item.sceneChanges?.length || 0)
            ]?.time ?? (available - wanted) * (((variation % 3) + 1) / 4))
          : item.suggestedStart;
        const start = clamp(
          Number(alternative) || 0,
          0,
          Math.max(0, available - wanted),
        );
        clip.in = start;
        clip.out = Math.min(available, start + wanted);
        if (
          !explicitLength &&
          style.slowMotion &&
          metricsOf(item).motion > 20 &&
          available >= wanted * 2
        ) {
          clip.speed = 0.5;
        }
        if (clip.out - clip.in < model.minimumClip) {
          clip.in = 0;
          clip.out = available;
        }
      }
    }
    if (
      Number(options.seconds) > 0 &&
      project.clips.reduce((sum, clip) => sum + model.capacity(clip), 0) <
        target
    )
      project.clips.forEach((clip) => {
        if (clip.kind === "video") clip.in = 0;
      });
    const weights = project.clips.map((clip, index) =>
      clip.kind === "video"
        ? 1.6
        : index === 0 || index === project.clips.length - 1
          ? 1.15
          : 1,
    );
    distribute(project, target, weights);
    const beds = options.beds || [];
    const bed = beds.length
      ? musicChoice(
          style,
          summary,
          beds,
          preferences,
          options.excludeBeds || [],
          options.language,
        )
      : 0;
    project.mode = "director";
    project.style = style.id;
    project.platform = spec.name;
    project.ratio = ratio;
    project.framing = options.framing === "cover" ? "cover" : "contain";
    if (
      project.framing === "cover" &&
      project.clips.some((clip) => clip.fit === "contain")
    )
      decisions.push(
        "Whole-image framing retained where a portrait crop would cut out a detected face.",
      );
    project.resolution = options.resolution || spec.resolution;
    project.fps = spec.fps;
    project.quality = options.quality || "standard";
    project.intro = style.fade ? "fade" : "none";
    project.outro = style.fade ? "fade" : "none";
    project.name = `${style.label} reel`;
    const originalAudio =
      summary.videos && style.originalAudio ? style.originalAudio : 0;
    project.audio = {
      bed,
      offset: 0,
      volume: originalAudio ? 0.4 : 0.8,
      original: originalAudio,
      fade: true,
      loop: true,
    };
    decisions.push(
      `Style: ${style.label} (${
        ranked
          .find((row) => row.style === style)
          ?.reasons.slice(0, 3)
          .join(", ") || "requested"
      })`,
    );
    if (curated.removed.length)
      decisions.push(
        `Removed ${curated.removed.length} file${curated.removed.length === 1 ? "" : "s"}: ${curated.removed.map((entry) => `${entry.name} (${entry.reason})`).join("; ")}`,
      );
    decisions.push(
      style.chronological
        ? "Order: upload order preserved"
        : variation
          ? "Order: alternative opening and story sequence"
          : "Order: scenery first, activity in the middle, warm light to close",
    );
    decisions.push(
      `Length: ${model.duration(project).toFixed(1)}s for ${spec.name} (app limit ${spec.maximumSeconds}s). ${spec.verification}`,
    );
    if (
      Number(options.seconds) > 0 &&
      Math.abs(Number(options.seconds) - model.duration(project)) > 0.01
    )
      decisions.push(
        `Requested ${Number(options.seconds)}s; adjusted to the available footage and destination profile.`,
      );
    decisions.push(
      `Look: ${style.transition === "cut" ? "hard cuts" : `${style.transition} transitions`}, ${style.animations.join("/")} motion, natural colour correction only`,
    );
    if (beds.length)
      decisions.push(
        `Music: ${beds[bed][0]} (${beds[bed][2]} pace, ${style.musicMoods[0].toLowerCase()} mood)`,
      );
    if (originalAudio)
      decisions.push("Original video sound kept with music lowered underneath");
    return {
      project,
      style,
      spec,
      summary,
      ranked: ranked.slice(0, 5).map((row) => ({
        id: row.style.id,
        label: row.style.label,
        score: row.score,
        reasons: row.reasons,
      })),
      removed: curated.removed,
      decisions,
      captions: captions(style, summary, spec, options),
      beatCut: !!style.beatCut,
    };
  }

  function variants(media, options = {}) {
    const curated = curate(media);
    const summary = profile(curated.kept, options.occasion);
    const ranked = rankStyles(summary, options.preferences || null);
    const pick = ranked[0].style.id;
    const named = [
      ["Best Overall", pick],
      ["Cinematic", "cinematic"],
      ["Trending", "trending"],
      ["Emotional", "emotional"],
      ["Minimal", "minimal"],
      ["Energetic", "energetic"],
    ];
    const used = new Set();
    const usedBeds = [...(options.excludeBeds || [])];
    const results = [];
    for (const [label, requested] of named) {
      let styleId = requested;
      if (used.has(styleId))
        styleId =
          ranked.map((row) => row.style.id).find((id) => !used.has(id)) ||
          styleId;
      used.add(styleId);
      const result = plan(media, {
        ...options,
        style: styleId,
        seconds: options.seconds,
        curated,
        excludeBeds: usedBeds,
      });
      usedBeds.push(result.project.audio.bed);
      results.push({
        label: label === "Best Overall" ? "VibeSync Pick" : result.style.label,
        pick: label === "Best Overall",
        ...result,
      });
    }
    return results;
  }

  function beatSyncScore(project, beats) {
    if (!Array.isArray(beats) || !beats.length || project.clips.length < 2)
      return null;
    let matched = 0;
    let position = 0;
    for (const clip of project.clips.slice(0, -1)) {
      position += clip.duration;
      if (beats.some((beat) => Math.abs(beat - position) <= 0.09)) matched++;
    }
    return round(matched / (project.clips.length - 1));
  }

  function review(input) {
    const checks = [];
    const check = (id, status, detail) => checks.push({ id, status, detail });
    const spec = platformSpec(input.platform);
    const duration = Number(input.duration);
    const expected = Number(input.expectedDuration ?? duration);
    const tolerance = Math.max(0.1, 2 / (Number(input.fps) || 30));
    check(
      "duration",
      Number.isFinite(duration) &&
        Number.isFinite(expected) &&
        duration <= spec.maximumSeconds + tolerance &&
        duration >= model.minimumClip - tolerance &&
        Math.abs(duration - expected) <= tolerance
        ? "pass"
        : "fail",
      `${duration.toFixed(3)}s recorded / ${expected.toFixed(3)}s planned for ${spec.name} (app limit ${spec.maximumSeconds}s)`,
    );
    const ratio = ["9:16", "16:9", "1:1", "4:5"].includes(input.ratio)
      ? input.ratio
      : spec.ratio;
    const [ratioWidth, ratioHeight] = ratio.split(":").map(Number);
    const aspectOk =
      input.width > 0 &&
      input.height > 0 &&
      Math.abs(input.width / input.height - ratioWidth / ratioHeight) < 0.02;
    check(
      "framing",
      aspectOk ? (ratio === spec.ratio ? "pass" : "warn") : "fail",
      `${input.width} × ${input.height} for ${ratio}${ratio !== spec.ratio ? `; the destination profile recommends ${spec.ratio}` : ""}`,
    );
    check(
      "resolution",
      Math.min(input.width, input.height) >= 720 ? "pass" : "warn",
      `${Math.min(input.width, input.height)}p export`,
    );
    check(
      "video",
      input.hasPicture ? "pass" : "fail",
      input.hasPicture ? "Decodable picture confirmed" : "No decodable picture",
    );
    check(
      "audio",
      input.audioCodec ? "pass" : "fail",
      input.audioCodec
        ? `Audio track ${input.audioCodec}`
        : "Audio track missing",
    );
    if (input.silent) check("clipping", "pass", "Silent soundtrack requested");
    else if (input.audioPeak == null)
      check("clipping", "warn", "Audio levels not measured in this browser");
    else
      check(
        "clipping",
        input.audioPeak >= 0.985
          ? "fail"
          : input.audioRms < 0.004
            ? "warn"
            : "pass",
        `Peak ${input.audioPeak.toFixed(2)}, loudness ${input.audioRms.toFixed(3)} RMS`,
      );
    if (input.blackFrames == null)
      check("frames", "warn", "Frame brightness not sampled");
    else
      check(
        "frames",
        input.blackFrames > 0
          ? "fail"
          : input.sampledFrames > 0
            ? "pass"
            : "warn",
        input.blackFrames > 0
          ? `${input.blackFrames} dark sampled frame${input.blackFrames === 1 ? "" : "s"} outside the fades`
          : input.sampledFrames > 0
            ? `${input.sampledFrames} sampled frames have picture content`
            : "No frames sampled beyond the fades",
      );
    const sync = input.beatScore;
    check(
      "beat",
      sync == null ? "warn" : sync >= 0.5 ? "pass" : "warn",
      sync == null
        ? "No usable beat estimate; cuts follow the edit timing"
        : `${Math.round(sync * 100)}% of cuts land within 90 ms of an estimated beat`,
    );
    check(
      "transitions",
      input.shortestClip >= model.minimumClip ? "pass" : "fail",
      `Shortest clip ${Number(input.shortestClip).toFixed(2)}s`,
    );
    check(
      "faces",
      input.framing === "contain" ? "pass" : "warn",
      input.framing === "contain"
        ? "The complete source frame is retained; no facial retouching is applied"
        : "Subject-aware crop validation is unavailable; inspect the fill-frame crop.",
    );
    check(
      "music",
      input.silent
        ? "pass"
        : input.musicRights?.source === "custom"
          ? "warn"
          : input.musicFit >= 1
            ? "pass"
            : "warn",
      input.silent
        ? "No music requested"
        : input.musicRights?.source === "custom"
          ? "User-selected audio; semantic music relevance is not measured"
          : input.musicFit >= 1
            ? `Soundtrack mood tags match the ${input.styleLabel} style`
            : "Soundtrack chosen by pace rather than mood tags",
    );
    check(
      "rights",
      !input.rightsConfirmed
        ? "fail"
        : input.silent || input.musicRights?.verified
          ? "pass"
          : "warn",
      input.licence || "Rights not confirmed",
    );
    const failed = checks.filter((entry) => entry.status === "fail");
    return {
      checks,
      passed: !failed.length,
      failed: failed.map((entry) => entry.id),
      warnings: checks
        .filter((entry) => entry.status === "warn")
        .map((entry) => entry.id),
    };
  }

  // Opt-in, device-local preference learning. Stores counts only.
  function createPreferences(storage, key = "vibesync-preferences") {
    const empty = () => ({
      consent: false,
      styles: {},
      beds: {},
      durations: [],
      platforms: {},
      languages: {},
      accepted: 0,
      rejected: 0,
    });
    let state = empty();
    const counts = (value, allowed) =>
      Object.fromEntries(
        value && typeof value === "object" && !Array.isArray(value)
          ? Object.entries(value)
              .filter(
                ([name, count]) => allowed(name) && Number.isFinite(count),
              )
              .map(([name, count]) => [name, clamp(count, -6, 12)])
          : [],
      );
    const read = () => {
      try {
        const raw = storage?.getItem(key) || "null";
        let parsed;
        try {
          parsed = JSON.parse(raw);
        } catch {
          state = empty();
          return state;
        }
        state = empty();
        if (parsed?.consent === true) {
          state.consent = true;
          state.styles = counts(parsed.styles, (name) =>
            Object.hasOwn(styleById, name),
          );
          state.beds = counts(parsed.beds, (name) =>
            /^(?:[0-9]|1[0-9])$/.test(name),
          );
          state.platforms = counts(parsed.platforms, (name) =>
            Object.hasOwn(platforms, name),
          );
          state.languages = counts(
            parsed.languages,
            (name) =>
              multilingual.some((entry) => entry.language === name) ||
              name === "English",
          );
          state.durations = Array.isArray(parsed.durations)
            ? parsed.durations
                .filter(
                  (value) =>
                    Number.isFinite(value) &&
                    value >= model.minimumClip &&
                    value <= model.maximumDuration,
                )
                .slice(-20)
            : [];
          for (const name of ["accepted", "rejected"])
            state[name] = Number.isFinite(parsed[name])
              ? Math.trunc(clamp(parsed[name], 0, 1000000))
              : 0;
        }
      } catch {
        return state;
      }
      return state;
    };
    const write = () => {
      try {
        if (state.consent) storage?.setItem(key, JSON.stringify(state));
        else storage?.removeItem(key);
      } catch {}
    };
    read();
    const bump = (table, name, delta) => {
      table[name] = clamp((table[name] || 0) + delta, -6, 12);
    };
    return {
      get consent() {
        return !!read().consent;
      },
      setConsent(value) {
        read();
        state.consent = !!value;
        if (!state.consent) state = { ...empty(), consent: false };
        write();
      },
      record(event) {
        read();
        if (!state.consent || !["accepted", "rejected"].includes(event.type))
          return false;
        const delta =
          event.type === "accepted" ? 1 : event.type === "rejected" ? -1 : 0;
        if (Object.hasOwn(styleById, event.style))
          bump(state.styles, event.style, delta);
        if (Number.isInteger(event.bed) && event.bed >= 0 && event.bed < 20)
          bump(state.beds, event.bed, delta);
        if (Object.hasOwn(platforms, event.platform))
          bump(state.platforms, event.platform, delta);
        if (
          event.language === "English" ||
          multilingual.some((entry) => entry.language === event.language)
        )
          bump(state.languages, event.language, Math.max(0, delta));
        if (
          Number.isFinite(event.seconds) &&
          event.seconds >= model.minimumClip &&
          event.seconds <= model.maximumDuration &&
          delta > 0
        )
          state.durations = [...state.durations, round(event.seconds, 1)].slice(
            -20,
          );
        if (delta > 0) state.accepted++;
        if (delta < 0) state.rejected++;
        write();
        return true;
      },
      bias(styleId) {
        read();
        if (!state.consent) return 0;
        return round(clamp((state.styles[styleId] || 0) * 0.35, -1, 1.5), 3);
      },
      bedBias(index) {
        read();
        if (!state.consent) return 0;
        return round(clamp((state.beds[index] || 0) * 0.3, -1, 1), 3);
      },
      preferredSeconds() {
        read();
        if (!state.consent || state.durations.length < 3) return null;
        const sorted = [...state.durations].sort((left, right) => left - right);
        return sorted[Math.floor(sorted.length / 2)];
      },
      preferredPlatform() {
        read();
        if (!state.consent) return null;
        const best = Object.entries(state.platforms).sort(
          (left, right) => right[1] - left[1],
        )[0];
        return best && best[1] > 0 ? best[0] : null;
      },
      preferredLanguage() {
        read();
        if (!state.consent) return null;
        return (
          Object.entries(state.languages)
            .filter(([, count]) => count > 0)
            .sort((left, right) => right[1] - left[1])[0]?.[0] || null
        );
      },
      summary() {
        read();
        return {
          consent: state.consent,
          accepted: state.accepted,
          rejected: state.rejected,
          styles: Object.entries(state.styles)
            .filter(([, value]) => value > 0)
            .sort((left, right) => right[1] - left[1])
            .map(([name]) => name),
        };
      },
      forget() {
        state = empty();
        try {
          storage?.removeItem(key);
        } catch {}
      },
    };
  }

  const api = {
    platforms: Object.keys(platforms),
    platformSpec,
    specificationReview,
    styles: styles.map(({ id, label, summary }) => ({ id, label, summary })),
    styleById,
    profile,
    rankStyles,
    curate,
    order,
    enhance,
    chooseDuration,
    distribute,
    musicChoice,
    captions,
    plan,
    variants,
    beatSyncScore,
    review,
    createPreferences,
    signatureDistance,
  };
  root.VibeDirector = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
