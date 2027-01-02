import { useDrills } from "../../hooks/useDrills";

/** Says so when results are waiting to be saved, and offers another try. */
export default function UnsavedNote() {
  const { pending, saving, save } = useDrills();
  if (pending.length === 0 || saving) return null;
  const one = pending.length === 1;
  return (
    <p role="status" className="error-note">
      {one ? "1 result isn't" : `${pending.length} results aren't`} saved yet.{" "}
      {one ? "It's" : "They're"} kept in this browser until{" "}
      {one ? "it is" : "they are"}.{" "}
      <button type="button" className="btn-link btn-link-strong" onClick={save}>
        Try again
      </button>
    </p>
  );
}
