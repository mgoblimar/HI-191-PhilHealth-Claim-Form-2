"use client";

import { useState } from "react";
import PartOne from "./PartOne";
import PartFour from "./PartFour";
import { sampleFacility, validatePartFour, type PartFourData } from "./types";

export default function NewClaimPage() {
  const [partFour, setPartFour] = useState<PartFourData>({
    representativeName: "",
    designation: "",
    dateSigned: "",
  });
  const [messages, setMessages] = useState<string[]>([]);

  function check() {
    const errors = validatePartFour(partFour);
    setMessages(errors.length ? errors : ["Part IV is complete. Nothing is saved yet."]);
  }

  return (
    <main className="mx-auto my-6 w-full max-w-3xl bg-white text-black [color-scheme:light]">
      <h1 className="p-4 text-2xl font-bold">Create new claim (CF2)</h1>
      <PartOne facility={sampleFacility} />
      {/* Parts II and III go here */}
      <PartFour value={partFour} onChange={setPartFour} />
      <div className="p-4">
        <button onClick={check} className="rounded bg-green-900 px-4 py-2 text-white">
          Check Part IV
        </button>
        <ul aria-live="polite" className="mt-2">
          {messages.map((m) => <li key={m}>{m}</li>)}
        </ul>
      </div>
    </main>
  );
}
