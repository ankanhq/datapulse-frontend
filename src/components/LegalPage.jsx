// Standalone, public legal pages (Privacy Policy + Terms of Service). Rendered
// outside the AuthGate so signed-out visitors can read them, and self-contained
// (no API/auth needed).

import { Logo } from "./icons";

const UPDATED = "December 24, 2026";
const CONTACT = "rowmirasupport@gmail.com";

function Shell({ title, children }) {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="sticky top-0 z-10 border-b border-slate-800 bg-slate-900">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-4 sm:px-6">
          <a href="/" className="flex items-center gap-2 text-slate-100 transition hover:text-slate-50">
            <Logo />
          </a>
          <a href="/" className="ml-auto text-sm text-slate-400 transition hover:text-slate-200">
            Back to the app
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-50 sm:text-3xl">{title}</h1>
        <p className="mt-2 text-sm text-slate-500">Last updated: {UPDATED}</p>

        <div className="mt-8 space-y-8 text-sm leading-relaxed text-slate-300">{children}</div>

        <footer className="mt-12 border-t border-slate-800 pt-6 text-xs text-slate-500">
          <a href="/privacy" className="transition hover:text-slate-300">Privacy</a>
          <span className="mx-1.5">·</span>
          <a href="/terms" className="transition hover:text-slate-300">Terms</a>
          <span className="mx-1.5">·</span>
          <a href="/" className="transition hover:text-slate-300">Home</a>
        </footer>
      </main>
    </div>
  );
}

function Section({ heading, children }) {
  return (
    <section>
      <h2 className="text-base font-semibold text-slate-100">{heading}</h2>
      <div className="mt-2 space-y-2">{children}</div>
    </section>
  );
}

function MailLink() {
  return (
    <a href={`mailto:${CONTACT}`} className="text-pulse-400 transition hover:text-pulse-300">
      {CONTACT}
    </a>
  );
}

function PrivacyPolicy() {
  return (
    <Shell title="Privacy Policy">
      <p>
        Rowmira is a free tool for exploring spreadsheet data. This policy explains, in plain
        English, what information it handles and how. It applies to the Rowmira web app.
      </p>

      <Section heading="What we collect">
        <ul className="ml-5 list-disc space-y-1">
          <li>
            <strong className="text-slate-200">Your account details</strong>: your email address, plus your name and
            profile details if you sign in with Google or GitHub. You can also sign in with a code sent to
            your email. Rowmira has no passwords, so we never see or store one. If you add a profile picture, we store it with your account
            and don't show it to other users. If you explore as a guest, we create an account with no email or name.
          </li>
          <li>
            <strong className="text-slate-200">Your files</strong>: the spreadsheets you upload, paste or link, while you
            work on them.
          </li>
          <li>
            <strong className="text-slate-200">Details about your files</strong>: the name, column names, row count and
            date, the link if it is a linked sheet, and any reports you save.
          </li>
          <li>
            <strong className="text-slate-200">Technical logs</strong>: the companies that host Rowmira may record your IP
            address and browser type to keep the service running and safe.
          </li>
        </ul>
      </Section>

      <Section heading="How we use it">
        <p>
          Only to run Rowmira: to sign you in, read your file, show you findings, charts and reports, send the
          Monday email if you ask for it, and stop misuse. We don't sell your information, show ads or build
          advertising profiles, and we don't use your files to train AI.
        </p>
      </Section>

      <Section heading="Companies that help run Rowmira">
        <p>These services handle information for us, only so that Rowmira works:</p>
        <ul className="ml-5 list-disc space-y-1">
          <li>Supabase: sign-in, and the database of accounts and file details.</li>
          <li>Render: the server that reads your files.</li>
          <li>Vercel: the website.</li>
          <li>Google and GitHub: sign-in, if you choose them.</li>
          <li>GitHub and Gmail: the Monday email, if you turn it on.</li>
        </ul>
        <p>They may handle information in countries other than yours.</p>
      </Section>

      <Section heading="Where it's stored">
        <p>
          Account and file details are kept in a PostgreSQL database hosted in the European Union by Supabase.
          The rows in your files are held in the server's memory while you work and dropped after about 30
          minutes without use, or sooner if the server restarts or gets busy. An upload is written to a
          temporary file while it is read, then deleted. A linked sheet is read again from its link when you
          come back to it. The only rows we keep longer are those in a report you save or a link you share.
        </p>
      </Section>

      <Section heading="How we protect it">
        <p>
          Connections are encrypted. Every request is checked against your sign-in, so you can open only your
          own files. No online service can promise perfect security, so please don't upload information you
          couldn't afford to have exposed. If a breach affects your information, we will tell you as the law
          requires.
        </p>
      </Section>

      <Section heading="Share links">
        <p>
          A file has no share link until you turn one on. While it is on, anyone who has the link can see
          the file's name, its row count and dates, and its main findings. If you also choose to show rows, we store up to five
          rows for each finding and show them there. Turning the link off deletes all of this, and that
          link never works again.
        </p>
      </Section>

      <Section heading="Monday email">
        <p>
          This is off until you turn it on for a linked Google Sheet. While it is on, we store your sign-in email
          address and the column you chose, read the sheet again each Monday, and email you a summary through
          Gmail. A GitHub service sends it for us, so your address and the summary pass through it. The rows
          we read are deleted from memory once the email is written. Turn it off in the app or with
          the unsubscribe link in any of these emails, and we delete the stored address and choice.
        </p>
      </Section>

      <Section heading="Private to your account">
        <p>
          Other users can't open your files, unless you turn on a share link. A linked Google Sheet is
          different: Google lets anyone with that sheet's link read it, whether or not you use Rowmira.
        </p>
      </Section>

      <Section heading="What the owner of Rowmira can see">
        <p>
          To run the service and stop misuse, the owner can see a list of accounts: email address, how you sign
          in, when you joined and last signed in, when you last opened a new file, and how many files, share links and Monday emails you have. That
          list doesn't show file names, links or rows. The owner can block an account.
        </p>
        <p>
          The owner can also open the database, which holds file details, saved reports and shared findings, but
          only does so to fix a problem or stop misuse.
        </p>
      </Section>

      <Section heading="How long we keep it, and deleting it">
        <p>
          We keep account and file details until you delete your account. To do that, open Settings from your picture and
          choose “Delete my account and data”. This removes your file details, reports, share links, Monday
          emails, profile picture and account. It can't be undone. If you used Rowmira as a guest and can't get back in, we may
          have no way to tell which guest account was yours.
        </p>
      </Section>

      <Section heading="Your rights">
        <p>
          Wherever you live, you can ask to see, correct, copy or delete your personal information, take back a
          permission you gave, or make a complaint. Email <MailLink />. Laws such as the GDPR in Europe and data
          protection law in India may also let you complain to your local authority.
        </p>
      </Section>

      <Section heading="Children">
        <p>Rowmira is not meant for anyone under 18. If a child has made an account, email us and we will delete it.</p>
      </Section>

      <Section heading="Cookies and browser storage">
        <p>
          Rowmira stores a few things in your browser: your sign-in, your light or dark choice, your profile picture, and a note that
          helps the page reload after an update. It uses no advertising or tracking cookies.
        </p>
      </Section>

      <Section heading="Changes to this policy">
        <p>When this policy changes, we update this page and the date at the top.</p>
      </Section>

      <Section heading="Contact">
        <p>
          Questions about this policy or your data? Email <MailLink />.
        </p>
      </Section>
    </Shell>
  );
}

function TermsOfService() {
  return (
    <Shell title="Terms of Service">
      <p>
        By using Rowmira, you agree to these terms. Please read them. They are short
        and in plain English.
      </p>

      <Section heading="The service">
        <p>
          Rowmira is free and provided “as is”, without warranties of any kind, express or implied. Findings are
          worked out by software and can be wrong or incomplete. Check the rows behind a finding before you act
          on it. Rowmira does not give financial, legal, tax or medical advice.
        </p>
      </Section>

      <Section heading="Your account">
        <p>
          You must be 18 or older. Keep your email and sign-in safe, because anyone who can use them can open
          your account. Tell us if you think someone else has.
        </p>
      </Section>

      <Section heading="Acceptable use">
        <p>Use Rowmira lawfully, and only with data you own or have the right to use. Don't:</p>
        <ul className="ml-5 list-disc space-y-1">
          <li>upload other people's personal information without the right to</li>
          <li>upload passwords, card numbers, health records or similar sensitive information</li>
          <li>try to open someone else's files or account, or get around the limits</li>
          <li>overload the service, or use it to spread harmful files or links</li>
        </ul>
        <p>We may limit or block an account that breaks these terms or puts the service or other people at risk.</p>
      </Section>

      <Section heading="Your files">
        <p>
          Your files stay yours. You allow Rowmira to process them only to provide the service. Keep your own
          copies, because Rowmira is not a backup and does not keep uploaded rows. If you turn on a share link,
          you decide who gets it and are responsible for what it shows.
        </p>
      </Section>

      <Section heading="Changes and availability">
        <p>
          The service may change, add or remove features, or experience downtime at any time without
          notice. We may also update these terms. The date at the top shows the latest version, and using
          Rowmira after a change means you accept it. You can stop and delete your account at any time.
        </p>
      </Section>

      <Section heading="Limitation of liability">
        <p>
          Rowmira and its author are not liable for any decisions you make based on the analysis, or
          for any loss or damage arising from your use of the service, to the maximum extent permitted
          by law. Nothing here takes away rights the law gives you.
        </p>
      </Section>

      <Section heading="Contact">
        <p>
          Questions about these terms? Email <MailLink />.
        </p>
      </Section>

    </Shell>
  );
}

export default function LegalPage({ kind }) {
  return kind === "terms" ? <TermsOfService /> : <PrivacyPolicy />;
}
