import type { Metadata } from "next";
import Link from "next/link";
import { ContactLine, ExternalLink, LegalPage } from "@/components/legal-page";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: `Terms for using ${BRAND}, including YouTube, Spotify and Apple Music playback.`,
};

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service">
      <p>
        These terms apply to your use of {BRAND}, a music discovery website operated by PP Studios. By using {BRAND} you
        agree to them.
      </p>

      <h2>What {BRAND} is</h2>
      <p>
        {BRAND} helps you discover Hindi and Bollywood music. {BRAND} does not host, upload, download or sell any audio or
        video. Songs play only through the official players of YouTube, Spotify and Apple Music, and all music, artwork
        and trademarks belong to their respective rights holders.
      </p>

      <h2>Third-party services</h2>
      <ul>
        <li>
          {BRAND} uses YouTube API Services. By using {BRAND} you agree to be bound by the{" "}
          <ExternalLink href="https://www.youtube.com/t/terms">YouTube Terms of Service</ExternalLink>, and your data is
          handled under the <ExternalLink href="https://policies.google.com/privacy">Google Privacy Policy</ExternalLink>.
        </li>
        <li>
          Spotify playback is subject to the <ExternalLink href="https://www.spotify.com/legal/end-user-agreement/">Spotify Terms of Use</ExternalLink>.
        </li>
        <li>
          Apple Music previews are subject to <ExternalLink href="https://www.apple.com/legal/internet-services/itunes/">Apple Media Services Terms</ExternalLink>.
        </li>
      </ul>

      <h2>Acceptable use</h2>
      <ul>
        <li>Use {BRAND} for personal, non-commercial listening and discovery.</li>
        <li>Do not attempt to download, record or redistribute content played through embedded players.</li>
        <li>Do not scrape, overload or interfere with the service or bypass its rate limits.</li>
      </ul>

      <h2>Your library</h2>
      <p>
        Favourites and playlists are stored only in your browser. We are not responsible for data lost when browser data is
        cleared or when using a different device or browser.
      </p>

      <h2>Availability and liability</h2>
      <p>
        {BRAND} is provided &quot;as is&quot;. Song availability depends on third-party providers and may change at any time. To
        the extent permitted by law, PP Studios is not liable for any loss arising from your use of {BRAND}.
      </p>

      <h2>Copyright concerns</h2>
      <p>
        If you believe content shown on {BRAND} infringes your rights, contact us and, where the content is hosted by a
        provider such as YouTube, report it to that provider as well.
      </p>

      <h2>Changes</h2>
      <p>We may update these terms; the date above shows the latest version.</p>

      <h2>Contact</h2>
      <p>
        <ContactLine />. See also our <Link href="/privacy" className="font-medium text-brand underline-offset-4 hover:underline">Privacy Policy</Link>.
      </p>
    </LegalPage>
  );
}
