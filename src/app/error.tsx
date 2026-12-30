"use client";
import { Button, ErrorState } from "@/components/ui";
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <ErrorState message="This screen stopped working. Your saved work is still in this browser.">
      <Button onClick={reset}>Try again</Button>
    </ErrorState>
  );
}
