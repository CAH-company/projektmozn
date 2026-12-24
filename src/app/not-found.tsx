import { SearchForm } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="wrap max-w-xl space-y-4 pt-8">
      <h1 className="text-3xl font-bold">Nie ma takiej strony</h1>
      <p className="text-mute">Adres mógł się zmienić. Poszukaj zawodnika albo klubu po nazwie.</p>
      <SearchForm />
    </div>
  );
}
