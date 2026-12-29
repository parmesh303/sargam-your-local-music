import type { Metadata } from "next";
import Link from "next/link";
import { ContactLine, ExternalLink, LegalPage } from "@/components/legal-page";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: `How ${BRAND} handles your data, and how YouTube, Spotify, Apple Music and Google services are used.`,
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy">
      <p>
        {BRAND} (&quot;we&quot;, &quot;us&quot;) is a music discovery website operated by PP Studios. This policy explains what
        information is used when you visit {BRAND} and how third-party services we rely on handle your data.
      </p>

      <h2>No accounts, no personal profiles</h2>
      <p>
        {BRAND} does not require sign-up and does not collect your name, email address or password. We do not sell or
        share personal information.
      </p>

      <h2>Data stored in your browser</h2>
      <ul>
        <li>
          Your library (favourite songs, favourite artists, playlists and recently played) is saved only in your
          browser&apos;s local storage. It never leaves your device and you can remove it by clearing site data.
        </li>
        <li>Player preferences such as volume and the position of the floating player are stored the same way.</li>
        <li>
          A random, anonymous visitor ID is stored to count how many people are online, listening, and the total number
          of visits. It is not linked to your identity and online status expires after two minutes of inactivity.
        </li>
      </ul>

      <h2>Data processed on our servers</h2>
      <p>
        When you search or open a page, our server receives the request (including your IP address and browser user
        agent) to fetch song information and to protect the service from abuse (rate limiting). Searches are sent to
        music catalogue providers to return results. We keep only aggregated counts and short-lived caches; we do not
        build profiles of individual visitors.
      </p>

      <h2>YouTube API Services</h2>
      <p>
        {BRAND} uses YouTube API Services to find songs on YouTube and YouTube Music and plays them through the official
        embedded YouTube player. By using {BRAND} you agree to be bound by the{" "}
        <ExternalLink href="https://www.youtube.com/t/terms">YouTube Terms of Service</ExternalLink>. YouTube and Google
        may collect data when the player loads or plays; see the{" "}
        <ExternalLink href="https://policies.google.com/privacy">Google Privacy Policy</ExternalLink>. We do not access
        your YouTube or Google account. You can revoke any access granted to third parties via the{" "}
        <ExternalLink href="https://security.google.com/settings/security/permissions">Google security settings page</ExternalLink>.
      </p>
      <p>
        From YouTube API Services we store only YouTube video IDs (to avoid repeating the same search). Other API data,
        such as titles and descriptions, is cached temporarily and refreshed or deleted within 30 days.
      </p>

      <h2>Other embedded players and providers</h2>
      <ul>
        <li>
          Spotify embeds are governed by the <ExternalLink href="https://www.spotify.com/legal/privacy-policy/">Spotify Privacy Policy</ExternalLink>.
        </li>
        <li>
          Apple Music previews and catalogue data come from Apple; see the{" "}
          <ExternalLink href="https://www.apple.com/legal/privacy/">Apple Privacy Policy</ExternalLink>.
        </li>
        <li>Artist images and related artists may be loaded from Deezer; song credits may come from Wikipedia and MusicBrainz.</li>
      </ul>

      <h2>Advertising and cookies</h2>
      <p>
        {BRAND} may show ads served by Google AdSense. Google and its partners use cookies to serve ads based on your
        visits to this and other websites. You can opt out of personalised advertising at{" "}
        <ExternalLink href="https://adssettings.google.com">Google Ads Settings</ExternalLink>. Learn more in{" "}
        <ExternalLink href="https://policies.google.com/technologies/ads">how Google uses information in ads</ExternalLink>.
      </p>

      <h2>Children</h2>
      <p>{BRAND} is not directed at children under 13 and we do not knowingly collect their personal information.</p>

      <h2>Changes</h2>
      <p>We may update this policy; the date above shows the latest version.</p>

      <h2>Contact</h2>
      <p>
        Questions or requests about privacy: <ContactLine />. See also our <Link href="/terms" className="font-medium text-brand underline-offset-4 hover:underline">Terms of Service</Link>.
      </p>
    </LegalPage>
  );
}
