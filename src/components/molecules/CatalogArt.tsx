import {
  ArrowUpRight,
  BookOpen,
  ChartNoAxesCombined,
  ClipboardCheck,
  FileText,
  FlaskConical,
  GitBranch,
  Layers3,
  Lightbulb,
  ListChecks,
  Megaphone,
  MessageCircle,
  Network,
  PanelsTopLeft,
  Repeat2,
  ScanEye,
  Search,
  Target,
  Timer,
  Type,
  UsersRound,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import "./CatalogArt.css";

const sectionIcons = [
  Workflow, UsersRound, Network, Repeat2, Search, FlaskConical,
  ChartNoAxesCombined, ListChecks, BookOpen,
];

const methodIcons: [RegExp, LucideIcon][] = [
  [/marketing|message|aidas/, Megaphone],
  [/editorial|typography|copy|text-edit/, Type],
  [/interview|dialogue|feedback|check-in/, MessageCircle],
  [/experimen|assumption-test|six-sigma/, FlaskConical],
  [/audit|usability|heuristic|interface|ergonomic|ux-review|ux-laws|design-review/, ScanEye],
  [/jobs-to-be-done|job-stor|problem|5w1h|goal|mission|feature-canvas|scope/, Target],
  [/persona|team|leadership|facilitation|icebreaker|ownership|workplace/, UsersRound],
  [/root-cause|five-why|tree|taxonom|branching|triz/, GitBranch],
  [/ideation|brainstorm|creative|creativity|reframe|thinking-field/, Lightbulb],
  [/component|palette|pattern|grid|design-kit|ui-kit|brand-system|prototype/, PanelsTopLeft],
  [/map|blueprint|journey|diagram/, Network],
  [/analytics|metrics|benchmark|data-informed|economics|growth|funnel/, ChartNoAxesCombined],
  [/priorit|vote|backlog|check|assess|validation-board/, ClipboardCheck],
  [/sprint|gantt|roadmap|delivery-batch|wip-limit|planning/, Timer],
  [/flow|kanban|delivery|scaling|process/, Workflow],
  [/cultur|organization|governance|structure|model/, Layers3],
  [/evolution|transform|adapt|kaizen|cycle|circular/, Repeat2],
  [/selection|choose|choice|review/, ListChecks],
];

export function CatalogArt({
  kind,
  slug,
  large = false,
}: {
  kind: number;
  slug?: string;
  large?: boolean;
}) {
  const sectionIcon = sectionIcons[kind] ?? BookOpen;
  const Icon = slug
    ? (methodIcons.find(([pattern]) => pattern.test(slug))?.[1] ?? FileText)
    : sectionIcon;

  return (
    <span
      className={large ? "catalog-art catalog-art--large" : "catalog-art"}
      data-kind={kind}
      aria-hidden="true"
    >
      <Icon className="catalog-art__symbol" strokeWidth={1.7} />
      {large && <ArrowUpRight className="catalog-art__corner" size={17} strokeWidth={1.45} />}
    </span>
  );
}
