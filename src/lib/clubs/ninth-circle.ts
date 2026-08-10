import type { BrandingColors } from "@/lib/types";
import type { ClubPreset } from "./types";

/**
 * The Ninth Circle MC, San Andreas.
 *
 * Read off the club's back patch: black leather, antique brass lettering, and
 * the bone of the reaper's skull. Three notes, and the whole palette is mixed
 * from them.
 *
 * Both surfaces share one palette here. They are allowed to diverge (the
 * shopfront is a cover story and can be softer than the club behind it), and
 * splitting them later means editing `public` alone.
 */

/** Antique brass, the colour of the lettering on the rockers. */
const BRASS = "#C08F3C";
/** Aged bone, the skull and the stitching. Neutral for this club. */
const BONE = "#E7DFCF";

const colors: BrandingColors = {
  // Warm void rather than the platform's cool #0A0A0C: brass on a blue-black
  // reads green, and the patch's ground is black leather, not slate.
  background: "#0B0A08",
  foreground: BONE,
  card: "#15130F",
  cardForeground: BONE,
  primary: BRASS,
  // Near-black, not white. Bone on brass fails contrast at body sizes.
  primaryForeground: "#120E06",
  secondary: "#1A1712",
  secondaryForeground: BONE,
  muted: "#1A1712",
  mutedForeground: "#A79B85",
  accent: "#241F16",
  accentForeground: BONE,
  // Deliberately NOT brass. An alert has to be distinguishable from a heading,
  // and a club whose accent is gold has no warning colour of its own.
  destructive: "#B03A34",
  // Bone at low alpha, never brass. Structure takes the neutral; the accent is
  // spent on state (active nav, hover, standing, counts that matter). A brass
  // --border would put gold on every card in the club before a component asked
  // for it, and enforcing it at the token is what makes the rule hold.
  border: "rgba(231,223,207,0.13)",
  input: "rgba(231,223,207,0.20)",
  // Focus IS a state, so the ring earns the accent.
  ring: BRASS,
  // Below `background` on purpose: the page is the lit room, the rail is the
  // wall it is cut into.
  sidebar: "#050403",
  sidebarBorder: "rgba(231,223,207,0.14)",
  // A shade hotter than `primary`, so a hovered card blooms rather than just
  // repeating the button colour.
  glow: "#D8A34A",
  elevated: "#1C1913",
};

/**
 * Placeholder artwork until the club's own files land in
 * `public/brand/ninth-circle/`. These are the brand-neutral generated set, so
 * the club looks unfinished rather than borrowing anyone's marks. An upload in
 * Admin -> Branding overrides each slot independently.
 */
const A = (name: string) => `/brand/_platform/${name}.webp`;

export const NINTH_CIRCLE_PRESET: ClubPreset = {
  slug: "ninth-circle",

  identity: {
    displayName: "The Ninth Circle MC",
    publicName: "The Ninth Circle",
    legalName: "The Ninth Circle MC",
    shortName: "TNC",
    location: "San Andreas",
    addressLine: "",
    portalTagline: "San Andreas",
    // Left blank deliberately. The creed, the mission and the story are the
    // club's own words, and a placeholder in a tagline slot reads as finished
    // copy nobody wrote. Admin -> Branding fills these.
    publicTagline: "",
    mission: "",
    // Empty until the club picks one: the layouts skip <MusicPlayer> on an
    // empty id, but mounting it with a bad one parks "This video is
    // unavailable" on the page.
    anthemVideoId: "",
  },

  colors: { portal: colors, public: colors },

  fonts: {
    display: "var(--font-blackletter)",
    body: "var(--font-inter)",
    mono: "var(--font-jetbrains)",
  },

  assets: {
    rosterBackdrop: A("backdrop-portrait"),
    portalRosterBackdrop: A("backdrop-portrait"),
    characterStage: A("stage-landscape"),
    clubPatch: A("patch"),
    logo: A("wordmark"),
    heroImage: A("hero"),
    watermark: A("watermark"),
    // Brand-neutral by design: it depicts a person and carries no club marks.
    defaultAvatar: "/brand/members/silhouette.webp",
    emblemOne: A("emblem"),
    emblemTwo: A("emblem"),
    emblemThree: A("emblem"),
    emblemFour: A("emblem"),
  },

  // No plate art, so <ChainOfCommand> renders the stacked panel: it needs no
  // art and lays out for any headcount. The coordinate table in that component
  // describes a plate TEMPLATE, so a borrowed plate would put this club's
  // officers under someone else's engraving.
  plateArt: null,

  heroVideo: null,

  copy: {
    story: [],
    storyTitles: [],
    creed: [],
    values: [],
    pillars: [
      { title: "About Us", body: "Tell visitors who {club} is.", href: "about", cta: "Read More" },
      { title: "Brotherhood", body: "Introduce the people who ride under the colors.", href: "brotherhood", cta: "Meet the Club" },
      { title: "Our Code", body: "Set out what the club stands for.", href: "about", cta: "Read More" },
      { title: "Join the Club", body: "Tell prospects how to start.", href: "join", cta: "Apply Now" },
    ],
    closingHeading: "",
    closingBody: "",
  },

  contact: {
    venue: "",
    addressLines: [],
    hours: [],
  },
};
