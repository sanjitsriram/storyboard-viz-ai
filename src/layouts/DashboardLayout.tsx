import { useState } from "react";
import { Outlet } from "react-router-dom";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { AiAdvisor } from "@/components/AiAdvisor";
import { Button } from "@/components/ui/button";
import { Sparkles } from "lucide-react";

const DashboardLayout = () => {
  const [aiOpen, setAiOpen] = useState(false);

  return (
    <div className="dark">
      <SidebarProvider>
        <div className="min-h-screen flex w-full">
          <AppSidebar />

          <div className="flex-1 flex flex-col">
            {/* Top bar */}
            <header className="h-12 flex items-center justify-between border-b border-border px-4">
              <SidebarTrigger className="ml-0" />
              <Button
                variant={aiOpen ? "default" : "outline"}
                size="sm"
                onClick={() => setAiOpen(!aiOpen)}
                className="gap-2"
              >
                <Sparkles className="h-4 w-4" />
                AI Advisor
              </Button>
            </header>

            {/* Content + AI panel */}
            <div className="flex flex-1 overflow-hidden">
              <main className="flex-1 overflow-auto">
                <Outlet />
              </main>
              <AiAdvisor open={aiOpen} onClose={() => setAiOpen(false)} />
            </div>
          </div>
        </div>
      </SidebarProvider>
    </div>
  );
};

export default DashboardLayout;
