import { type PersonId, type Story } from "./story";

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
};
export const freshTale = (): Tale => ({ step: 0, lights: [], reason: null, base: 0, tier: 0, caught: 0, reaped: 0 });

/** What each light stands for. */
export const SIDES: Record<PersonId, string> = { haru: "What you love", jiro: "What you do well", yuki: "What others need", mika: "What keeps you" };
/** Someone hands over their light after two favours. */
export const lightReady = (s: Story, id: PersonId): boolean => s.tale.step >= 2 && !s.tale.lights.includes(id) && s.people[id].stage >= 2;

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
  t.step < 2 ? "Find Yuki at the shrine" : t.step === 2 ? `Earn four lights: ${t.lights.length}/4` : t.step === 3 ? "Go to the old lantern" : REASONS[t.reason!].short;

export type SceneId = "letter" | "welcome" | `light:${PersonId}` | "cold" | "dim" | "question" | "lit" | "postcard" | "sit";
/** `from`: a person speaks, "sayo" writes, null is plain narration. */
export type Page = { from: PersonId | "sayo" | null; text: string; choices?: { id: string; text: string }[] };

const LIGHTS: Record<PersonId, string[]> = {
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
  care: "So it is people. Good. Only remember to look after yourself too. A lantern with no oil is just a stone with a hat.",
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
const REASON_CHOICES = REASON_IDS.map((id) => ({ id, text: REASONS[id].say }));

export function scene(id: SceneId, t: Tale): Page[] {
  const said = (from: Page["from"], ...texts: string[]): Page[] => texts.map((text) => ({ from, text }));
  if (id.startsWith("light:")) { const who = id.slice(6) as PersonId; return said(who, ...LIGHTS[who]); }
  switch (id as Exclude<SceneId, `light:${PersonId}`>) {
    case "letter": return said("sayo",
      "Little one, if this letter found you, the city has kept you busy again. You used to count fireflies here until you fell asleep standing up. When did you last count anything but hours?",
      "I am eighty-one, and I've looked at the same sea all my life without once seeing its other side. So I have taken the morning boat. Don't worry about me. Be a little envious.",
      "Someone must mind the island while I'm away. The old lantern by the shrine has gone dark, and matches won't help. It doesn't burn oil. It burns an answer.",
      "The question is a small one: why do you get up in the morning? I asked you once, and you said, \"Because the alarm rings.\" Stay until you have a better one.");
    case "welcome": return said("yuki",
      "You must be Sayo's grandchild. You stand just like her, as if the ground were about to ask you something.",
      "She kept the old lantern for sixty years. It went out the morning she left. I've tried matches. I've tried asking politely.",
      "She said four of us each carry a small light, and that yours needs all four. Haru, Mika, old Jiro by the pond, and me.",
      "Do each of us a favour or two. And take your time. Nobody hands a light to someone who is running.");
    case "cold": return said(null, t.step < 2 ? "Your grandmother's lantern. It's taller than you remember, and quite dark." : `The old lantern is dark. It has room for four small lights. You carry ${t.lights.length}.`);
    case "dim": return [{ from: null, text: "The four lights stir in your bag. But the sun is still up, and they are too small to see by day.", choices: [{ id: "wait", text: "Wait for evening" }, { id: "no", text: "Come back later" }] }];
    case "question": return [...said(null,
      "You set the lights inside, one after another. They don't catch. They lean toward you, as if they were listening.",
      "What you love. What you do well. What others need. What keeps you. They were never four answers. They are four sides of one question."),
    { from: null, text: "Why do you get up in the morning?", choices: REASON_CHOICES }];
    case "lit": return [
      { from: null, text: "The lantern takes the words, thinks about them, and burns. Far out on the water, something small seems to wink back." },
      ...said("sayo", "Little one, I saw it from the far shore last night. One small light, just where home should be.", ANSWERS[t.reason!],
        "A reason isn't a finish line. It's only something to walk toward. If yours changes one day, tell the lantern. It has heard every one of mine.",
        "The other side of the sea has very good noodles, by the way. I may be a while.")];
    case "postcard": return said("sayo", POSTCARDS[t.reason!][Math.min(t.tier, 2)]);
    case "sit": return [{ from: null, text: `The lantern burns steadily. Your answer was: "${REASONS[t.reason!].say}." Is it still true?`, choices: [{ id: "keep", text: "Yes, it still is" }, ...REASON_CHOICES.filter((c) => c.id !== t.reason)] }];
  }
}
