import { ShortcutTitle } from "@/components/shortcut-title";

export default async function ShortcutPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  return (
    <main className="min-h-svh px-6 pt-24 pb-5">
      <ShortcutTitle key={id} id={id} />
    </main>
  );
}
