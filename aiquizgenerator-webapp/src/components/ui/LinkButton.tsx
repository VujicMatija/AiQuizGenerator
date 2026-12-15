import Link from "next/link";
import type { ReactNode } from "react";
import { BUTTON_SIZES, BUTTON_VARIANTS } from "./Button";

type LinkButtonProps = {
  href: string;
  children: ReactNode;
  variant?: "primary" | "secondary";
  size?: "sm" | "md" | "lg";
  className?: string;
};

// Link koji izgleda kao dugme (isti stilovi kao Button), npr. "Reši kviz", "Detalji".
export default function LinkButton({
  href,
  children,
  variant = "primary",
  size = "md",
  className = "",
}: LinkButtonProps) {
  return (
    <Link
      href={href}
      className={`inline-block border text-center text-sm ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${className}`}
    >
      {children}
    </Link>
  );
}
