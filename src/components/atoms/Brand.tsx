export function Brand({ href = "#", language = "ru" }: { href?: string; language?: "ru" | "en" }) {
  return (
    <a className="brand" href={href} aria-label={language === "en" ? "Skills Toolkit home" : "Skills Toolkit — главная"}>
      <img
        src={`${import.meta.env.BASE_URL}logo.svg`}
        width="36"
        height="36"
        alt=""
      />
      <span>
        skills<span className="brand__light">toolkit</span>
      </span>
    </a>
  );
}
