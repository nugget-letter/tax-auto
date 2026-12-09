import { toneClass, type Tone } from "@/lib/ui/tones";

export default function Badge({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${toneClass(tone)}`}>
      {children}
    </span>
  );
}
