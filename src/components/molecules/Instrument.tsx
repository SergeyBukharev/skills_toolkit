import { FileText, Folder, ScanLine } from "lucide-react";
export function Instrument() {
  return (
    <div
      className="instrument"
      aria-label="Сайт превращается в структурированный пакет скилла"
    >
      <div className="instrument__top">
        <span>KNOWLEDGE PROCESSOR</span>
        <span>ST—01</span>
      </div>
      <div className="instrument__body">
        <div className="instrument__source">
          <div className="instrument__browser">
            <i />
            <i />
            <i />
          </div>
          <ScanLine size={32} strokeWidth={1.25} />
          <div className="instrument__lines">
            <b />
            <b />
            <b />
          </div>
          <span>website.html</span>
        </div>
        <div className="instrument__signal">
          <span />
          <span />
          <span />
          <span />
          <span />
          <span />
          <span />
        </div>
        <div className="instrument__output">
          <div>
            <FileText size={18} />
            <strong>SKILL.md</strong>
            <span className="instrument__led" />
          </div>
          <div>
            <Folder size={16} />
            <span>references/</span>
          </div>
          <div>
            <Folder size={16} />
            <span>agents/</span>
          </div>
          <div className="instrument__slots">
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
          </div>
        </div>
      </div>
      <div className="instrument__bottom">
        <span>
          <i /> BUILT FOR AGENTS. READ BY HUMANS.
        </span>
        <span>MD / ZIP</span>
      </div>
    </div>
  );
}
