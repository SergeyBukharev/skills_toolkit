import { useEffect, useId, useRef } from "react";
import { Files, X } from "lucide-react";
import { Button } from "../atoms/Button.tsx";
import { FREE_SLOTS } from "../../lib/library-limit.ts";
import { Notice } from "../molecules/Feedback.tsx";
import type { Language } from "../../lib/preferences.ts";
import "./UpgradeDialog.css";

function AccessPass() {
  const metal = useId();
  const sheen = useId();
  const clip = useId();
  return (
    <svg className="access-pass" viewBox="0 0 440 230" aria-hidden="true">
      <defs>
        <linearGradient
          id={metal}
          x1="0"
          y1="0"
          x2="1"
          y2="1"
          gradientUnits="objectBoundingBox"
        >
          <stop stopColor="#e3e2d7" />
          <stop offset=".36" stopColor="#a9aaa1" />
          <stop offset=".52" stopColor="#f0eee5" />
          <stop offset="1" stopColor="#b3b4aa" />
        </linearGradient>
        <linearGradient id={sheen}>
          <stop stopColor="#fff" stopOpacity="0" />
          <stop offset=".5" stopColor="#fff" stopOpacity=".65" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={clip}>
          <rect x="143" y="54" width="154" height="154" rx="19" />
        </clipPath>
      </defs>
      <path
        d="M215 -8 207 33Q206 43 220 47Q234 43 233 33L225 -8"
        stroke="#92928a"
        strokeWidth="4"
        fill="none"
      />
      <g className="access-pass__pendulum">
        <path
          d="M220 36v29"
          stroke="#bdbbb0"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <rect
          x="143"
          y="54"
          width="154"
          height="154"
          rx="19"
          fill={`url(#${metal})`}
          stroke="#edebe2"
        />
        <rect
          x="151"
          y="62"
          width="138"
          height="138"
          rx="14"
          fill="none"
          stroke="#6c6e64"
          opacity=".48"
        />
        <path d="M172 94h96m-96 65h96" stroke="#6b6c62" opacity=".45" />
        <path
          d="M192 114h23v7h-16v6h16v19h-23v-7h16v-5h-16zm28 0h29v7h-11v25h-7v-25h-11z"
          fill="#252723"
        />
        <text
          x="172"
          y="180"
          fill="#343630"
          fontSize="12"
          fontFamily="monospace"
          letterSpacing="2"
        >
          PRO
        </text>
        <circle cx="261" cy="175" r="5" fill="#e95826" />
        <g clipPath={`url(#${clip})`}>
          <path
            className="access-pass__shine"
            d="M82 54h46l90 154h-46z"
            fill={`url(#${sheen})`}
          />
        </g>
      </g>
    </svg>
  );
}

export function UpgradeDialog({
  lastSlot,
  onClose,
  onLibrary,
  language = "ru",
}: {
  lastSlot: boolean;
  onClose: () => void;
  onLibrary: () => void;
  language?: Language;
}) {
  const en = language === "en";
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const description = useId();
  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    return () => {
      if (element?.open) element.close();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className="upgrade-dialog"
      aria-labelledby={title}
      aria-describedby={description}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="upgrade-dialog__content">
        <div className="upgrade-dialog__art">
          <AccessPass />
          <button
            type="button"
            className="icon-button"
            aria-label={en ? "Close plan dialog" : "Закрыть окно тарифа"}
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>
        <div className="upgrade-dialog__body">
          <p className="upgrade-dialog__meter">
            {en ? "Free library" : "Бесплатная библиотека"} · {FREE_SLOTS} {en ? "of" : "из"} {FREE_SLOTS}
          </p>
          <h2 id={title}>
            {lastSlot ? (en ? "Tenth skill saved" : "Десятый скилл сохранён") : (en ? "Library is full" : "Библиотека заполнена")}
          </h2>
          <Notice id={description} className="upgrade-dialog__notice" tone={lastSlot ? "info" : "warning"}>
            {en ? `${FREE_SLOTS} free slots used. Free a slot or download this skill.` : `Заняты все ${FREE_SLOTS} бесплатных мест. Освободите место или скачайте скилл.`}
          </Notice>
          <div className="upgrade-dialog__offer">
            <Files size={20} aria-hidden="true" />
            <div>
              <strong>UltraMegaSkill.md</strong>
              <p>{en ? "Pro includes all skills from every category in one Markdown file for Codex, Claude Code, and other agents." : "Покупка Pro включает все скиллы из каждой категории в одном Markdown-файле для Codex, Claude Code и других агентов."}</p>
            </div>
          </div>
          <div className="upgrade-dialog__actions">
            <Button variant="primary" onClick={onLibrary}>
              {en ? "Open library" : "Открыть библиотеку"}
            </Button>
            <Button onClick={onClose}>{en ? "Back to editor" : "К редактору"}</Button>
          </div>
          <small>{en ? "Pro purchases are currently unavailable." : "Покупка Pro пока недоступна."}</small>
        </div>
      </div>
    </dialog>
  );
}
