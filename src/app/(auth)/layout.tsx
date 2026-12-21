import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { homePathFor } from "@/lib/roles";
import { Logo } from "@/components/Logo";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const u = await getCurrentUser();
  if (u) redirect(homePathFor(u.role));
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-navy lg:block">
        <div className="absolute inset-0 bg-cover bg-center opacity-90" style={{ backgroundImage: "url(/hero-road.svg)" }} />
        <div className="absolute inset-0 bg-gradient-to-t from-navy via-navy/60 to-transparent" />
        <div className="relative flex h-full flex-col justify-between p-10 text-white">
          <Logo light />
          <div>
            <h2 className="max-w-md text-4xl font-extrabold leading-tight">Detect. Report. Track.<br />Make roads safer.</h2>
            <p className="mt-3 max-w-md text-sky-100">Citizens, vehicle owners and road authorities working from one shared, live picture of road damage.</p>
          </div>
        </div>
      </div>
      <div className="flex items-center justify-center p-5 sm:p-10">
        <div className="w-full max-w-md">
          <Logo className="mb-6 lg:hidden" />
          {children}
        </div>
      </div>
    </div>
  );
}
