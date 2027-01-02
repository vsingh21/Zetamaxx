import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { forgetPending } from "../../hooks/useDrills";
import { deleteAccount } from "../../lib/supabase";

/** Deletes the signed-in account, after asking once. */
export default function DeleteAccount() {
  const { user, profile, signOut } = useAuth();
  const [step, setStep] = useState<
    "start" | "sure" | "working" | "failed" | "done"
  >("start");

  async function remove(userId: string) {
    setStep("working");
    try {
      await deleteAccount();
      forgetPending(userId);
      setStep("done");
      await signOut();
    } catch (error) {
      console.error("Failed to delete the account:", error);
      setStep("failed");
    }
  }

  if (step === "done")
    return <p role="status">Your account and all its drills are deleted.</p>;
  if (!user)
    return (
      <p>
        On the website,{" "}
        <Link
          to="/"
          state={{ signIn: true }}
          className="btn-link btn-link-strong"
        >
          sign in
        </Link>{" "}
        and come back to this page.
      </p>
    );
  if (step === "start")
    return (
      <p>
        <button
          type="button"
          className="btn-link btn-link-strong"
          onClick={() => setStep("sure")}
        >
          Delete my account
        </button>
      </p>
    );
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="error-note">
        {step === "failed"
          ? "Your account wasn't deleted. Check your connection and try again."
          : `This deletes ${profile?.username ?? "your account"} and every drill in it, here and in the app. It can't be undone.`}
      </p>
      <div className="flex gap-3">
        <button
          type="button"
          className="chip"
          disabled={step === "working"}
          onClick={() => remove(user.id)}
        >
          {step === "working" ? "Deleting…" : "Delete account"}
        </button>
        <button
          type="button"
          className="chip"
          disabled={step === "working"}
          onClick={() => setStep("start")}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
