import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-full place-items-center px-6 text-center">
      <div>
        <p className="font-display text-5xl">WIRED</p>
        <h1 className="mt-4 font-display text-3xl">That page is not on the register.</h1>
        <Link href="/" className="mt-4 inline-block text-primary">
          Back to the door
        </Link>
      </div>
    </main>
  );
}
