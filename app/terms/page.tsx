import type { Metadata } from "next";
import { LegalPage } from "@/src/components/legal-page";

export const metadata: Metadata = { title: "Terms and Conditions | Himalayan Care Hospital" };

// Template wording: have the hospital's legal counsel review before go-live.
export default function TermsPage() {
  return (
    <LegalPage title="Terms and Conditions" updated="October 2026">
      <section>
        <h2>1. About this service</h2>
        <p>This online portal lets patients of Himalayan Care Hospital book and manage appointments, receive notifications, share documents with their care team and read finalized visit notes. By creating an account you agree to these terms.</p>
      </section>
      <section>
        <h2>2. Not for emergencies</h2>
        <p>The portal is not monitored for urgent medical needs. In an emergency call 102 or go to the nearest emergency department. Online booking does not replace clinical advice.</p>
      </section>
      <section>
        <h2>3. Your account</h2>
        <ul>
          <li>Provide accurate information and keep your contact details current.</li>
          <li>Keep your password confidential and use a unique password. You are responsible for activity under your account.</li>
          <li>Tell us immediately if you suspect unauthorised access.</li>
          <li>Staff accounts are issued by invitation only and protected by two-step verification.</li>
        </ul>
      </section>
      <section>
        <h2>4. Appointments and payments</h2>
        <p>Appointment slots are held for a limited time while you complete booking. Fees, cancellation windows and refund rules shown at checkout apply to your booking. The hospital may reschedule or cancel an appointment for clinical or operational reasons and will notify you.</p>
      </section>
      <section>
        <h2>5. Acceptable use</h2>
        <p>Do not attempt to access other people&apos;s information, disrupt the service, upload malicious files or use the portal for any unlawful purpose. We may suspend accounts that breach these terms.</p>
      </section>
      <section>
        <h2>6. Changes and contact</h2>
        <p>We may update these terms and will record the version you accepted. Questions can be sent to the hospital administration desk.</p>
      </section>
    </LegalPage>
  );
}
