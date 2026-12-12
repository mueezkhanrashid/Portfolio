import { booking, experience, expertise, profile, projects, type Project } from "../data/site";
import { loadBookings, longDay, nextAvailableDay, scheduleLabel, slotsFor, today, utcLabel } from "./booking";
import { sanitizeSingleLine } from "./security";

/*
 * Milo's on-device intelligence engine.
 * Zero API keys, zero subscriptions, zero model downloads — runs instantaneously in the browser
 * and derives every answer dynamically from `src/data/site.ts` and live booking availability.
 * When you update your real projects, experience or bio in `src/data/site.ts`, Milo updates automatically.
 */

export type BotAction = {
  label: string;
  kind: "section" | "project" | "email" | "booking" | "cv";
  target: string;
};

export interface BotReply {
  text: string;
  action?: BotAction;
  card?: "booking";
  projectCard?: Project;
  suggestions: string[];
  nextContext: BotContext;
}

export interface BotContext {
  lastProjectId: string | null;
  lastIntent: string | null;
  seenProjectIds: string[];
}

export const INITIAL_CONTEXT: BotContext = {
  lastProjectId: null,
  lastIntent: null,
  seenProjectIds: [],
};

const STOP_WORDS = new Set([
  "a", "an", "the", "is", "are", "was", "were", "be", "to", "of", "in", "on", "at", "for", "with",
  "about", "and", "or", "it", "this", "that", "he", "his", "him", "you", "your", "i", "me", "my",
  "we", "can", "could", "would", "do", "does", "did", "tell", "show", "give", "get", "know", "have",
  "has", "please", "hey", "hi", "hello", "what", "whats", "who", "how", "where", "when", "why",
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s-]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 1 && !STOP_WORDS.has(word));
}

/** Fast bounded Levenshtein distance for typo-tolerant matching. */
function editDistance(a: string, b: string, max = 2): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let curr = i;
    let rowMin = curr;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const next = Math.min(prev[j] + 1, curr + 1, prev[j - 1] + cost);
      prev[j - 1] = curr;
      curr = next;
      if (next < rowMin) rowMin = next;
    }
    prev[b.length] = curr;
    if (rowMin > max) return max + 1;
  }
  return prev[b.length];
}

function fuzzyHas(tokens: string[], keywords: string[]): number {
  let score = 0;
  for (const token of tokens) {
    for (const kw of keywords) {
      if (token === kw) {
        score += 3;
      } else if (token.length >= 4 && kw.length >= 4 && (token.startsWith(kw) || kw.startsWith(token))) {
        score += 2;
      } else if (token.length >= 5 && kw.length >= 5 && editDistance(token, kw, 1) <= 1) {
        score += 2;
      } else if (token.length >= 7 && kw.length >= 7 && editDistance(token, kw, 2) <= 2) {
        score += 1;
      }
    }
  }
  return score;
}

function pakistanTimeNow(): string {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: booking.timeZone,
  }).format(new Date());
}

/** Live lookup of the next open slot right now, taking local requested slots into account. */
function nextOpenSlotSummary(): string {
  const now = Date.now();
  const mine = loadBookings().map((item) => item.start);
  const day = nextAvailableDay(today(now), now, mine);
  if (!day) return `Check the calendar for ${scheduleLabel()} (${booking.timeZoneLabel}).`;
  const groups = slotsFor(day, now, mine);
  const firstSlot = groups.flatMap((group) => group.slots).find((slot) => slot.available);
  if (!firstSlot) return `Openings run ${scheduleLabel()} ${booking.timeZoneLabel}.`;
  return `The next open slot is ${longDay(day)} at ${firstSlot.label} ${booking.timeZoneLabel} (${utcLabel}).`;
}

/** Builds a flat list of every known skill/tool dynamically from `src/data/site.ts`. */
function getKnownSkills(): { term: string; source: string; project?: Project }[] {
  const list: { term: string; source: string; project?: Project }[] = [];
  for (const project of projects) {
    for (const tool of project.tools) {
      list.push({ term: tool, source: `${project.title} (${project.category})`, project });
    }
  }
  for (const area of expertise) {
    for (const part of area.detail.replace(/\.$/, "").split(",")) {
      const clean = part.trim();
      if (clean) list.push({ term: clean, source: area.title });
    }
  }
  return list;
}

function findMentionedProject(rawLower: string, tokens: string[]): Project | null {
  for (const project of projects) {
    const titleLower = project.title.toLowerCase();
    if (rawLower.includes(titleLower)) return project;
    if (tokens.some((token) => token.length >= 4 && editDistance(token, titleLower, 1) <= 1)) {
      return project;
    }
    const categoryTokens = tokenize(project.category);
    if (categoryTokens.length > 0 && fuzzyHas(tokens, categoryTokens) >= 3) {
      return project;
    }
  }
  return null;
}

function findMentionedSkill(rawLower: string, tokens: string[]) {
  const skills = getKnownSkills();
  const matches: { term: string; source: string; project?: Project }[] = [];
  const seen = new Set<string>();

  for (const entry of skills) {
    const lower = entry.term.toLowerCase();
    const hit =
      (lower.length <= 3
        ? new RegExp(`\\b${lower.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(rawLower)
        : rawLower.includes(lower)) ||
      (lower.length >= 4 && tokens.some((token) => editDistance(token, lower, 1) <= 1));
    if (hit && !seen.has(lower)) {
      seen.add(lower);
      matches.push(entry);
    }
  }
  return matches;
}

const OTHER_TECH_NAMES = [
  "python", "django", "flask", "java", "spring", "php", "laravel", "ruby", "rails",
  "angular", "vue", "svelte", "flutter", "swift", "kotlin", "c#", "dotnet", ".net",
  "mongodb", "mysql", "graphql", "docker", "kubernetes", "aws", "azure", "gcp", "threejs", "webgl",
];

function findOtherTechQuestion(rawLower: string): string | null {
  for (const tech of OTHER_TECH_NAMES) {
    const pattern = new RegExp(`\\b${tech.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
    if (pattern.test(rawLower)) return tech;
  }
  return null;
}

function projectSuggestions(current: Project, seenIds: string[]): string[] {
  const other = projects.find((item) => item.id !== current.id && !seenIds.includes(item.id)) ??
    projects.find((item) => item.id !== current.id);
  return [
    `Tools used on ${current.title}`,
    other ? `Tell me about ${other.title}` : "Compare all projects",
    "Book a call",
  ];
}

/** Main conversational engine — fast, contextual, and grounded entirely in `site.ts`. */
export function askMilo(rawInput: string, context: BotContext): BotReply {
  const cleaned = sanitizeSingleLine(rawInput, 220);
  const lower = cleaned.toLowerCase();
  const tokens = tokenize(cleaned);
  const lastProject = context.lastProjectId
    ? projects.find((item) => item.id === context.lastProjectId) ?? null
    : null;

  // 1. Greeting or small talk
  if (/^(hi|hello|hey|salam|assalam|yo|hola|good\s*(morning|afternoon|evening)|howdy)[\s!.,?]*$/i.test(cleaned)) {
    return {
      text: `Hey! I'm Milo, ${profile.firstName}'s on-page assistant. Right now it's ${pakistanTimeNow()} ${booking.timeZoneLabel} in ${profile.city}. Ask me about ${profile.firstName}'s projects, tech stack, experience, or let's pick a time for a call.`,
      suggestions: ["Show me the work", "What's the next free slot?", `Who is ${profile.firstName}?`],
      nextContext: { ...context, lastIntent: "greeting" },
    };
  }

  // 2. Gratitude / farewell
  if (/^(thanks|thank you|thx|cheers|great|awesome|cool|nice|bye|goodbye|ok|okay)[\s!.,?]*$/i.test(cleaned)) {
    return {
      text: `Glad to help! If anything else comes up — or if you'd like to talk directly with ${profile.firstName} — I'm right here.`,
      action: { label: "Book an intro call", kind: "booking", target: "booking" },
      suggestions: ["See selected work", "Email Mueez", "What time is it there?"],
      nextContext: { ...context, lastIntent: "closing" },
    };
  }

  // 3. Follow-ups referencing the previously discussed project (never hijack explicit skill/booking/location questions)
  const hasExplicitTopic =
    Boolean(findMentionedProject(lower, tokens)) ||
    Boolean(findOtherTechQuestion(lower)) ||
    findMentionedSkill(lower, tokens).length > 0 ||
    /\b(slot|slots|book|booking|call|schedule|calendar|time|based|location|pakistan|nowshera|email|contact|cv|resume)\b/i.test(
      lower
    );

  if (lastProject && !hasExplicitTopic) {
    if (/\b(tool|tools|stack|tech|built with|language|languages|framework)\b|\b(use|used)\s+(for|on)\s+it\b/i.test(lower)) {
      return {
        text: `For ${lastProject.title}, ${profile.firstName} worked with ${lastProject.tools.join(", ")}. ${lastProject.approach}`,
        action: { label: `Open ${lastProject.title} case study`, kind: "project", target: lastProject.id },
        suggestions: ["What was the result?", "Show me another project", "Book a call"],
        nextContext: { ...context, lastIntent: "project-tools" },
      };
    }
    if (/\b(result|outcome|impact|metric|number|faster|achieve|more|detail|challenge|problem)\b/i.test(lower)) {
      return {
        text: `${lastProject.title} started with a clear problem: ${lastProject.challenge} The outcome: ${lastProject.outcome} (${lastProject.impact} ${lastProject.impactLabel}).`,
        action: { label: `Open ${lastProject.title} case study`, kind: "project", target: lastProject.id },
        suggestions: [`Tools used on ${lastProject.title}`, "Show me another project", "Book a call"],
        nextContext: { ...context, lastIntent: "project-outcome" },
      };
    }
    if (
      /\b(another|next|other)\s+(project|work|one|case|study)\b/i.test(lower) ||
      /^(another|next|next one|another one|show me another)[\s?!.]*$/i.test(cleaned)
    ) {
      const next =
        projects.find((item) => item.id !== lastProject.id && !context.seenProjectIds.includes(item.id)) ??
        projects[(projects.findIndex((item) => item.id === lastProject.id) + 1) % projects.length];
      const seen = Array.from(new Set([...context.seenProjectIds, next.id]));
      return {
        text: `Next up is ${next.title} (${next.year}) — ${next.summary} Built with ${next.tools.join(", ")}, delivering ${next.impact} ${next.impactLabel}.`,
        projectCard: next,
        suggestions: projectSuggestions(next, seen),
        nextContext: { lastProjectId: next.id, lastIntent: "project", seenProjectIds: seen },
      };
    }
  }

  // 4. Specific project inquiry
  const mentionedProject = findMentionedProject(lower, tokens);
  if (mentionedProject) {
    const seen = Array.from(new Set([...context.seenProjectIds, mentionedProject.id]));
    const asksStack = /\b(tool|stack|tech|built with|language)\b/i.test(lower);
    const detail = asksStack
      ? `It was built using ${mentionedProject.tools.join(", ")}. ${mentionedProject.approach}`
      : `${mentionedProject.challenge} ${mentionedProject.outcome}`;
    return {
      text: `${mentionedProject.title} (${mentionedProject.category}, ${mentionedProject.year}) — ${mentionedProject.summary} ${detail}`,
      projectCard: mentionedProject,
      suggestions: projectSuggestions(mentionedProject, seen),
      nextContext: { lastProjectId: mentionedProject.id, lastIntent: "project", seenProjectIds: seen },
    };
  }

  // 5. Specific technology / skill check (dynamically read from site.ts)
  const matchedSkills = findMentionedSkill(lower, tokens);
  if (matchedSkills.length > 0 && !/\b(book|call|time|slot|schedule)\b/i.test(lower)) {
    const primary = matchedSkills[0];
    const extraNames = matchedSkills.slice(1, 3).map((item) => item.term);
    const listText = extraNames.length > 0 ? `${primary.term}, ${extraNames.join(" & ")}` : primary.term;
    const allTools = Array.from(new Set(projects.flatMap((p) => p.tools)));
    return {
      text: `Yes — ${listText} is part of ${profile.firstName}'s toolkit (highlighted in ${primary.source}). Across the featured projects, the core stack includes ${allTools.join(", ")}.`,
      action: primary.project
        ? { label: `See ${primary.project.title}`, kind: "project", target: primary.project.id }
        : { label: "Explore expertise", kind: "section", target: "expertise" },
      suggestions: ["All skills & expertise", "Show me the work", "Book a call"],
      nextContext: {
        ...context,
        lastProjectId: primary.project?.id ?? context.lastProjectId,
        lastIntent: "skill-check",
      },
    };
  }

  // 6. Score core intents so multi-part or natural questions pick the best match
  const scores = {
    time:
      fuzzyHas(tokens, ["time", "clock", "timezone", "pkt", "hour", "now"]) +
      (/what time|current time|local time|time in|time there/i.test(lower) ? 6 : 0),
    booking:
      fuzzyHas(tokens, ["book", "call", "meeting", "meet", "slot", "slots", "calendar", "schedule", "appointment", "free", "tomorrow", "today", "intro"]) +
      (/book a call|next.*slot|schedule.*call|available.*slot|are you free|is he free/i.test(lower) ? 6 : 0),
    location:
      fuzzyHas(tokens, ["location", "based", "city", "country", "pakistan", "nowshera", "remote", "relocate", "live", "from"]),
    work:
      fuzzyHas(tokens, ["work", "project", "projects", "portfolio", "case", "study", "studies", "shipped", "built", "examples", "compare"]),
    skills:
      fuzzyHas(tokens, ["skill", "skills", "stack", "tech", "technology", "tools", "expertise", "service", "services", "capability", "frontend", "backend", "system", "systems", "design", "good"]),
    experience:
      fuzzyHas(tokens, ["experience", "career", "history", "resume", "cv", "company", "companies", "worked", "background", "years", "job", "role"]),
    about:
      fuzzyHas(tokens, ["about", "who", "mueez", "rashid", "person", "bio", "story", "hobby", "hobbies", "camera"]),
    contact:
      fuzzyHas(tokens, ["contact", "email", "mail", "reach", "hire", "hiring", "freelance", "rate", "rates", "price", "pricing", "cost", "budget", "collaborate", "quote"]),
    security:
      fuzzyHas(tokens, ["security", "secure", "privacy", "data", "tracking", "api", "ai", "how", "work"]),
  };

  // Multi-intent combo: location + booking/time
  if (scores.location >= 3 && (scores.booking >= 3 || scores.time >= 3)) {
    return {
      text: `${profile.firstName} is based in ${profile.location} (it's ${pakistanTimeNow()} ${booking.timeZoneLabel} right now) and collaborates with teams across time zones. ${nextOpenSlotSummary()}`,
      card: "booking",
      suggestions: ["Show me the work", "What can he build?", "Email Mueez"],
      nextContext: { ...context, lastIntent: "location-booking" },
    };
  }

  // Pick highest scoring intent
  const ranked = (Object.entries(scores) as [keyof typeof scores, number][]).sort((a, b) => b[1] - a[1]);
  const [topIntent, topScore] = ranked[0];

  if (topScore >= 2) {
    switch (topIntent) {
      case "time":
        return {
          text: `It's currently ${pakistanTimeNow()} ${booking.timeZoneLabel} in ${profile.location} (${utcLabel}). ${nextOpenSlotSummary()}`,
          card: "booking",
          suggestions: ["Book a call", "Where is he based?", "Show me the work"],
          nextContext: { ...context, lastIntent: "time" },
        };

      case "booking":
        return {
          text: `${profile.firstName} takes ${booking.durationMinutes}-minute ${booking.callTitle.toLowerCase()}s ${scheduleLabel()} (${booking.timeZoneLabel}). ${nextOpenSlotSummary()} You can also switch the calendar to your own time zone.`,
          card: "booking",
          suggestions: ["What time is it there?", "How do I email him?", "Show me the work"],
          nextContext: { ...context, lastIntent: "booking" },
        };

      case "location":
        return {
          text: `${profile.name} is based in ${profile.location} (${booking.timeZoneLabel}, ${utcLabel} — currently ${pakistanTimeNow()}). He works comfortably with remote teams across time zones.`,
          action: { label: "Book a call in your time zone", kind: "booking", target: "booking" },
          suggestions: ["Next available slot", "About Mueez", "See expertise"],
          nextContext: { ...context, lastIntent: "location" },
        };

      case "work": {
        const list = projects.map((p) => `${p.title} (${p.category} — ${p.impact} ${p.impactLabel})`).join("; ");
        return {
          text: `There are ${projects.length} featured case studies: ${list}. Ask about any one of them, or jump straight to the work section.`,
          action: { label: "Explore selected work", kind: "section", target: "work" },
          suggestions: projects.map((p) => `Tell me about ${p.title}`).slice(0, 3),
          nextContext: { ...context, lastIntent: "work" },
        };
      }

      case "skills": {
        const pillars = expertise.map((e) => e.title).join(", ");
        const tools = Array.from(new Set(projects.flatMap((p) => p.tools))).join(", ");
        return {
          text: `${profile.firstName}'s expertise spans three pillars: ${pillars}. Featured technologies include ${tools}, plus architecture, design systems, performance, and accessibility.`,
          action: { label: "See full expertise", kind: "section", target: "expertise" },
          suggestions: ["Show me the work", "Work experience", "Book a call"],
          nextContext: { ...context, lastIntent: "skills" },
        };
      }

      case "experience": {
        const timeline = experience.map((e) => `${e.role} at ${e.place} (${e.years})`).join(" → ");
        const asksCv = /\b(cv|resume|download|pdf)\b/i.test(lower);
        return {
          text: `Career path: ${timeline}. ${profile.aboutMore}`,
          action: asksCv
            ? { label: "Open printable CV", kind: "cv", target: "/cv.html" }
            : { label: "Read story & CV", kind: "section", target: "about" },
          suggestions: ["Open printable CV", "Show me the work", "Book a call"],
          nextContext: { ...context, lastIntent: "experience" },
        };
      }

      case "about":
        return {
          text: `${profile.name} is a ${profile.role.toLowerCase()} in ${profile.location}. ${profile.about}`,
          action: { label: `Meet ${profile.firstName}`, kind: "section", target: "about" },
          suggestions: ["Work experience", "Show me the work", "Book a call"],
          nextContext: { ...context, lastIntent: "about" },
        };

      case "contact":
        return {
          text: `${profile.firstName} is ${profile.availability.toLowerCase()}. For pricing, project scope, or hiring inquiries, booking a quick ${booking.durationMinutes}-minute intro call or sending a short note to ${profile.email} is the fastest way to start.`,
          action: { label: `Email ${profile.firstName}`, kind: "email", target: profile.email },
          card: "booking",
          suggestions: ["Next free slot", "Show me the work", "Where is he based?"],
          nextContext: { ...context, lastIntent: "contact" },
        };

      case "security":
        if (/\b(ai|bot|api|privacy|track|data|secure|security)\b/i.test(lower)) {
          return {
            text: "I run 100% locally in your browser using this portfolio's own data — no API keys, no external LLM calls, no cookies, and nothing you type leaves your device.",
            suggestions: ["Show me the work", "Book a call", "What time is it there?"],
            nextContext: { ...context, lastIntent: "privacy" },
          };
        }
        break;
    }
  }

  // 7. Visitor asked about a tech not currently listed in site.ts
  const otherTech = findOtherTechQuestion(lower);
  if (otherTech) {
    const core = Array.from(new Set(projects.flatMap((p) => p.tools))).slice(0, 6).join(", ");
    return {
      text: `${otherTech.toUpperCase()} isn't specifically listed on this portfolio yet — the featured work highlights ${core}. Since every project is different, feel free to ask ${profile.firstName} directly on a quick intro call.`,
      action: { label: "Book a quick call", kind: "booking", target: "booking" },
      suggestions: ["See all skills", "Show me the work", "Email Mueez"],
      nextContext: { ...context, lastIntent: "other-tech" },
    };
  }

  // 8. Helpful fallback tailored to the actual portfolio sections
  return {
    text: `I didn't catch that exact topic, but I know everything on ${profile.firstName}'s site — projects (${projects.map((p) => p.title).join(", ")}), skills, career history, live ${profile.city} time, and call booking. Try one of the prompts below!`,
    suggestions: ["Show me the work", "What's the next free slot?", "Skills & tech stack"],
    nextContext: { ...context, lastIntent: "fallback" },
  };
}
