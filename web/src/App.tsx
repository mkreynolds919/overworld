import { useState } from "react";
import type { GameSummary } from "./api/types";
import { SearchBox } from "./search/SearchBox";

export default function App() {
  const [picked, setPicked] = useState<GameSummary | null>(null);
  return (
    <main style={{ padding: 32 }}>
      <SearchBox onPick={setPicked} />
      {picked && <p>Picked: {picked.display_name} (id {picked.id})</p>}
    </main>
  );
}