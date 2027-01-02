import { Link } from "react-router-dom";
import Contact from "../components/info/Contact";
import InfoPage, { InfoSection } from "../components/info/InfoPage";

export default function PrivacyPage() {
  return (
    <InfoPage title="Privacy policy">
      <p className="leading-relaxed">
        This covers the Zetamaxx iPhone app and website. In short: an account
        holds your email address, a username and your drills, so they are there
        on every device. There are no ads, no tracking and no analytics, and
        nothing is sold. Last updated January 2, 2027.
      </p>

      <InfoSection title="Without an account">
        <p>
          You can play without an account. Your drills, goal and saved drills
          then stay on your phone or in your browser and are not sent to us.
          Deleting the app, or clearing the website's data in your browser,
          deletes them. If you later sign in, they are added to your account.
        </p>
      </InfoSection>

      <InfoSection title="With an account">
        <p>We store:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>your email address, to sign you in and confirm your account</li>
          <li>your username, to sign you in and show who is signed in</li>
          <li>your password, only in scrambled form that can't be read back</li>
          <li>
            your drills: when you played, the settings, each problem, what you
            answered and how long it took
          </li>
          <li>your daily goal and the drills you save</li>
        </ul>
        <p>
          This is used only to run Zetamaxx for you: signing you in, showing
          your results and choosing problems for Weak Spots drills. Other users
          can't see any of it.
        </p>
      </InfoSection>

      <InfoSection title="Who handles it">
        <p>
          Accounts and drills are stored by{" "}
          <a
            href="https://supabase.com/privacy"
            className="btn-link btn-link-strong"
          >
            Supabase
          </a>
          , which runs our database. The website is delivered by{" "}
          <a
            href="https://www.cloudflare.com/privacypolicy/"
            className="btn-link btn-link-strong"
          >
            Cloudflare
          </a>{" "}
          and loads its fonts from{" "}
          <a
            href="https://policies.google.com/privacy"
            className="btn-link btn-link-strong"
          >
            Google Fonts
          </a>
          . Like any web service, these companies receive your IP address when
          your device connects to them. We share your data with no one else,
          unless the law requires it.
        </p>
      </InfoSection>

      <InfoSection title="On your device">
        <p>
          The app and website keep you signed in, remember display settings, and
          hold any result that hasn't been saved yet. The app's practice
          reminder is set on your phone and isn't sent anywhere.
        </p>
      </InfoSection>

      <InfoSection title="How long it is kept, and deleting it">
        <p>
          Your data is kept until you delete your account. In the iPhone app,
          open the account menu at the top right and choose Delete account. On
          the website, use the{" "}
          <Link to="/support" className="btn-link btn-link-strong">
            support page
          </Link>
          . Your account and drills are removed from the database right away.
          Copies can remain in routine backups for a limited time before they
          are overwritten.
        </p>
      </InfoSection>

      <InfoSection title="Children">
        <p>
          Accounts are not meant for children under 13, and we don't knowingly
          collect their information. Children can play without an account.
        </p>
      </InfoSection>

      <InfoSection title="Changes and questions">
        <p>
          If this policy changes, the new version appears here with a new date.
        </p>
        <Contact />
      </InfoSection>
    </InfoPage>
  );
}
