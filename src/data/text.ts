/** Every word the player can read. A test checks that nothing but plain English text appears here. */
export const TEXT = {
  noPicture: { heading: "No 3D here", body: "This browser cannot draw 3D pictures. Turn on hardware acceleration in its settings, or open this page in a recent Chrome, Edge, Firefox or Safari." },
  title: { hook: "Get hit.", press: "Press any key", tap: "Tap anywhere", name: "HIT ME", place: "Based on the Yanshui Beehive Fireworks Festival in Taiwan" },
  festival: {
    heading: "Yanshui Beehive Fireworks Festival", go: "Start the game",
    facts: [
      ["Where", "In Yanshui, a small town in Tainan, in the south of Taiwan."],
      ["When", "Every year on the 15th day of the lunar new year, in February or March."],
      ["Why", "In 1885 a deadly sickness, cholera, spread through the town. People asked the god Guan Yu for help. They carried him through the streets and lit firecrackers all night, to drive the sickness out."],
      ["Today", "The town still remembers that night and wishes for a healthy, lucky year. Thousands of people in helmets stand in front of the beehives, great walls of rockets, because being hit brings luck."],
    ],
    game: "This game takes you into that night. Get hit, and save the town.",
  },
  notice: { heading: "Before you walk in", body: "Flashing lights and loud sounds. Real rockets injure people every year. This is only a game.", play: "Play", settings: "Settings" },
  story: {
    heading: "One night. Eight levels.", go: "Run",
    lines: ["Eight devils of sickness sleep in eight rocket towers.", "Every rocket that hits you makes you stronger. Seven rivals want the same rockets.", "Beat each devil, take its power, rebuild the town and become its mayor."],
  },
  menu: { heading: "Yanshui tonight", go: "Run to level {number}", again: "New night", towers: "Start at a level", locked: "Win the levels before it", best: "Best night: {hits} hits", settings: "Settings" },
  /** The line at the top of the picture. */
  goal: {
    race: "Level {number}: reach {tower} in {left}", there: "Level {number}: it fires in {left}", fire: "Get hit! {shots} rockets left", tally: "{hits} hits at {tower}", short: "{need} hits wake the devil. It fires again!", wake: "{devil} is awake",
    devil: "Get hit to charge, then flash through {devil}", gift: "Level {number} won", build: "Level {number} won", crowned: "The night is over",
  },
  play: { hits: "hits", here: "{hits} of {need} here", light: "light", row: "x{row}", you: "You", charge: "Charge {charge}", ready: "Flash through it!", rider: "E: ride", off: "E: get off", burnt: "Coat {share}% burnt", selfie: "You, right now", lead: "You lead!", passed: "{name} passed you", overtook: "You passed {name}", tower: "Level {number}", run: "{shots} rockets wait at {tower}. Follow the line on the map.", won: "Level {number} won!", first: "You are the first to win it.", grown: "You are a {rank} now. {count} of 8 powers.", rise: "Power {count} of 8", locked: "It drew back into the tower. Get hit again!" },
  touch: { jump: "Jump", run: "Run", flash: "Flash", power: "Power", ride: "Ride", see: "See me", pause: "Pause" },
  teach: {
    move: { keys: "Run with WASD or the arrow keys", touch: "Drag on the left to run, on the right to look" },
    look: { keys: "Click, then move the mouse to look around", touch: "Drag on the right to look around" },
    run: { keys: "Hold Shift to sprint", touch: "Hold Run to sprint" },
    ride: { keys: "Press E next to a bike", touch: "Tap Ride next to a bike" },
    catch: { keys: "Stand in the glowing rings, where rockets land", touch: "Stand in the glowing rings, where rockets land" },
    jump: { keys: "Space jumps. Jump again as you land to bounce higher", touch: "Jump again as you land to bounce higher" },
    flash: { keys: "Press F to flash. Time slows down for a moment", touch: "Tap Flash. Time slows down for a moment" },
    strike: { keys: "Charged! Press F to flash straight through the devil", touch: "Charged! Flash straight through the devil" },
    power: { keys: "Press Q to use your power", touch: "Tap Power to use your power" },
    see: { keys: "Press C to see yourself", touch: "Tap See me to look at yourself" },
  },
  places: {
    temple: "Temple Yard", market: "the Night Market", park: "Willow Park", station: "Hill Station", school: "the School Field", cinema: "the Cinema Square", harbour: "the Old Harbour", hall: "the Town Hall",
  },
  powers: {
    thunder: { name: "Blue Thunder", line: "Lightning in your hands pulls every rocket near you." },
    orb: { name: "Storm Orb", line: "A ball of wind sucks all rockets of the square into you." },
    heal: { name: "Healing Light", line: "Closes your burns, and turns them into hits." },
    rush: { name: "Red Thunder", line: "Red lightning in your legs. Nobody runs faster." },
    devil: { name: "Devil Blade", line: "Horns, black armour and a sword as long as you. Every hit counts twice." },
    phoenix: { name: "Phoenix Cloak", line: "Burning wings catch rockets far around you, and you glide." },
    still: { name: "Time Seal", line: "Rockets hang still in the air. You do not." },
    crown: { name: "Crown of Fire", line: "Everything at once. The town has never seen this." },
  },
  grades: ["", "I", "II", "III"],
  /** What the town calls the player, from no power to all eight. */
  ranks: ["Newcomer", "Spark Runner", "Storm Runner", "Night Healer", "Red Racer", "Devil Tamer", "Phoenix Rider", "Time Keeper", "Fire King"],
  help: {
    heading: "How to play", close: "Got it", open: "How to play",
    touch: [["Left side", "Drag to run"], ["Right side", "Drag to look around"], ["Jump", "Jump. Tap again as you land to bounce higher"], ["Run", "Hold to sprint"], ["Ride", "Turns gold next to a bike. Tap to ride, tap again to get off"], ["Flash", "A fast dash. It also strikes the devil"], ["Power", "Use the power you won"], ["See me", "Hold to look at yourself"]],
    keys: [["WASD", "Run"], ["Mouse", "Click, then look around"], ["Space", "Jump. Press again as you land to bounce higher"], ["Shift", "Hold to sprint"], ["E", "Ride a bike, get off"], ["F", "A fast dash. It also strikes the devil"], ["Q", "Use the power you won"], ["C", "Hold to look at yourself"]],
  },
  gift: { use: "Press Q to use it", tap: "Tap Power to use it" },
  build: {
    heading: "Light for the town", have: "You carry {light} light", cost: "{cost} light, +{votes} votes", done: "Run to level {number}", soon: "Level {number} starts in {left}. Follow the line to {tower}.", closer: "{left} more, and you are the most powerful person in town.", last: "Let the town vote", poor: "Needs {cost} light",
    lamps: { name: "New street lamps", line: "No dark corner is left." }, blossom: { name: "Cherry blossom", line: "Every tree in town flowers." }, shops: { name: "Open the shops", line: "Windows light up in every street." }, fountain: { name: "Park fountain", line: "Water and colours in Willow Park." },
    billboards: { name: "Bright billboards", line: "The roofs start to talk." }, boats: { name: "Lantern boats", line: "A hundred lights on the harbour." }, wheel: { name: "Harbour wheel", line: "Seen from every street." }, statue: { name: "A statue of you", line: "In front of the town hall. Too much? No." },
  },
  end: { mayor: "Mayor of Yanshui", second: "The town chose {name}", mayorLine: "{votes} votes. The bravest runner this town has ever had.", secondLine: "You came in at number {place}. Your town and your powers are kept for the next night.", towers: "Hits, tower by tower", total: "Hits", row: "Longest row", again: "One more night", share: "Show a friend", menu: "Back to the start" },
  pause: { heading: "A short breath", resume: "Run on", settings: "Settings", leave: "Leave the night" },
  settings: { heading: "Settings", music: "Music", effects: "Sounds", calm: "Reduced motion", quality: "Graphics", auto: "Automatic", high: "High", low: "Low", large: "Larger text", left: "Touch buttons on the left", open: "Open every level", reset: "Forget my progress", resetSure: "Really forget everything?", close: "Done", blocked: "This browser does not allow saving. The game works, but forgets when you close it." },
  share: { line: "I was hit {hits} times and took {powers} powers.", foot: "Every other game teaches you to dodge.", save: "Save picture", copy: "Copy link", copied: "Copied", close: "Close" },
  shops: ["Mei's Noodles", "Paper Moon Books", "Juno Bikes", "Silver Barber", "Lotus Pharmacy", "Cloud Tea", "Old Kiln Pots", "Hana Flowers", "Tin Robot Toys", "Night Owl Records", "Blue Whale Fish", "Golden Thread", "Little Oven", "Corner 24", "Ping Hardware", "Moss Cafe"],
  offices: ["Harbour Radio", "Koi Cola", "Sky Tram", "Yanshui Post", "Crane Hotel", "Blue Bank"],
  tall: ["RAMEN", "HOTEL", "BOOKS", "ARCADE", "COFFEE", "KARAOKE", "FISH", "BIKES"],
  landmarks: { temple: "Guan Yu Temple", market: "Night Market", station: "Hill Station", school: "Yanshui School", cinema: "Blue Crane Cinema", harbour: "Old Harbour", hall: "Town Hall", good: "Good Luck", peace: "Peace", brave: "Be Brave", joy: "Joy", hit: "Hit Me" },
  billboards: [
    { big: ["THE LAST", "LANTERN"], small: "Blue Crane Cinema, tonight" }, { big: ["MEI'S", "NOODLES"], small: "Hot. Loud. Open late." }, { big: ["JUNO", "BIKES"], small: "Almost as fast as fire" }, { big: ["HARBOUR", "RADIO"], small: "98.5, all night long" },
    { big: ["PAPER", "MOON"], small: "Books you get lost in" }, { big: ["KOI", "COLA"], small: "Ice cold. Always." }, { big: ["BEEHIVE", "NIGHT"], small: "Eight towers. One mayor." }, { big: ["CLOUD", "TEA"], small: "Breathe out." },
  ],
} as const;

/** Fills {name} places in a sentence. */
export function say(text: string, values: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => (name in values ? String(values[name]) : whole));
}
