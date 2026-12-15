import type { ReactNode } from "react";

// Zajednički stil za input, select i textarea u formama.
export const FIELD_CLASS =
  "mt-1 block w-full border border-[#b8a28d] bg-[#f4f3ef] px-3 py-2 text-sm";

type FormFieldProps = {
  label: ReactNode;
  children: ReactNode;
};

// Natpis iznad polja forme. Polje (input, select, textarea) se prosleđuje kao children,
// pa ga <label> obuhvata i klik na natpis fokusira polje.
export default function FormField({ label, children }: FormFieldProps) {
  return (
    <label className="block text-sm font-medium">
      {label}
      {children}
    </label>
  );
}
