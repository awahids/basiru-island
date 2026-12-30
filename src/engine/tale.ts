import { lifePages, lifeScene, type LifeScene } from "./living";
import { t as tr } from "../lang";
import { rulePages, type RuleScene } from "./rule";
import { ashAim, ashOn, ashPages, ashScene, type AshScene } from "./ash";
import { fourAim, fourPages, fourScene, past, type FourScene } from "./four";
import { yearAim, yearPages, yearScene, type YearScene } from "./years";
import { BOAT_PRICE, type PersonId, type Story } from "./story";

/** The main story. Four people each hold one side of a question; the player's answer becomes a long-term aim. */
export const REASONS = {
  beauty: { say: "To make this place more beautiful", short: "Make the island beautiful", unit: "things placed", goals: [8, 20, 40] },
  craft: { say: "To do one thing well, and patiently", short: "Do one thing well", unit: "fish caught", goals: [6, 15, 30] },
  care: { say: "To be there when someone needs me", short: "Be there for others", unit: "people helped", goals: [4, 10, 20] },
  living: { say: "To grow what feeds the people around me", short: "Feed the people around me", unit: "rice harvested", goals: [20, 60, 120] },
} as const;
export type ReasonId = keyof typeof REASONS;
export const REASON_IDS = Object.keys(REASONS) as ReasonId[];
export const GIFTS = [30, 60, 120];

export type Tale = {
  /** 0 letter unread, 1 look for Yuki, 2 earn the lights, 3 light the lantern, 4 living with an answer. */
  step: 0 | 1 | 2 | 3 | 4;
  lights: PersonId[];
  reason: ReasonId | null;
  /** What had been done when the answer was given, and how many aims were reached since. */
  base: number; tier: number;
  caught: number; reaped: number;
  /** The second part. 0 not begun, 1 climb the mountain, 2 buy the boat, 3 reach Harbor Isle, 4 help Nami and Goro, 5 reach Quiet Isle, 6 help Isamu, 7 meet Sayo, 8 she is home. */
  chapter: number;
  keeps: string[];
  /** How Isamu was told the truth. */
  word: "honest" | "gentle" | "patient" | null;
  /** Lines Sayo has said at home. */
  told: number;
};
/** What someone has to say before anything else, if the story has reached them. */
export function talkScene(s: Story, id: PersonId): SceneId | null {
  const told = mainScene(s, id);
  return !told || told === "chat" ? lifeScene(s, id) ?? told : told;
}
function mainScene(s: Story, id: PersonId): SceneId | null {
  const { tale: t } = s, stage = s.people[id].stage, ash = ashScene(s, id);
  if (ash && !ash.startsWith("hello:")) return ash;
  const four = fourScene(s, id);
  if (four || ash) return four ?? ash;
  const year = yearScene(s, id);
  if (year) return year;
  if (id === "yuki" && t.step === 1) return "welcome";
  if (lightReady(s, id)) return `light:${id}`;
  if (id === "kenji" && !s.boat) return "boat";
  if (id === "nami") return t.chapter === 3 ? "nami" : t.chapter === 4 && stage >= 1 && !t.keeps.includes("recipe") ? "recipe" : null;
  if (id === "goro") return t.chapter === 4 && stage >= 1 && !t.keeps.includes("chart") ? "chart" : null;
  if (id === "isamu") return t.chapter === 5 ? "isamu" : t.chapter === 6 && stage >= 2 ? "notebook" : null;
  if (id === "sayo") return t.chapter === 7 ? "reunion" : "chat";
  return null;
}
/** Sayo is away until the second lantern burns, waits on Quiet Isle, and then comes home. */
/** Laila and Pak Daeng come as the place grows. */
export const isHere = (s: Story, id: PersonId): boolean => ((id === "sayo" || id === "isamu") && s.ash.at === "cross" ? false : id === "sayo" && s.ash.at === "isamu" ? false : id === "naya" ? past(s.four, "naya") : id === "laila" ? s.crew.rank > 0 : id === "daeng" ? s.crew.rank > 1 : id === "sayo" ? s.tale.chapter >= 7 : id !== "aoi" || s.rule.picks.boats === "all" || s.rule.picks.boats === "limit");
export const freshTale = (): Tale => ({ step: 0, lights: [], reason: null, base: 0, tier: 0, caught: 0, reaped: 0, chapter: 0, keeps: [], word: null, told: 0 });

/** What each light stands for. */
export const SIDES: Partial<Record<PersonId, string>> = { haru: "What you love", jiro: "What you do well", yuki: "What others need", mika: "What keeps you" };
/** Someone hands over their light after two favours. */
export const lightReady = (s: Story, id: PersonId): boolean => s.tale.step >= 2 && !!SIDES[id] && !s.tale.lights.includes(id) && s.people[id].stage >= 2;

/** How much was done for a reason, ever. `placed`: things the player added to the island. */
export const deeds = (s: Story, r: ReasonId, placed: number): number =>
  r === "beauty" ? placed : r === "craft" ? s.tale.caught : r === "living" ? s.tale.reaped : Object.values(s.people).reduce((t, p) => t + p.stage, 0);
export function aim(s: Story, placed: number): { have: number; need: number } | null {
  const { reason, tier, base } = s.tale;
  if (!reason || tier >= GIFTS.length) return null;
  const need = REASONS[reason].goals[tier];
  return { have: Math.max(0, Math.min(need, deeds(s, reason, placed) - base)), need };
}
export const objective = (t: Tale): string =>
  t.step < 2 ? tr("Find Yuki at the shrine") : t.step === 2 ? tr("Earn four lights: {n}/4", { n: t.lights.length }) : t.step === 3 ? tr("Go to the old lantern")
    : tr(["", "Climb to the mountain top", "Buy a boat from Kenji at the pier", "Sail to Harbor Isle", "Help Nami and Goro: {n}/2", "Sail to Quiet Isle", "Do Isamu two favours", "Find Grandmother on Quiet Isle"][t.chapter] || REASONS[t.reason!].short, { n: t.keeps.length });

/** What the whole story asks for now, whichever part it is in. */
export const goal = (s: Story): string => { const a = ashOn(s) ? ashAim(s.ash) : fourAim(s); if (a) return tr(a.text, a.vars); const y = yearAim(s); return y ? tr(y) : objective(s.tale); };

export type SceneId = "letter" | "welcome" | `light:${PersonId}` | "cold" | "dim" | "question" | "lit" | "postcard" | "sit"
  | "view" | "boat" | "nami" | "recipe" | "chart" | "isamu" | "notebook" | "relit" | "reunion" | "chat" | "rank:1" | "rank:2" | RuleScene | AshScene | FourScene | YearScene | LifeScene;
/** `from`: a person speaks, "pen" is Sayo writing, null is plain narration. */
export type Page = { from: PersonId | "pen" | null; text: string; choices?: { id: string; text: string }[] };

const LIGHTS: Partial<Record<PersonId, string[]>> = {
  haru: [
    "Do you know that you hum when you plant things? You did it the whole time.",
    "Sayo says that's how you can tell. It isn't what you're proud of. It's what you hum to.",
    "Here, take my light. It's for what you love.",
  ],
  jiro: [
    "Fifty years I've fished this water. For the first ten I was terrible. Nobody ever tells you that part.",
    "But you waited. Properly. Hands still, eyes open. That's worth something, even if no one claps.",
    "My light, then. It's for what you do well, and for all the years it takes.",
  ],
  yuki: [
    "People think I pray all day. Mostly I sweep the steps, so that nobody slips.",
    "Two lanterns on a dark path. It isn't much. But someone walked home safely last night and never wondered why.",
    "This is my light. It's for what others need.",
  ],
  mika: [
    "My mother used to say you can't eat a dream. Then she'd dream all through supper.",
    "A full bowl lets you think about other things. There's no shame in work that feeds you.",
    "Take my light. It's for what keeps you going.",
  ],
};
const ANSWERS: Record<ReasonId, string> = {
  beauty: "So it is beauty. Good. A garden is never finished, and that's the best thing about it. There will always be a morning that needs you.",
  craft: "So it is the work itself. Good. You will never be done learning it. That sounds like bad news until about the third year.",
  care: "So it is people. Good. Only remember to look after yourself too. A lantern that nobody looks after is just a stone with a hat.",
  living: "So it is the harvest. Good. The field asks the same question every year, and it never gets bored with the answer.",
};
const POSTCARDS: Record<ReasonId, string[]> = {
  beauty: [
    "A sailor here has heard of our island. \"The one with the flowers,\" he said. I said nothing and felt very tall.",
    "I painted your garden from memory for the woman who runs the inn. She hung it by the door. People stop to look.",
    "Do you see it now? You didn't decorate a place. You made a place that people miss.",
  ],
  craft: [
    "Jiro writes that you lost a fish and laughed about it. He underlined \"laughed\".",
    "I tried fishing here. I was terrible. Then I thought of you, and stayed another hour.",
    "One day the hands simply know, and it goes quiet inside. You'll have noticed by now. That's what the waiting was for.",
  ],
  care: [
    "Three letters came this week, and your name was in every one. I don't think they told each other.",
    "You can't carry everybody. But I hear that you walk beside them, and that's usually what they wanted.",
    "I used to think the island needed a lantern. It needed someone who'd notice when it was dark.",
  ],
  living: [
    "Mika sent me a handful of your rice. I cooked it in a strange kitchen, and the whole room smelled of home.",
    "Hard work and a full bowl. When I was young I thought that was a small life. What a silly girl.",
    "A whole village ate from what you grew. Say that once, out loud. Then go and plant some more.",
  ],
};
const HOME = [
  "You moved the bench. No? Then I've shrunk. It happens at my age.",
  "Isamu's light is a little late tonight. He'll be burning his supper. Some things you can tell from here.",
  "I went all that way to see the other side of the sea. Do you know what's there? People looking at this side.",
  "Yuki says you never once complained about the steps. I told her you're my grandchild. She said that explained nothing.",
  "Plum rice, for two. I crossed out the \"two\" this morning and wrote \"three\".",
  "You used to count fireflies here. Go on, then. I'll wait. I'm good at waiting now.",
];
const REASON_CHOICES = REASON_IDS.map((id) => ({ id, text: REASONS[id].say }));

/** The pages of a scene, in the chosen language. */
export const scene = (id: SceneId, s: Pick<Story, "tale" | "rule" | "ash" | "four" | "people" | "crew" | "coins" | "years" | "boat" | "life" | "water" | "fate" | "bonds" | "trade">): Page[] =>
  (id.startsWith("life:") ? lifePages(id as LifeScene, s) : id.startsWith("rule:") || id.startsWith("low:") ? rulePages(id as RuleScene, s) : id.startsWith("four:") ? fourPages(id as FourScene, s) : id.startsWith("year:") ? yearPages(id as YearScene, s) : id.startsWith("ash:") || id.startsWith("hello:") ? ashPages(id as AshScene, s) : written(id as TaleScene, s.tale, s.boat)).map((p) => ({ ...p, text: tr(p.text), choices: p.choices?.map((c) => ({ ...c, text: tr(c.text) })) }));
type TaleScene = Exclude<SceneId, RuleScene | AshScene | FourScene | YearScene | LifeScene>;
function written(id: TaleScene, t: Tale, boat: boolean): Page[] {
  const said = (from: Page["from"], ...texts: string[]): Page[] => texts.map((text) => ({ from, text }));
  if (id.startsWith("light:")) { const who = id.slice(6) as PersonId; return said(who, ...LIGHTS[who]!); }
  switch (id as Exclude<TaleScene, `light:${PersonId}`>) {
    case "rank:1": return said("yuki",
      "Kenji repainted the board at the pier this morning. It used to say hamlet. Now it says village, and the paint is still wet.",
      "Word gets around. A weaver called Laila has taken the room beside the storehouse. She brought a loom and no furniture.",
      "There's space for more hands now, if you build them houses. And the old men want a berugak: a floor, a roof, and nothing to do. You'll find it under Build.");
    case "rank:2": return said("kenji",
      "Two ships this morning, and neither of them was lost. They asked for the harbour. I said, you're standing in it.",
      "A man called Daeng came off the second one with a ledger under his arm. He says a port without a harbour master is only a beach with opinions.",
      "So we're a harbour town. There's work for more hands again, if you build them houses. And build us a gate, so that people know where the sea stops and we begin.");
    case "letter": return said("pen",
      "Little one, if this letter found you, the city has kept you busy again. You used to count fireflies here until you fell asleep standing up. When did you last count anything but hours?",
      "I am eighty-one, and I've looked at the same sea all my life without once seeing its other side. So I have taken the morning boat. Don't worry about me. Be a little envious.",
      "There is a word you should know: basiru. Today we build yours, tomorrow someone else's. Every roof on this island went up that way, mine too. When something is too heavy for you, say it out loud, and somebody will come.",
      "Someone must mind the island while I'm away. The old lantern by the shrine has gone dark, and matches won't help. It doesn't burn oil. It burns an answer.",
      "The question is a small one: why do you get up in the morning? I asked you once, and you said, \"Because the alarm rings.\" Stay until you have a better one.");
    case "welcome": return said("yuki",
      "You must be Sayo's grandchild. You stand just like her, as if the ground were about to ask you something.",
      "She kept the old lantern for sixty years. It went out the morning she left. I've tried matches. I've tried asking politely.",
      "She said four of us each carry a small light, and that yours needs all four. Haru, Mika, old Jiro by the pond, and me.",
      "Do each of us a favour or two. And take your time. Nobody hands a light to someone who is running.");
    case "cold": return said(null, t.step < 2 ? "Your grandmother's lantern. It's taller than you remember, and quite dark." : tr("The old lantern is dark. It has room for four small lights. You carry {n}.", { n: t.lights.length }));
    case "dim": return [{ from: null, text: "The four lights stir in your bag. But the sun is still up, and they are too small to see by day.", choices: [{ id: "wait", text: "Wait for evening" }, { id: "no", text: "Come back later" }] }];
    case "question": return [...said(null,
      "You set the lights inside, one after another. They don't catch. They lean toward you, as if they were listening.",
      "What you love. What you do well. What others need. What keeps you. They were never four answers. They are four sides of one question."),
    { from: null, text: "Why do you get up in the morning?", choices: REASON_CHOICES }];
    case "lit": return [
      { from: null, text: "The lantern takes the words, thinks about them, and burns. Far out on the water, something small seems to wink back." },
      { from: null, text: "In the morning the first boat brings a letter." },
      ...said("pen", "Little one, I saw it from the far shore last night. One small light, just where home should be.", ANSWERS[t.reason!],
        "A reason isn't a finish line. It's only something to walk toward. If yours changes one day, tell the lantern. It has heard every one of mine.",
        "The other side of the sea has very good noodles, by the way. I may be a while.")];
    case "postcard": return said("pen", POSTCARDS[t.reason!][Math.min(t.tier, 2)]);
    case "sit": return [{ from: null, text: tr("The lantern burns steadily. Your answer was: \"{say}.\" Is it still true?", { say: tr(REASONS[t.reason!].say) }), choices: [{ id: "keep", text: "Yes, it still is" }, ...REASON_CHOICES.filter((c) => c.id !== t.reason)] }];
    // --- the second part
    case "view": return [
      ...said(null, boat ? "From up here you can see everything: the shrine, the fields, your own small light. And far to the south, past the beach, two islands. So that is where your boat can take you." : "From up here you can see everything: the shrine, the fields, your own small light. And far to the south, past the beach, two islands you had taken for clouds.",
        "Wedged under the gate is a biscuit tin. Inside is a notebook, in your grandmother's hand."),
      ...said("pen", "My brother Isamu rowed away when he was nineteen. I called him selfish, and he didn't turn round. That night I lit the lantern to say I was sorry. Across the water, he lit his.",
        "We said good night like that for fifty years. Then, ten winters ago, his light stopped. I've lit mine every evening all the same. I think he is still angry with me."),
      ...said(null, "On the last page there are only four words: \"Go and see, Sayo.\"")];
    case "boat": return [
      ...said("kenji", "You're looking at her, aren't you? I built her for someone who never came back for her. Cedar, dry as a biscuit, turns on a coin.",
        t.chapter >= 2 ? "So Sayo is your grandmother. She left in a thing with a bucket for a bailer. I told her so. Nobody tells Sayo." : "There are two islands out there. Folk here talk about them. Folk here don't go."),
      { from: "kenji", text: tr("{n} coins. I know. But I don't sell cheap boats. I've met the sea.", { n: BOAT_PRICE }), choices: [{ id: "buy", text: tr("Buy the boat for {n} coins", { n: BOAT_PRICE }) }, { id: "work", text: "Is there anything I can do for you?" }, { id: "no", text: "I'm still saving" }] }];
    case "nami": return said("nami",
      "New face! Sit. Eat. Talk after. That's the rule of this harbour, and I made it up myself.",
      "Sayo? Small, loud, pays in stories? She had the window seat for weeks. Every evening she took a lamp to the pier and waved it at the sea. We thought she was mad.",
      "Then one night the sea waved back, and she cried into my best broth. That was you, wasn't it?",
      "Next morning she went out to Quiet Isle. You'll need Goro's chart to follow her. Do each of us a favour, and you'll have the whole story.");
    case "recipe": return said("nami",
      "She left this with me, to keep it dry. It's a recipe for plum rice, for two. All these years, and she never crossed out the second bowl.",
      "It was her brother's favourite. She told me that by accident, and then ordered a great deal of tea.");
    case "chart": return said("goro",
      "I've mapped every rock from here to Quiet Isle. I put them where they are, which is more than most mapmakers do.",
      "Your grandmother set out three times that morning. Twice she came back for her umbrella. It wasn't raining.",
      "Here's the chart. The mist out there eats boats that guess.");
    case "isamu": return [
      ...said("isamu", "A visitor. That makes two this year. The first came three times, stood on my pier, and left without a word. I heard the oars.",
        "There was a light on your side once. My sister's. We said good night with them for fifty years. Then, ten winters ago, hers went out.",
        "I lit mine for a month after that. Then I thought: she has finally had enough of me. And I let it go dark."),
      ...said(null, "He pours you tea. He finds the cup with his fingertips, and then the edge of the table. When he smiles, he is looking a little to the left of you.")];
    case "notebook": return [
      ...said("isamu", "You're kind to an old man. You stand like her, you know. I can hear it. As if the ground were about to ask you something."),
      ...said(null, "Her lantern never went out. Not for one night in ten years. You understand now what did."),
      { from: null, text: "The notebook is in your bag. What do you do?", choices: [{ id: "honest", text: "Tell him: \"It never went out. You couldn't see it any more.\"" }, { id: "gentle", text: "Sit down and read the notebook to him" }, { id: "patient", text: "Light his lantern first, and let her answer" }] }];
    case "relit": return [
      ...(t.word === "honest" ? said("isamu", "Ten years. I was angry at a light for ten years, and it was my own eyes.", "He laughs at that. He laughs until he has to sit down.").map((p, i) => (i ? { ...p, from: null } : p))
        : t.word === "gentle" ? said(null, "You read until the tea is cold. At \"Go and see, Sayo\" he reaches over and closes the book himself.")
          : said("isamu", "Light it? What for? ...Fine. You can't rush a lamp, but you can keep it company. Show me the wick. My hands still know the way.")),
      ...said(null, "Together you light the second lantern. He can't see it. But he turns his face to it, the way you turn to the sun.",
        "Far off, someone starts to shout. There is a splash of oars, and a voice that would carry across any sea.")];
    case "reunion": return [
      ...said("sayo", "Little one! You came in Kenji's boat? The good one? I had a bucket!", "Three times I got as far as this pier. Eighty-one years old, and frightened of my own little brother.",
        t.word === "honest" ? "You told him straight out? Good. We're a family that should have tried that sooner." : t.word === "gentle" ? "You read it to him? All of it? Even the page where I call him a turnip?" : "You let the lantern say it. That's how I'd have done it. It took me fifty years too long."),
      ...said("isamu", "Sayo. You still walk like a cart full of pots."), ...said("sayo", "And you still can't make tea."),
      ...said(null, "Nobody says sorry. They hold on to each other's sleeves for a long while, and that seems to cover it."),
      ...said("sayo", tr("So you found your answer. \"{say}.\" I'd like to see what that looks like. Take me home, will you? Isamu will want his good night at eight.", { say: tr(REASONS[t.reason!].say) }))];
    case "chat": return said("sayo", HOME[t.told % HOME.length]);
  }
}
