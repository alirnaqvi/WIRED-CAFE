"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { postJson } from "@/lib/client";

const SLOTS = [
  {
    role: "Developer",
    hint: "Keeps the system, the logins, and the activity log.",
    name: "Developer",
    username: "developer",
  },
  {
    role: "Superadmin",
    hint: "The owner. Sets prices, vendor deals, stock, and reports.",
    name: "Owner",
    username: "owner",
  },
  {
    role: "Barista",
    hint: "Takes payment at the counter and watches the drawer.",
    name: "Barista 1",
    username: "barista.1",
  },
  {
    role: "Barista",
    hint: "Same counter access as the other baristas.",
    name: "Barista 2",
    username: "barista.2",
  },
  {
    role: "Barista",
    hint: "Same counter access as the other baristas.",
    name: "Barista 3",
    username: "barista.3",
  },
];

export function SetupForm() {
  const router = useRouter();
  const [people, setPeople] = useState(
    SLOTS.map((slot) => ({ name: slot.name, username: slot.username, password: "" })),
  );
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  function update(index: number, key: "name" | "username" | "password", value: string) {
    setPeople((current) =>
      current.map((person, personIndex) =>
        personIndex === index ? { ...person, [key]: value } : person,
      ),
    );
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      await postJson("/api/setup", { people });
      router.push("/today");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Setup did not finish.");
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-5">
      <div>
        <h1 className="font-display text-4xl">Name the five people</h1>
        <p className="mt-2 max-w-xl text-sm text-muted-foreground">
          WIRED starts with one developer, one superadmin, and three baristas. Choose the
          passwords here. They are not stored in the app’s files.
        </p>
      </div>
      <div className="grid gap-4">
        {SLOTS.map((slot, index) => (
          <fieldset key={slot.username} className="grid gap-3 rounded-2xl border bg-card p-4">
            <legend className="px-1 text-sm font-medium">{slot.role}</legend>
            <p className="text-sm text-muted-foreground">{slot.hint}</p>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="grid gap-1.5">
                <Label htmlFor={`name-${index}`}>Name</Label>
                <Input
                  id={`name-${index}`}
                  value={people[index].name}
                  onChange={(event) => update(index, "name", event.target.value)}
                  required
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor={`user-${index}`}>Username</Label>
                <Input
                  id={`user-${index}`}
                  autoComplete="off"
                  value={people[index].username}
                  onChange={(event) => update(index, "username", event.target.value)}
                  required
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor={`pass-${index}`}>Password</Label>
                <Input
                  id={`pass-${index}`}
                  type="password"
                  autoComplete="new-password"
                  value={people[index].password}
                  onChange={(event) => update(index, "password", event.target.value)}
                  required
                  minLength={8}
                />
              </div>
            </div>
          </fieldset>
        ))}
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <Button type="submit" className="h-11 w-full sm:w-fit" disabled={pending}>
        {pending ? "Saving logins…" : "Create the five logins"}
      </Button>
    </form>
  );
}
