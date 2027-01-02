const ADDRESS = "support@zetamaxx.virajsingh.dev";

/** Where questions go. */
export default function Contact() {
  return (
    <p>
      Write to{" "}
      <a href={`mailto:${ADDRESS}`} className="btn-link btn-link-strong">
        {ADDRESS}
      </a>
      .
    </p>
  );
}
