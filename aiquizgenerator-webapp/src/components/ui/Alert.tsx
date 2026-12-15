import type { ReactNode } from "react";

type AlertProps = {
  type: "error" | "success" | "warning";
  children: ReactNode;
};

const STYLES = {
  error: "border-red-700 bg-red-50 text-red-800",
  success: "border-green-700 bg-green-50 text-green-800",
  warning: "border-amber-700 bg-amber-50 text-amber-900",
};

// Okvir sa porukom o grešci, uspehu ili upozorenju.
export default function Alert({ type, children }: AlertProps) {
  return (
    <div
      role={type === "error" ? "alert" : "status"}
      className={`mb-4 border p-3 text-sm ${STYLES[type]}`}
    >
      {children}
    </div>
  );
}
