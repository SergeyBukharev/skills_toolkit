import type { ButtonHTMLAttributes } from "react";
export function Button({
  variant = "secondary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "dark";
}) {
  return (
    <button className={`button button--${variant} ${className}`} {...props} />
  );
}
