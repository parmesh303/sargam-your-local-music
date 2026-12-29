import type { ReactNode } from "react";

export const LEGAL_UPDATED = "29 December 2026";
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL;
export const LINKEDIN_URL = "https://www.linkedin.com/in/parmeshwarpawar303/";

export function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="font-medium text-brand underline-offset-4 hover:underline">
      {children}
    </a>
  );
}

export function ContactLine() {
  return CONTACT_EMAIL ? (
    <a href={`mailto:${CONTACT_EMAIL}`} className="font-medium text-brand underline-offset-4 hover:underline">
      {CONTACT_EMAIL}
    </a>
  ) : (
    <ExternalLink href={LINKEDIN_URL}>Parmesh on LinkedIn</ExternalLink>
  );
}

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl pb-10">
      <h1 className="text-3xl font-extrabold md:text-4xl">{title}</h1>
      <p className="mt-2 text-sm text-white/45">Last updated: {LEGAL_UPDATED}</p>
      <div className="mt-8 space-y-6 text-sm leading-relaxed text-white/75 [&_h2]:mt-10 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-white [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-2">
        {children}
      </div>
    </article>
  );
}
