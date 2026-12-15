"use client";

import { Toaster } from "sonner";
import { useTheme } from "@/hooks/use-theme";

export function ThemeToaster() {
  const { theme } = useTheme();
  return <Toaster theme={theme === "night" ? "dark" : "light"} richColors position="bottom-right"/>;
}
