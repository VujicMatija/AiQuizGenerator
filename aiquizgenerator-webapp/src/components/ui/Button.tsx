import type { ButtonHTMLAttributes } from "react";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "danger" | "success";
  size?: "sm" | "md" | "lg";
};

export const BUTTON_VARIANTS = {
  primary:
    "border-[#242424] bg-[#242424] text-white hover:bg-[#d6bfa6] hover:text-[#242424]",
  secondary: "border-[#242424] hover:bg-[#eadfd2]",
  danger: "border-red-800 text-red-800 hover:bg-red-800 hover:text-white",
  success: "border-green-800 bg-green-800 text-white hover:bg-green-700",
};

export const BUTTON_SIZES = {
  sm: "px-4 py-1",
  md: "px-4 py-2",
  lg: "w-full px-4 py-3 font-medium",
};

// Dugme u stilu aplikacije. Prima sve obične atribute dugmeta (onClick, disabled, type...).
export default function Button({
  variant = "primary",
  size = "md",
  type = "button",
  className = "",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`border text-sm disabled:cursor-not-allowed disabled:opacity-60 ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${className}`}
      {...props}
    />
  );
}
