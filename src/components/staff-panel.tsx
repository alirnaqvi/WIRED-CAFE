"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { postJson } from "@/lib/client";
import { roleLabel, type Role } from "@/lib/roles";

type Person = { id: string; name: string; username: string; role: Role; active: boolean };

export function StaffPanel({ people, viewerRole }: { people: Person[]; viewerRole: Role }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("cashier");
  const [pending, setPending] = useState(false);

  return (
    <div className="grid gap-6">
      <form
        className="grid gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-2"
        onSubmit={async (event) => {
          event.preventDefault();
          setPending(true);
          try {
            await postJson("/api/staff", {
              action: "create",
              name,
              username,
              password,
              role: viewerRole === "developer" ? role : "cashier",
            });
            setName("");
            setUsername("");
            setPassword("");
            toast.success("Login created.");
            router.refresh();
          } catch (error) {
            toast.error(error instanceof Error ? error.message : "Could not add that person.");
          } finally {
            setPending(false);
          }
        }}
      >
        <div className="sm:col-span-2">
          <h2 className="font-display text-2xl">
            {viewerRole === "developer" ? "Add a person" : "Add a barista"}
          </h2>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="staff-name">Name</Label>
          <Input id="staff-name" value={name} onChange={(event) => setName(event.target.value)} required />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="staff-user">Username</Label>
          <Input id="staff-user" value={username} onChange={(event) => setUsername(event.target.value)} required />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="staff-pass">Password</Label>
          <Input id="staff-pass" type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={8} />
        </div>
        {viewerRole === "developer" ? (
          <div className="grid gap-1.5">
            <Label htmlFor="staff-role">Role</Label>
            <select id="staff-role" className="select" value={role} onChange={(event) => setRole(event.target.value as Role)}>
              <option value="cashier">Barista</option>
              <option value="superadmin">Superadmin</option>
              <option value="developer">Developer</option>
            </select>
          </div>
        ) : null}
        <Button type="submit" disabled={pending} className="sm:col-span-2 w-fit">
          Create login
        </Button>
      </form>
      <div className="overflow-x-auto rounded-2xl border">
        <table className="w-full text-sm">
          <thead className="text-left text-muted-foreground">
            <tr>
              <th className="px-3 py-2">Name</th>
              <th className="px-3 py-2">Username</th>
              <th className="px-3 py-2">Role</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {people.map((person) => (
              <PersonRow key={person.id} person={person} />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PersonRow({ person }: { person: Person }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);

  async function send(body: Record<string, unknown>) {
    setPending(true);
    try {
      await postJson("/api/staff", body);
      setPassword("");
      toast.success("Updated.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update that login.");
    } finally {
      setPending(false);
    }
  }

  return (
    <tr className="border-t">
      <td className="px-3 py-2">{person.name}</td>
      <td className="px-3 py-2">{person.username}</td>
      <td className="px-3 py-2">{roleLabel(person.role)}</td>
      <td className="px-3 py-2">{person.active ? "Active" : "Off"}</td>
      <td className="px-3 py-2">
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Input
            type="password"
            autoComplete="new-password"
            placeholder="New password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="w-36"
            aria-label={`New password for ${person.name}`}
          />
          <Button
            size="sm"
            variant="outline"
            disabled={pending || password.length < 8}
            onClick={() => send({ action: "password", id: person.id, password })}
          >
            Set password
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() => send({ action: "active", id: person.id, active: !person.active })}
          >
            {person.active ? "Turn off" : "Turn on"}
          </Button>
        </div>
      </td>
    </tr>
  );
}
