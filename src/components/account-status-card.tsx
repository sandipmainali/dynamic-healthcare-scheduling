import Link from "next/link";

type AccountStatusCardProps = {
  secondaryHref: string;
  secondaryLabel: string;
};

export function AccountStatusCard({ secondaryHref, secondaryLabel }: AccountStatusCardProps) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 lg:py-12">
      <section className="overflow-hidden rounded-3xl border border-amber-200 bg-white shadow-sm">
        <div className="border-b border-amber-100 bg-amber-50 px-6 py-5 sm:px-8">
          <div className="flex items-start gap-4">
            <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-100 text-xl text-amber-800">
              !
            </span>
            <div>
              <p className="text-sm font-semibold text-amber-800">Account activation pending</p>
              <h1 id="account-status-heading" className="mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
                Your account is awaiting activation
              </h1>
            </div>
          </div>
        </div>
        <div className="space-y-5 px-6 py-6 sm:px-8 sm:py-8">
          <p className="text-base leading-7 text-slate-700">
            Your professional profile has been received and is being reviewed by the clinic administration team.
            Clinical tools will become available after your account is approved.
          </p>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
            <h2 className="font-semibold text-slate-950">What happens next</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              You may continue updating your professional profile while it is under review. If you believe approval is delayed,
              please contact your department administrator or the clinic administration team.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/profile" className="inline-flex min-h-11 items-center justify-center rounded-lg bg-teal-800 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-900">
              Review professional profile
            </Link>
            <Link href={secondaryHref} className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50">
              {secondaryLabel}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
