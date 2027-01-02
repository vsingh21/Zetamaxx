import { useEffect } from "react";
import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { useDrills } from "../../hooks/useDrills";
import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";

export default function Navbar() {
  const { profile, guest, signOut } = useAuth();

  // Every page but the drill itself has this bar, so drills played on another
  // device turn up without slowing one down here.
  useEffect(() => {
    useDrills.getState().refresh();
  }, []);

  return (
    <header className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-3 gap-y-1 px-5 py-4 min-[901px]:px-10">
      <Link
        to="/home"
        className="mr-auto flex items-center gap-3 font-display text-2xl font-semibold sm:mr-4"
      >
        <Logo />
        Zetamaxx
      </Link>
      <nav className="flex gap-1">
        <NavLink to="/home" className="nav-link">
          Play
        </NavLink>
        <NavLink to="/insights" className="nav-link">
          Insights
        </NavLink>
      </nav>
      <div className="flex w-full items-center justify-between gap-[18px] text-sm sm:ml-auto sm:w-auto">
        <ThemeToggle />
        <Link to="/support" className="btn-link">
          Help
        </Link>
        {guest ? (
          <Link
            to="/"
            state={{ signIn: true }}
            className="btn-link btn-link-strong"
          >
            Sign in or sign up
          </Link>
        ) : (
          <>
            <span className="text-muted">{profile?.username}</span>
            <button type="button" className="btn-link" onClick={signOut}>
              Sign out
            </button>
          </>
        )}
      </div>
    </header>
  );
}
