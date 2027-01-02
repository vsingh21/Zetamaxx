import Contact from "../components/info/Contact";
import DeleteAccount from "../components/info/DeleteAccount";
import InfoPage, { InfoSection } from "../components/info/InfoPage";

export default function SupportPage() {
  return (
    <InfoPage title="Support">
      <InfoSection title="Contact">
        <p>Found a problem, or have a question or an idea?</p>
        <Contact />
      </InfoSection>

      <InfoSection title="Common questions">
        <h3 className="font-semibold">Do I need an account?</h3>
        <p>
          No. Choose “Play without an account” and your drills stay on your
          phone or in your browser. An account keeps them safe if you change
          devices, and shows them in both the app and the website.
        </p>
        <h3 className="font-semibold">
          What happens to my drills when I sign up later?
        </h3>
        <p>
          They are added to your account the first time you sign in on that
          device.
        </p>
        <h3 className="font-semibold">How do Weak Spots drills work?</h3>
        <p>
          They give you more of the problems you answer slowly or get wrong,
          based on your last 100 drills.
        </p>
        <h3 className="font-semibold">A result says it isn't saved yet</h3>
        <p>
          It is kept on your device and saved when you're back online. You can
          also choose “Try again”.
        </p>
      </InfoSection>

      <InfoSection title="Delete your account">
        <p>
          In the iPhone app, open the account menu at the top right and choose
          Delete account.
        </p>
        <DeleteAccount />
      </InfoSection>
    </InfoPage>
  );
}
