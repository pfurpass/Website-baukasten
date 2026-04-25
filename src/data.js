import {
  Type,
  Heading1,
  Square,
  Image as ImageIcon,
  MousePointerClick,
  Columns3,
  Boxes,
  Video,
  CreditCard,
  GalleryHorizontal,
  FormInput,
  ListOrdered,
  Star,
  Minus,
  Navigation,
  Flag,
  PanelBottomOpen,
  HelpCircle,
  Quote,
  Tag,
  CheckCircle2,
  MoveVertical,
} from "lucide-react";

export const COMPONENT_LIBRARY = [
  {
    category: "Struktur",
    items: [
      { type: "navbar", label: "Navigation", icon: Navigation },
      { type: "hero", label: "Hero", icon: Flag },
      { type: "footer", label: "Footer", icon: PanelBottomOpen },
      { type: "section", label: "Sektion", icon: Boxes },
      { type: "container", label: "Container", icon: Square },
      { type: "columns", label: "Spalten", icon: Columns3 },
      { type: "spacer", label: "Spacer", icon: MoveVertical },
    ],
  },
  {
    category: "Inhalt",
    items: [
      { type: "heading", label: "Überschrift", icon: Heading1 },
      { type: "text", label: "Textblock", icon: Type },
      { type: "button", label: "Button", icon: MousePointerClick },
      { type: "divider", label: "Trenner", icon: Minus },
      { type: "card", label: "Karte", icon: CreditCard },
      { type: "iconlist", label: "Icon-Liste", icon: CheckCircle2 },
    ],
  },
  {
    category: "Medien",
    items: [
      { type: "image", label: "Bild", icon: ImageIcon },
      { type: "video", label: "Video", icon: Video },
      { type: "gallery", label: "Galerie", icon: GalleryHorizontal },
    ],
  },
  {
    category: "Marketing",
    items: [
      { type: "faq", label: "FAQ", icon: HelpCircle },
      { type: "testimonial", label: "Testimonial", icon: Quote },
      { type: "pricing", label: "Preistabelle", icon: Tag },
    ],
  },
  {
    category: "Formulare",
    items: [
      { type: "input", label: "Eingabefeld", icon: FormInput },
      { type: "form", label: "Formular", icon: ListOrdered },
      { type: "rating", label: "Bewertung", icon: Star },
    ],
  },
];

export const DEFAULT_CONTENT = {
  heading: { text: "Eine starke Headline" },
  text: {
    text: "Dieser Text lässt sich per Doppelklick bearbeiten. Enter erzeugt einen Zeilenumbruch.",
  },
  button: { text: "Jetzt starten", href: "#" },
  image: {
    src: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1200&q=60",
    alt: "Platzhalter",
  },
  video: { src: "https://www.w3schools.com/html/mov_bbb.mp4" },
  gallery: {
    images: [
      "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=600&q=60",
      "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=600&q=60",
      "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=600&q=60",
    ],
  },
  container: {},
  columns: { count: 3 },
  card: { title: "Karten-Titel", body: "Ein kleiner Beschreibungstext." },
  section: { bgImage: "" },
  input: { placeholder: "E-Mail-Adresse", label: "E-Mail" },
  form: { submit: "Absenden" },
  rating: { value: 4 },
  divider: {},
  spacer: { size: 48 },
  navbar: {
    brand: "Marke",
    links: [
      { label: "Produkt", href: "#" },
      { label: "Preise", href: "#" },
      { label: "Über uns", href: "#" },
    ],
    cta: { label: "Anmelden", href: "#" },
  },
  hero: {
    eyebrow: "Neu · Beta geöffnet",
    title: "Baue schöner,\nliefere schneller.",
    subtitle:
      "Der moderne Website-Baukasten für Teams, die Wert auf Details legen.",
    primary: { label: "Kostenlos starten", href: "#" },
    secondary: { label: "Demo ansehen", href: "#" },
    bgImage: "",
  },
  footer: {
    brand: "Marke",
    text: "© 2026 Marke GmbH · Alle Rechte vorbehalten.",
    columns: [
      { title: "Produkt", links: ["Features", "Preise", "Changelog"] },
      { title: "Firma", links: ["Über uns", "Karriere", "Kontakt"] },
      { title: "Rechtliches", links: ["Impressum", "Datenschutz", "AGB"] },
    ],
  },
  faq: {
    title: "Häufige Fragen",
    items: [
      { q: "Wie beginne ich?", a: "Ziehe einfach Elemente aus der Bibliothek auf die Leinwand." },
      { q: "Kann ich mehrere Seiten anlegen?", a: "Ja — in der Toolbar oben findest du einen Seiten-Wechsler." },
      { q: "Wie veröffentliche ich?", a: "Klicke auf 'Veröffentlichen' — dein Projekt wird als statisches HTML auf dem Server gespeichert." },
    ],
  },
  testimonial: {
    quote: "Der Baukasten fühlt sich an wie Figma, aber er liefert echtes HTML.",
    author: "Alex K., Gründer von Lumen",
    avatar:
      "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=60",
  },
  pricing: {
    title: "Einfache Preise",
    plans: [
      {
        name: "Starter",
        price: "€ 0",
        period: "für immer",
        features: ["1 Projekt", "Community-Support", "Grundvorlagen"],
        cta: "Starten",
        highlight: false,
      },
      {
        name: "Pro",
        price: "€ 19",
        period: "pro Monat",
        features: [
          "Unbegrenzte Projekte",
          "Premium-Vorlagen",
          "Eigene Domain",
          "Prioritäts-Support",
        ],
        cta: "Upgrade",
        highlight: true,
      },
      {
        name: "Team",
        price: "€ 49",
        period: "pro Monat",
        features: [
          "Alles aus Pro",
          "Team-Kollaboration",
          "Rollen & Rechte",
          "Audit-Log",
        ],
        cta: "Team starten",
        highlight: false,
      },
    ],
  },
  iconlist: {
    items: [
      { label: "Drag & Drop-Editor" },
      { label: "Responsive von Haus aus" },
      { label: "Echtes HTML beim Export" },
      { label: "Live-Veröffentlichung" },
    ],
  },
};

export const DEFAULT_STYLES = {
  heading: {
    fontSize: 40,
    fontWeight: 700,
    color: "#0f172a",
    textAlign: "left",
    marginTop: 0,
    marginBottom: 12,
  },
  text: {
    fontSize: 16,
    color: "#475569",
    textAlign: "left",
    lineHeight: 1.6,
    marginBottom: 12,
  },
  button: {
    bg: "var(--primary)",
    color: "#ffffff",
    paddingY: 12,
    paddingX: 20,
    radius: 8,
    fontWeight: 600,
  },
  image: { radius: 8, width: "100%" },
  video: { radius: 8, width: "100%" },
  gallery: { gap: 12, columns: 3 },
  container: {
    padding: 20,
    bg: "transparent",
    radius: 8,
    border: 0,
    direction: "column",
    gap: 12,
  },
  columns: { gap: 20, padding: 0 },
  card: {
    padding: 20,
    bg: "#ffffff",
    radius: 12,
    shadow: "0 1px 3px rgba(16,24,40,.08)",
    border: 1,
  },
  section: {
    padding: 48,
    bg: "#f8fafc",
    direction: "column",
    gap: 20,
  },
  input: { padding: 10, radius: 8, border: 1 },
  form: { gap: 12, direction: "column", padding: 16 },
  rating: {},
  divider: { height: 1, bg: "#e2e8f0", marginY: 16 },
  spacer: {},
  navbar: { padding: 16, bg: "#ffffff", shadow: "0 1px 2px rgba(16,24,40,.06)" },
  hero: {
    padding: 96,
    bg: "#EEF2FF",
    color: "#0f172a",
    align: "center",
  },
  footer: { padding: 48, bg: "#0f172a", color: "#cbd5e1" },
  faq: { padding: 56, bg: "#ffffff" },
  testimonial: { padding: 56, bg: "#f8fafc", align: "center" },
  pricing: { padding: 56, bg: "#ffffff", gap: 20 },
  iconlist: { gap: 10 },
};

// ------- Templates -------

let _id = 1;
export function nextId() {
  return `n${_id++}`;
}

export function makeNode(type, styleOverrides, children, contentOverrides, breakpointOverrides) {
  return {
    id: nextId(),
    type,
    content: { ...(DEFAULT_CONTENT[type] || {}), ...(contentOverrides || {}) },
    styles: {
      base: { ...(DEFAULT_STYLES[type] || {}), ...(styleOverrides || {}) },
      tablet: breakpointOverrides?.tablet || {},
      mobile: breakpointOverrides?.mobile || {},
    },
    children: children || [],
    name: "",
    customCss: "",
    effects: {},
  };
}

function card(title, body) {
  return makeNode("card", null, [], { title, body });
}
function product(title, price) {
  return makeNode(
    "card",
    null,
    [
      makeNode("image", { radius: 8, width: "100%" }, [], {
        src: "https://images.unsplash.com/photo-1503602642458-232111445657?auto=format&fit=crop&w=600&q=60",
        alt: title,
      }),
      makeNode("heading", { fontSize: 18, fontWeight: 600, marginTop: 12, marginBottom: 4 }, [], { text: title }),
      makeNode("text", { fontSize: 14, color: "#64748b" }, [], { text: price }),
    ],
    { title: "", body: "" },
  );
}

export const TEMPLATES = [
  {
    id: "landing",
    name: "Landing Page",
    description: "Hero + Features + FAQ + CTA",
    gradient: "from-indigo-500 to-fuchsia-500",
    build: () => [
      makeNode("navbar"),
      makeNode("hero"),
      makeNode(
        "section",
        { padding: 64, bg: "#ffffff", direction: "column", gap: 24 },
        [
          makeNode("heading", { fontSize: 32, fontWeight: 600, textAlign: "center", marginBottom: 12 }, [], { text: "Alles, was du brauchst" }),
          makeNode("columns", { gap: 20 }, [
            card("Schnell", "Millisekunden statt Minuten."),
            card("Flexibel", "Passe alles an deine Marke an."),
            card("Kollaborativ", "Arbeite mit deinem Team in Echtzeit."),
          ], { count: 3 }),
        ],
      ),
      makeNode("testimonial"),
      makeNode("pricing"),
      makeNode("faq"),
      makeNode("footer"),
    ],
  },
  {
    id: "portfolio",
    name: "Portfolio",
    description: "Nav · Projekte-Galerie · Footer",
    gradient: "from-rose-500 to-orange-400",
    build: () => [
      makeNode("navbar"),
      makeNode("section", { padding: 64, bg: "#ffffff", direction: "column", gap: 12 }, [
        makeNode("heading", { fontSize: 44, fontWeight: 700, marginBottom: 8 }, [], { text: "Ausgewählte Arbeiten" }, { mobile: { fontSize: 30 } }),
        makeNode("text", { fontSize: 18, color: "#64748b", marginBottom: 20 }, [], { text: "Eine Auswahl aus den letzten zwei Jahren." }),
        makeNode("gallery"),
      ]),
      makeNode("footer"),
    ],
  },
  {
    id: "shop",
    name: "Shop",
    description: "Nav · Produkte · Pricing · Footer",
    gradient: "from-emerald-500 to-teal-500",
    build: () => [
      makeNode("navbar"),
      makeNode("section", { padding: 56, bg: "#f8fafc", direction: "column", gap: 16 }, [
        makeNode("heading", { fontSize: 36, fontWeight: 700, marginBottom: 16 }, [], { text: "Neue Kollektion" }, { mobile: { fontSize: 26 } }),
        makeNode("columns", { gap: 20 }, [
          product("Stuhl Modell 01", "€ 249"),
          product("Leuchte Aura", "€ 129"),
          product("Tisch Nori", "€ 499"),
        ], { count: 3 }),
      ]),
      makeNode("pricing"),
      makeNode("footer"),
    ],
  },
  {
    id: "blog",
    name: "Blog",
    description: "Artikel-Übersicht",
    gradient: "from-sky-500 to-indigo-500",
    build: () => [
      makeNode("navbar"),
      makeNode("section", { padding: 56, bg: "#ffffff", direction: "column", gap: 12 }, [
        makeNode("heading", { fontSize: 40, fontWeight: 700, marginBottom: 16 }, [], { text: "Aus dem Magazin" }, { mobile: { fontSize: 28 } }),
        makeNode("columns", { gap: 20 }, [
          card("Design-Systeme 2026", "Warum Tokens wichtiger sind als je zuvor."),
          card("Schneller veröffentlichen", "Ein Workflow, der wirklich funktioniert."),
        ], { count: 2 }),
      ]),
      makeNode("footer"),
    ],
  },
];

export const SHORTCUTS = [
  { keys: "⌘ Z", label: "Rückgängig" },
  { keys: "⇧ ⌘ Z", label: "Wiederholen" },
  { keys: "⌘ D", label: "Duplizieren" },
  { keys: "Entf", label: "Löschen" },
  { keys: "⌘ S", label: "Speichern" },
  { keys: "⌘ P", label: "Vorschau" },
  { keys: "⌘ /", label: "Shortcuts anzeigen" },
  { keys: "Esc", label: "Auswahl aufheben" },
  { keys: "⌘ [", label: "Linkes Panel" },
  { keys: "⌘ ]", label: "Rechtes Panel" },
];

export const FONT_FAMILIES = [
  { label: "Inter", value: "Inter, sans-serif" },
  { label: "Helvetica Neue", value: "'Helvetica Neue', Helvetica, sans-serif" },
  { label: "Georgia", value: "Georgia, serif" },
  { label: "JetBrains Mono", value: "'JetBrains Mono', monospace" },
  { label: "Playfair", value: "'Playfair Display', serif" },
];
