import type { Metadata } from "next";
import { LegalPage } from "@/src/components/legal-page";

export const metadata: Metadata = { title: "Privacy Policy | Himalayan Care Hospital" };

// Template wording: have the hospital's legal counsel review before go-live.
export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="October 2026">
      <section>
        <h2>What we collect</h2>
        <ul>
          <li>Account details: name, email address and the time you accepted our terms.</li>
          <li>Health-related information you provide: profile, appointment details, uploaded documents and clinician visit notes.</li>
          <li>Technical data needed to keep the service secure, such as sign-in events and a hashed device token if you choose to trust a device.</li>
        </ul>
      </section>
      <section>
        <h2>How we use it</h2>
        <p>To provide care and scheduling, send appointment notifications, process payments, protect accounts and meet legal obligations. We do not sell personal or health information.</p>
      </section>
      <section>
        <h2>Who can see it</h2>
        <p>Only you and the clinical and administrative staff involved in your care, on a need-to-know basis. Staff access is role-based, protected by two-step verification and recorded in audit logs. Payment card details are handled by our payment provider and never stored by us.</p>
      </section>
      <section>
        <h2>Cookies</h2>
        <p>We use essential cookies only: to keep you signed in and, for staff, to remember a verified device for 24 hours. We do not use advertising cookies.</p>
      </section>
      <section>
        <h2>Security and retention</h2>
        <p>Data is encrypted in transit and at rest. We keep records for as long as needed for care and as required by applicable law.</p>
      </section>
      <section>
        <h2>Your rights</h2>
        <p>You may ask to access or correct your information, or raise a privacy concern, by contacting the hospital administration desk.</p>
      </section>
    </LegalPage>
  );
}
