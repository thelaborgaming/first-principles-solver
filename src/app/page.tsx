import { Workspace } from "@/components/workflow/Workspace";

export default function Home() {
  return (
    <>
      <h1>First Principles Solver</h1>
      <p className="mt-3 mb-8 text-muted">Separate what you know from what you assume, then rebuild from there.</p>
      <Workspace />
    </>
  );
}
