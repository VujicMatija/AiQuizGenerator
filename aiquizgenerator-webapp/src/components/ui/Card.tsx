import type { ReactNode } from "react";

type CardProps = {
  children: ReactNode;
  as?: "div" | "li";
  row?: boolean;
  className?: string;
};

// Kartica za jednu stavku liste (nastavnik, kviz, materijal, pitanje...).
// Sa row={true} sadržaj levo i dugmad desno, a na telefonu jedno ispod drugog.
export default function Card({
  children,
  as = "li",
  row = false,
  className = "",
}: CardProps) {
  const Tag = as;
  const layout = row
    ? "flex flex-col justify-between gap-3 sm:flex-row sm:items-center"
    : "";

  return (
    <Tag
      className={`border border-[#b8a28d] bg-[#eadfd2] p-4 ${layout} ${className}`}
    >
      {children}
    </Tag>
  );
}
