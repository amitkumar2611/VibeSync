// Editorial mood, genre and theme tags. No popularity or rights claims.
const tracks =
  `Sunset Lover|Petit Biscuit|Presence|Instrumental|Electronic|Dreamy Relaxing Travel
Experience|Ludovico Einaudi|In a Time Lapse|Instrumental|Classical|Cinematic Emotional
A Walk|Tycho|Dive|Instrumental|Electronic|Travel Peaceful
Clair de lune|Claude Debussy (composer)|Suite bergamasque|Instrumental|Classical|Peaceful Dreamy Classic
The Nights|Avicii|The Days / Nights EP|English|Dance|Travel Energetic Family
Yellow|Coldplay|Parachutes|English|Rock|Dreamy Romantic Classic
Photograph|Ed Sheeran|×|English|Pop|Family Emotional Romantic
Paradise|Coldplay|Mylo Xyloto|English|Pop|Travel Cinematic
Levitating|Dua Lipa|Future Nostalgia|English|Pop|Energetic Party
Banana Pancakes|Jack Johnson|In Between Dreams|English|Acoustic|Peaceful Relaxing
Ilahi|Arijit Singh|Yeh Jawaani Hai Deewani|Hindi|Film|Travel Dreamy
Kabira|Rekha Bhardwaj & Tochi Raina|Yeh Jawaani Hai Deewani|Hindi|Film|Emotional Peaceful Family
Gallan Goodiyaan|Yashita Sharma, Manish Kumar Tipu, Farhan Akhtar, Shankar Mahadevan & Sukhwinder Singh|Dil Dhadakne Do|Hindi|Film|Family Party Energetic
Pehla Nasha|Udit Narayan & Sadhana Sargam|Jo Jeeta Wohi Sikandar|Hindi|Film|Romantic Dreamy Classic
Yeh Dosti|Kishore Kumar & Manna Dey|Sholay|Hindi|Film|Family Travel Classic
Kun Faya Kun|A. R. Rahman, Javed Ali & Mohit Chauhan|Rockstar|Hindi|Film|Peaceful Cinematic
Samajavaragamana|Sid Sriram|Ala Vaikunthapurramuloo|Telugu|Film|Dreamy Romantic
Naatu Naatu|Rahul Sipligunj & Kaala Bhairava|RRR|Telugu|Film|Party Energetic Family
Chinni Chinni Aasalu|Shreya Ghoshal, Ashwin & Hari|Manam|Telugu|Film|Family Peaceful Emotional
Munbe Vaa|Shreya Ghoshal & Naresh Iyer|Sillunu Oru Kaadhal|Tamil|Film|Dreamy Romantic
Aalaporaan Thamizhan|Kailash Kher, Sathya Prakash, Deepak & Pooja AV|Mersal|Tamil|Film|Energetic Cinematic
Anisuthide|Sonu Nigam|Mungaru Male|Kannada|Film|Romantic Peaceful
Singara Siriye|Vijay Prakash & Ananya Bhat|Kantara|Kannada|Film|Cinematic Romantic
Malare|Vijay Yesudas|Premam|Malayalam|Film|Dreamy Romantic
Darshana|Hesham Abdul Wahab & Darshana Rajendran|Hridayam|Malayalam|Film|Travel Emotional
Lover|Diljit Dosanjh|MoonChild Era|Punjabi|Pop|Party Romantic
Excuses|AP Dhillon, Gurinder Gill & Intense|Excuses|Punjabi|Pop|Emotional Dreamy
Amake Amar Moto Thakte Dao|Anupam Roy|Autograph|Bengali|Film|Peaceful Emotional
Bojhena Shey Bojhena|Arijit Singh|Bojhena Shey Bojhena|Bengali|Film|Romantic Emotional
Zingaat|Ajay-Atul|Sairat|Marathi|Film|Energetic Party
Yad Lagla|Ajay Gogavale|Sairat|Marathi|Film|Romantic Cinematic`
    .split("\n")
    .map((r, id) => {
      let [title, artist, album, lang, genre, tags] = r.split("|");
      return { id, title, artist, album, lang, genre, tags };
    });
const moods =
  "Dreamy Travel Energetic Peaceful Cinematic Romantic Family Emotional Party Classic Relaxing".split(
    " ",
  );
const languages = ["All languages", ...new Set(tracks.map((t) => t.lang))];
const genres = ["All genres", ...new Set(tracks.map((t) => t.genre))];
const indianLanguages = [
  "Hindi",
  "Telugu",
  "Tamil",
  "Kannada",
  "Malayalam",
  "Punjabi",
  "Bengali",
  "Marathi",
];
const songCollections = ["Indian", "Bollywood", "Regional", "All songs"];
function inCollection(track, collection) {
  if (collection === "All songs") return true;
  if (collection === "Bollywood")
    return track.lang === "Hindi" && track.genre === "Film";
  if (collection === "Regional")
    return track.lang !== "Hindi" && indianLanguages.includes(track.lang);
  return collection === "Indian" && indianLanguages.includes(track.lang);
}
const searchMetadata = tracks.map((track) =>
  [
    track.title,
    track.artist,
    track.album,
    track.lang,
    track.genre,
    track.tags,
    ...songCollections.filter(
      (collection) =>
        collection !== "All songs" && inCollection(track, collection),
    ),
  ]
    .join(" ")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase(),
);
function searchTracks(query) {
  const words = String(query)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\b(?:ballywood|bolly)\b/g, "bollywood")
    .split(/\s+/)
    .filter(
      (word) =>
        word &&
        ![
          "song",
          "songs",
          "music",
          "please",
          "by",
          "the",
          "a",
          "some",
        ].includes(word),
    );
  if (!words.length) return [];
  return tracks.filter((track, index) =>
    words.every((word) => searchMetadata[index].includes(word)),
  );
}
function browseTracks({
  collection = "Indian",
  language = "All languages",
  query = "",
} = {}) {
  const matching = String(query).trim()
    ? new Set(searchTracks(query).map((track) => track.id))
    : null;
  return tracks.filter(
    (track) =>
      inCollection(track, collection) &&
      (language === "All languages" || track.lang === language) &&
      (!matching || matching.has(track.id)),
  );
}
function rank(mood, lang, genre, saved, pace, query = "") {
  const related = {
    Dreamy: "Peaceful Romantic",
    Travel: "Cinematic Energetic",
    Energetic: "Party Travel",
    Peaceful: "Relaxing Dreamy",
    Family: "Emotional Party",
    Party: "Energetic",
    Romantic: "Dreamy Emotional",
    Emotional: "Cinematic Romantic",
    Cinematic: "Travel Emotional",
    Classic: "Emotional",
    Relaxing: "Peaceful",
  };
  const searchIds = query
    ? new Set(searchTracks(query).map((track) => track.id))
    : null;
  return tracks
    .filter(
      (t) =>
        (lang === languages[0] || t.lang === lang) &&
        (genre === genres[0] || t.genre === genre) &&
        (!searchIds || searchIds.has(t.id)),
    )
    .map((t) => {
      let tags = t.tags.split(" "),
        direct = tags.includes(mood);

      const speed = [
        "Gentle",
        "Medium",
        "Medium",
        "Gentle",
        "Fast",
        "Gentle",
        "Gentle",
        "Medium",
        "Fast",
        "Gentle",
        "Medium",
        "Gentle",
        "Fast",
        "Gentle",
        "Medium",
        "Gentle",
        "Gentle",
        "Fast",
        "Gentle",
        "Gentle",
        "Fast",
        "Gentle",
        "Medium",
        "Gentle",
        "Medium",
        "Fast",
        "Medium",
        "Gentle",
        "Gentle",
        "Fast",
        "Gentle",
      ][t.id];
      let adjacent = tags.find((v) =>
        (related[mood] || "").split(" ").includes(v),
      );
      let favorite = saved.some((i) => tracks[i]?.artist === t.artist);
      let score =
        (direct ? 79 - tags.indexOf(mood) * 2 : 57) +
        (speed === pace ? 12 : 0) +
        (favorite ? 4 : 0) +
        (adjacent ? 4 : 0);
      return { ...t, score, direct, adjacent, speed, favorite };
    })
    .filter((t) => t.direct || t.adjacent || !!searchIds)
    .sort((a, b) => b.score - a.score || a.id - b.id);
}
const beds = [
  [
    "Quiet water",
    "Synthesized keys",
    "Gentle",
    "Peaceful Relaxing Classic Emotional",
  ],
  [
    "Afterglow",
    "Warm plucks & pads",
    "Gentle",
    "Dreamy Romantic Family Emotional",
  ],
  ["Open road", "Plucks, bass & drums", "Medium", "Travel Family"],
  ["Dance lights", "Synth & percussion", "Fast", "Energetic Party"],
  ["Midnight", "Ambient keys & pads", "Medium", "Cinematic Classic Emotional"],
  [
    "Monsoon courtyard",
    "Plucked strings & hand percussion",
    "Gentle",
    "Family Emotional Peaceful",
    {
      regions: ["Hindi", "Bengali", "Marathi"],
      genre: "Indian acoustic",
      bpm: 84,
    },
  ],
  [
    "Festival streets",
    "Bright plucks & syncopated drums",
    "Fast",
    "Party Energetic Family",
    { regions: ["Punjabi", "Hindi"], genre: "Indian celebration", bpm: 126 },
  ],
  [
    "Southern skies",
    "Pentatonic plucks & tuned percussion",
    "Medium",
    "Travel Family Cinematic",
    {
      regions: ["Tamil", "Telugu", "Kannada", "Malayalam"],
      genre: "Indian instrumental",
      bpm: 102,
    },
  ],
  [
    "Saffron dawn",
    "Flute-like tones & soft drones",
    "Gentle",
    "Peaceful Dreamy Relaxing",
    {
      regions: ["Hindi", "Tamil", "Telugu", "Bengali"],
      genre: "Indian ambient",
      bpm: 72,
    },
  ],
  [
    "Coastal groove",
    "Warm plucks & rolling percussion",
    "Medium",
    "Travel Party Relaxing",
    {
      regions: ["Malayalam", "Marathi", "Kannada"],
      genre: "Coastal instrumental",
      bpm: 112,
    },
  ],
  [
    "Marigold waltz",
    "Three-beat keys & strings",
    "Gentle",
    "Romantic Classic Emotional Family",
    {
      regions: ["Hindi", "Telugu", "Tamil", "Punjabi"],
      genre: "Acoustic waltz",
      bpm: 90,
    },
  ],
  [
    "Neon avenue",
    "Bright synths & electronic drums",
    "Fast",
    "Energetic Party Travel",
    { regions: ["English"], genre: "Electronic", bpm: 124 },
  ],
  [
    "Paper lanterns",
    "Pentatonic keys & sparse percussion",
    "Medium",
    "Dreamy Travel Peaceful",
    { regions: ["International"], genre: "Lo-fi instrumental", bpm: 92 },
  ],
  [
    "Cedar room",
    "Soft keys & brushed texture",
    "Gentle",
    "Classic Relaxing Emotional",
    { regions: ["English"], genre: "Lounge", bpm: 80 },
  ],
  [
    "Atlas trails",
    "Layered strings & driving bass",
    "Fast",
    "Travel Energetic Cinematic",
    { regions: ["International"], genre: "Adventure score", bpm: 116 },
  ],
  [
    "Ocean air",
    "Open plucks & airy tones",
    "Gentle",
    "Peaceful Relaxing Travel Dreamy",
    { regions: ["International"], genre: "Acoustic ambient", bpm: 88 },
  ],
  [
    "Porcelain light",
    "Minimal keys & sustained strings",
    "Gentle",
    "Cinematic Emotional Classic Romantic",
    { regions: ["International"], genre: "Minimal piano", bpm: 76 },
  ],
  [
    "Silver screen",
    "Wide pads & rising arpeggios",
    "Medium",
    "Cinematic Classic Energetic",
    { regions: ["English", "Hindi"], genre: "Cinematic score", bpm: 104 },
  ],
  [
    "Sunday table",
    "Warm keys & gentle bass",
    "Medium",
    "Family Emotional Travel",
    {
      regions: ["English", "Bengali", "Marathi"],
      genre: "Acoustic memories",
      bpm: 98,
    },
  ],
  [
    "Firefly dance",
    "Tuned percussion & bright synths",
    "Fast",
    "Party Family Energetic",
    {
      regions: ["International", "Telugu", "Kannada", "Punjabi"],
      genre: "Celebration",
      bpm: 132,
    },
  ],
];
function background(item) {
  if (item.track != null) return item.track;
  const scores = beds.map(
    ([, , speed, tags]) =>
      (tags.split(" ").includes(item.mood) ? 5 : 0) +
      (item.pace === speed ? (item.manualPace ? 7 : 3) : 0) +
      (tags.includes(item.autoMood) ? 1 : 0),
  );
  return scores.indexOf(Math.max(...scores));
}
