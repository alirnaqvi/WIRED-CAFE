import { Suspense } from "react";
import { StaffPanel } from "@/components/staff-panel";
import { ADMIN_ROLES, requirePageUser } from "@/lib/auth";
import { listStaff } from "@/lib/staff";

export default function StaffPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading people…</p>}>
      <StaffBody />
    </Suspense>
  );
}

async function StaffBody() {
  const user = await requirePageUser(ADMIN_ROLES);
  const people = await listStaff(user);
  return (
    <div className="grid gap-4">
      <div>
        <h1 className="font-display text-4xl">People</h1>
        <p className="text-sm text-muted-foreground">
          Developer sees every login. Superadmin manages baristas. A turned-off login cannot sign in.
        </p>
      </div>
      <StaffPanel people={people} viewerRole={user.role} />
    </div>
  );
}
