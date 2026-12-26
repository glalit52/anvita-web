import {
  Banknote,
  BookMarked,
  BookOpenCheck,
  Bot,
  BriefcaseBusiness,
  Building2,
  Calculator,
  CalendarClock,
  CalendarDays,
  ChartColumn,
  CircleCheckBig,
  ClipboardList,
  Code,
  Eye,
  FileCheck2,
  FileSearch,
  FileText,
  FolderKanban,
  GitPullRequest,
  HandCoins,
  HandHelping,
  Handshake,
  Headphones,
  Hospital,
  IdCard,
  Inbox,
  KeyRound,
  Landmark,
  LifeBuoy,
  LockKeyhole,
  Luggage,
  MailWarning,
  Megaphone,
  MessagesSquare,
  NotebookPen,
  PackageCheck,
  PenLine,
  PenTool,
  Phone,
  Plug,
  Radar,
  ReceiptText,
  RefreshCcw,
  Scale,
  ScrollText,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShoppingCart,
  Siren,
  Sparkles,
  Stethoscope,
  Sun,
  Target,
  TrendingDown,
  TrendingUp,
  UserRoundMinus,
  UserRoundPlus,
  Users,
  Wallet,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Workers, templates, AI employees and packs store a short emoji as their icon key.
 * The app never shows the emoji itself: each key maps to a line icon drawn on a
 * gradient tile in the item's colour. Unknown keys (older custom icons) fall back to Bot.
 */
type IconDef = { icon: LucideIcon; label: string };

const ICONS: Record<string, IconDef> = {
  "🤖": { icon: Bot, label: "Assistant" },
  "💬": { icon: MessagesSquare, label: "Conversations" },
  "📥": { icon: Inbox, label: "Inbox" },
  "📞": { icon: Phone, label: "Calls" },
  "🔌": { icon: Plug, label: "API" },
  "📄": { icon: FileText, label: "Documents" },
  "🗓": { icon: CalendarClock, label: "Scheduling" },
  "📅": { icon: CalendarDays, label: "Calendar" },
  "📈": { icon: TrendingUp, label: "Growth" },
  "📉": { icon: TrendingDown, label: "Decline alert" },
  "📊": { icon: ChartColumn, label: "Reports" },
  "🧾": { icon: ReceiptText, label: "Invoices" },
  "🧮": { icon: Calculator, label: "Tax & calculations" },
  "💸": { icon: HandCoins, label: "Collections" },
  "💵": { icon: Banknote, label: "Payroll" },
  "💰": { icon: Wallet, label: "Cash" },
  "🏦": { icon: Landmark, label: "Banking" },
  "🏛": { icon: Building2, label: "Compliance" },
  "📚": { icon: BookOpenCheck, label: "Month-end close" },
  "📒": { icon: BookMarked, label: "Ledger" },
  "🧳": { icon: Luggage, label: "Travel & expenses" },
  "🪪": { icon: IdCard, label: "KYC" },
  "📝": { icon: NotebookPen, label: "Forms" },
  "🔎": { icon: FileSearch, label: "Audit" },
  "🔍": { icon: Search, label: "Research" },
  "✅": { icon: CircleCheckBig, label: "Controls" },
  "🗂": { icon: FolderKanban, label: "Triage" },
  "🔐": { icon: LockKeyhole, label: "Privacy" },
  "🖊": { icon: PenLine, label: "Attestation" },
  "📡": { icon: Radar, label: "Monitoring" },
  "🛡": { icon: ShieldCheck, label: "Guardrails" },
  "⚠": { icon: ShieldAlert, label: "Risk" },
  "📑": { icon: FileCheck2, label: "Claims" },
  "🎣": { icon: MailWarning, label: "Phishing" },
  "🗝": { icon: KeyRound, label: "Access" },
  "🚨": { icon: Siren, label: "Incidents" },
  "📋": { icon: ClipboardList, label: "Questionnaires" },
  "🛠": { icon: Wrench, label: "IT helpdesk" },
  "🎯": { icon: Target, label: "Outreach" },
  "🧑‍💼": { icon: UserRoundPlus, label: "Onboarding" },
  "👋": { icon: UserRoundMinus, label: "Offboarding" },
  "🧑‍🤝‍🧑": { icon: Users, label: "People" },
  "🙋": { icon: LifeBuoy, label: "Helpdesk" },
  "🤝": { icon: Handshake, label: "Deals & hiring" },
  "🧑‍💻": { icon: GitPullRequest, label: "Engineering" },
  "💻": { icon: Code, label: "Code" },
  "🧹": { icon: Sparkles, label: "Clean-up" },
  "🔁": { icon: RefreshCcw, label: "Renewals" },
  "📣": { icon: Megaphone, label: "Marketing" },
  "✍": { icon: PenTool, label: "Content" },
  "👀": { icon: Eye, label: "Watch" },
  "🏥": { icon: Hospital, label: "Healthcare" },
  "🩺": { icon: Stethoscope, label: "Clinical" },
  "⚖": { icon: Scale, label: "Legal" },
  "🛒": { icon: ShoppingCart, label: "Procurement" },
  "📦": { icon: PackageCheck, label: "Orders" },
  "☀": { icon: Sun, label: "Daily briefing" },
  "🎧": { icon: Headphones, label: "Support" },
  "📜": { icon: ScrollText, label: "Policies" },
  "💼": { icon: BriefcaseBusiness, label: "Business" },
  "🙌": { icon: HandHelping, label: "Assist" },
};

/** Icon choices offered in the Worker settings picker, in display order. */
export const ICON_CHOICES = Object.entries(ICONS).map(([key, d]) => ({ key, ...d }));

const normalise = (emoji?: string | null) => (emoji ?? "").replace(/️/g, "").trim();

export function iconFor(emoji?: string | null): IconDef {
  return ICONS[normalise(emoji)] ?? ICONS["🤖"];
}

/** Same key under the picker's spelling, so "🛠️" and "🛠" select the same tile. */
export function iconKey(emoji?: string | null): string {
  const k = normalise(emoji);
  return ICONS[k] ? k : "🤖";
}

const FALLBACK = "#2563EB";
const safeColor = (c?: string | null) => (c && /^#[0-9a-f]{3,8}$/i.test(c) ? c : FALLBACK);

export function WorkerIcon({
  emoji,
  color,
  size = 40,
  className,
  label,
}: {
  emoji?: string | null;
  color?: string | null;
  /** Tile edge in px. The glyph scales with it. */
  size?: number;
  className?: string;
  /** Accessible name. Omit when the item's name is already next to the icon. */
  label?: string;
}) {
  const { icon: Icon } = iconFor(emoji);
  const c = safeColor(color);
  const radius = size <= 20 ? 5 : size <= 28 ? 7 : Math.round(size * 0.28);
  return (
    <span
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn("relative inline-flex shrink-0 items-center justify-center text-white", className)}
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        background: `linear-gradient(145deg, color-mix(in oklab, ${c} 82%, white) 0%, ${c} 55%, color-mix(in oklab, ${c} 78%, black) 100%)`,
        boxShadow: `inset 0 0 0 1px rgb(255 255 255 / 0.14), 0 1px 2px color-mix(in oklab, ${c} 35%, transparent)`,
      }}
    >
      <Icon strokeWidth={size <= 20 ? 2.25 : 2} style={{ width: Math.round(size * 0.52), height: Math.round(size * 0.52) }} />
    </span>
  );
}
