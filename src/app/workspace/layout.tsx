import type { Metadata } from "next";
import { Sidebar } from "@/components/Sidebar";
import { StoreProvider } from "@/lib/store";

export const metadata: Metadata = { title: "Workspace" };

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <StoreProvider>
      <div className="lg:flex">
        <Sidebar />
        <main id="main" className="min-w-0 flex-1 px-4 py-6 sm:px-8 lg:py-10">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </StoreProvider>
  );
}
