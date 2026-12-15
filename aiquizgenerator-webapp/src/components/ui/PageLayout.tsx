import type { ReactNode } from "react";

type PageLayoutProps = {
  children: ReactNode;
  width?: "sm" | "md" | "lg";
};

const WIDTHS = {
  sm: "max-w-md",
  md: "max-w-3xl",
  lg: "max-w-4xl",
};

// Zajednički okvir svih stranica: pozadina preko celog ekrana i bež kartica u sredini.
// Uska varijanta (sm) se koristi za prijavu i registraciju i centrira se vertikalno.
export default function PageLayout({ children, width = "lg" }: PageLayoutProps) {
  const centered = width === "sm" ? "flex items-center justify-center" : "";

  return (
    <main
      className={`min-h-screen bg-[#f4f3ef] px-4 py-10 text-[#242424] ${centered}`}
    >
      <section
        className={`mx-auto w-full ${WIDTHS[width]} border border-[#d8d6d0] bg-[#d6bfa6] p-8 sm:p-10`}
      >
        {children}
      </section>
    </main>
  );
}
