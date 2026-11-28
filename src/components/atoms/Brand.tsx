export function Brand() {
  return (
    <a className="brand" href="#" aria-label="Skills Toolkit — главная">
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
