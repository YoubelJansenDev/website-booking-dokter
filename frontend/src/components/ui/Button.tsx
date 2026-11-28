"use client";

import Link from "next/link";
import { type ButtonHTMLAttributes, type AnchorHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "ghost" | "destructive";
type Size = "md" | "sm";

const base =
  "inline-flex items-center justify-center gap-2 rounded-input font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";

const variants: Record<Variant, string> = {
  primary: "bg-primary text-white hover:bg-primary-hover",
  secondary: "border border-primary bg-white text-primary hover:bg-lilac/40",
  ghost: "text-primary hover:bg-lilac/40",
  destructive: "border border-danger bg-white text-danger hover:bg-danger-bg",
};

const sizes: Record<Size, string> = {
  md: "h-12 min-w-11 px-5 text-[15px]",
  sm: "h-10 px-4 text-sm",
};

// Spinner kecil untuk state loading (teks tombol tetap tampil).
function Spinner() {
  return (
    <span
      aria-hidden
      className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
    />
  );
}

interface CommonProps {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

type ButtonProps = CommonProps & ButtonHTMLAttributes<HTMLButtonElement>;
type LinkProps = CommonProps & AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };

export function Button({ variant = "primary", size = "md", loading, className, children, disabled, ...rest }: ButtonProps) {
  return (
    <button
      className={`${base} ${variants[variant]} ${sizes[size]} ${className ?? ""}`}
      disabled={disabled || loading}
      {...rest}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}

// ButtonLink: tombol yang sebenarnya <Link> agar navigasi tetap cepat.
export function ButtonLink({ variant = "primary", size = "md", loading, className, children, ...rest }: LinkProps) {
  return (
    <Link
      className={`${base} ${variants[variant]} ${sizes[size]} ${className ?? ""}`}
      aria-disabled={loading || rest["aria-disabled"]}
      {...rest}
    >
      {loading && <Spinner />}
      {children}
    </Link>
  );
}
