import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import Logo from "../common/Logo";
import ThemeToggle from "../common/ThemeToggle";

interface Props {
  title: string;
  children: ReactNode;
}

/** A page of text that can be read without an account. */
export default function InfoPage({ title, children }: Props) {
  return (
    <>
      <title>{`${title} – Zetamaxx`}</title>
      <header className="mx-auto flex max-w-[760px] items-center gap-5 px-5 py-4 text-sm">
        <Link
          to="/"
          className="mr-auto flex items-center gap-3 font-display text-2xl font-semibold"
        >
          <Logo />
          Zetamaxx
        </Link>
        <Link to="/privacy" className="btn-link">
          Privacy
        </Link>
        <Link to="/support" className="btn-link">
          Support
        </Link>
        <ThemeToggle />
      </header>
      <main className="mx-auto max-w-[760px] px-5 pb-20 pt-6">
        <h1 className="mb-6">{title}</h1>
        <div className="flex flex-col gap-9">{children}</div>
      </main>
    </>
  );
}

export function InfoSection({ title, children }: Props) {
  return (
    <section className="flex flex-col gap-3 leading-relaxed">
      <h2>{title}</h2>
      {children}
    </section>
  );
}
