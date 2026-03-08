import { useState } from "react";
import { Outlet } from "react-router-dom";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { AiAdvisor } from "@/components/AiAdvisor";
import { Button } from "@/components/ui/button";
import { Sparkles, Sun, Moon } from "lucide-react";
import { useTheme } from "@/hooks/useTheme";

const DashboardLayout = () => {
  const [aiOpen, setAiOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full">
        <AppSidebar />

        <div className="flex-1 flex flex-col">
          {/* Top bar */}
          <header className="h-12 flex items-center justify-between border-b border-border px-2 sm:px-4">
            <SidebarTrigger className="ml-0" />
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleTheme}
                className="h-8 w-8"
              >
                {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </Button>
              <Button
                variant={aiOpen ? "default" : "outline"}
                size="sm"
                onClick={() => setAiOpen(!aiOpen)}
                className="gap-2"
              >
                <Sparkles className="h-4 w-4" />
                <span className="hidden sm:inline">AI Advisor</span>
              </Button>
            </div>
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
  );
};

export default DashboardLayout;
