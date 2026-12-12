// All text shown on the site lives here.
// Name, location and time zone are set. The bio, employers, projects and results
// are sample content — replace them with real details before publishing.

export const profile = {
  name: "Mueez Rashid",
  firstName: "Mueez",
  initials: "MR",
  role: "Software engineer & creative builder",
  location: "Nowshera, Pakistan",
  city: "Nowshera",
  country: "Pakistan",
  // Contact links and call requests are addressed here — replace with the real inbox.
  email: "hello@mueezrashid.dev",
  availability: "Open to thoughtful projects",
  introduction:
    "I turn complex systems into digital experiences that feel surprisingly simple. From the first sketch to the final deployment.",
  about:
    "I'm a software engineer who enjoys the space between systems thinking and visual craft. I build the infrastructure that makes products reliable, then obsess over the details that make them feel human.",
  aboutMore:
    "Currently, I lead platform work at Finch & Co. Before that, I helped an early-stage team turn a prototype into a product people rely on every day. Away from the screen, I collect strange cameras and sketch ideas in paper notebooks.",
};

export interface BookingConfig {
  callTitle: string;
  durationMinutes: number;
  /** IANA time zone the slots are defined in. */
  timeZone: string;
  timeZoneLabel: string;
  /** 0 = Sunday. */
  workingDays: number[];
  /** Booking windows in the time zone above, 24-hour "HH:MM". */
  windows: { label: string; start: string; end: string }[];
  slotMinutes: number;
  /** How far ahead a slot can be booked. */
  leadTimeHours: number;
  maxDaysAhead: number;
  topics: string[];
}

export const booking: BookingConfig = {
  callTitle: "Intro call",
  durationMinutes: 30,
  timeZone: "Asia/Karachi",
  timeZoneLabel: "PKT",
  workingDays: [1, 2, 3, 4, 5],
  windows: [
    { label: "Morning", start: "10:00", end: "13:00" },
    { label: "Afternoon", start: "14:00", end: "17:00" },
    { label: "Evening", start: "17:00", end: "19:30" },
  ],
  slotMinutes: 30,
  leadTimeHours: 3,
  maxDaysAhead: 45,
  topics: ["A new project", "Help with an existing product", "Consulting", "Just saying hello"],
};

export type Project = {
  id: string;
  number: string;
  title: string;
  category: string;
  focus: "product" | "tools";
  year: string;
  image: string;
  imageAlt: string;
  summary: string;
  challenge: string;
  approach: string;
  outcome: string;
  impact: string;
  impactLabel: string;
  tools: string[];
};

export const projects: Project[] = [
  {
    id: "nebula",
    number: "01",
    title: "Nebula",
    category: "Data platform",
    focus: "product",
    year: "2025",
    image: "/images/project-nebula.jpg",
    imageAlt: "3D-rendered analytics dashboard with luminous data visualizations",
    summary: "Real-time intelligence for teams who cannot afford to wait.",
    challenge: "Fintech analysts were making decisions from dashboards that were already minutes behind reality.",
    approach: "I led a rebuild of the ingest pipeline, designed the query layer, and shaped a calmer, faster analytics interface around the way the team actually works.",
    outcome: "Queries that once took 1.4 seconds now return in 40 milliseconds at P99. The product serves more than 30 fintech teams.",
    impact: "35x",
    impactLabel: "faster queries",
    tools: ["Go", "Kafka", "ClickHouse", "React"],
  },
  {
    id: "pulse",
    number: "02",
    title: "Pulse",
    category: "Commerce experience",
    focus: "product",
    year: "2024",
    image: "/images/project-pulse.jpg",
    imageAlt: "3D-rendered commerce interface on a phone beside sculptural furniture",
    summary: "A flexible storefront that makes buying feel effortless.",
    challenge: "A growing group of brands needed a shared commerce foundation without losing their individual identities.",
    approach: "I designed the checkout and catalog services, then built a flexible storefront system that adapts to each brand while staying fast on every device.",
    outcome: "The platform now supports 12 storefronts and processes over two million orders per month.",
    impact: "2M+",
    impactLabel: "monthly orders",
    tools: ["Next.js", "Node.js", "PostgreSQL", "Stripe"],
  },
  {
    id: "forge",
    number: "03",
    title: "Forge",
    category: "Developer tooling",
    focus: "tools",
    year: "2024",
    image: "/images/project-forge.jpg",
    imageAlt: "3D-rendered mechanical keyboard and floating developer terminal",
    summary: "The little tool that gave a whole team its time back.",
    challenge: "Starting a new service meant repeating two days of setup and navigating a long checklist.",
    approach: "I built a compact CLI that generates the service, tests, deployment pipeline, and observability setup in one coherent flow.",
    outcome: "A deployed service now takes 11 minutes to set up. More than 60 engineers use Forge every day.",
    impact: "11 min",
    impactLabel: "from idea to service",
    tools: ["Rust", "WebAssembly", "GitHub Actions"],
  },
];

export const expertise = [
  {
    number: "01",
    title: "Systems that scale",
    description:
      "From event-driven backends to production observability, I design systems that remain calm when the traffic is not.",
    detail: "Architecture, APIs, data modeling, distributed services, cloud infrastructure.",
  },
  {
    number: "02",
    title: "Interfaces with feeling",
    description:
      "Fast, accessible interfaces with just enough personality. Every interaction earns its place.",
    detail: "React, TypeScript, design systems, animation, performance, accessibility.",
  },
  {
    number: "03",
    title: "Teams that ship",
    description:
      "Good engineering is a team sport. I bring clarity to technical decisions and create room for people to do their best work.",
    detail: "Technical direction, mentoring, documentation, reviews, thoughtful delivery.",
  },
];

export const experience = [
  { years: "2023 - now", role: "Senior Software Engineer", place: "Finch & Co" },
  { years: "2021 - 2023", role: "Full-stack Engineer", place: "Loopstack Labs" },
  { years: "2019 - 2021", role: "Frontend Engineer", place: "Pixelforge Studio" },
];
