"use client";

import { useEffect } from "react";

/**
 * SecurityInitializer - Protects client-side code from inspection
 *
 * Features:
 * - Blocks DevTools (F12, Ctrl+Shift+I, Cmd+Option+I)
 * - Blocks View Source (Ctrl+U)
 * - Blocks Save (Ctrl+S) and Print (Ctrl+P)
 * - Blocks right-click context menu
 * - Detects DevTools opening via dimension monitoring
 * - Uses debugger statement interval to pause execution when DevTools opens
 *
 * Allows:
 * - Copy/Paste/Cut (Ctrl+C, Ctrl+V, Ctrl+X)
 * - Text selection
 * - Drag and drop (for file uploads)
 */
export default function SecurityInitializer() {
  useEffect(() => {
    // Only run in production
    if (process.env.NODE_ENV !== "production") {
      return;
    }

    // 1. Disable right-click context menu
    const handleContextMenu = (e: Event) => {
      e.preventDefault();
    };
    document.addEventListener("contextmenu", handleContextMenu);

    // 2. Block keyboard shortcuts
    const handleKeydown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const ctrl = e.ctrlKey;
      const meta = e.metaKey;
      const alt = e.altKey;

      // F12 - DevTools
      if (key === "f12") {
        e.preventDefault();
        return;
      }

      // Ctrl+Shift+I / Cmd+Option+I - DevTools
      if ((ctrl || meta) && alt && key === "i") {
        e.preventDefault();
        return;
      }

      // Ctrl+Shift+J / Cmd+Option+J - Console
      if ((ctrl || meta) && alt && key === "j") {
        e.preventDefault();
        return;
      }

      // Ctrl+Shift+C / Cmd+Option+C - Inspector
      if ((ctrl || meta) && alt && key === "c") {
        e.preventDefault();
        return;
      }

      // Ctrl+U - View Source
      if ((ctrl || meta) && key === "u") {
        e.preventDefault();
        return;
      }

      // Ctrl+S - Save
      if ((ctrl || meta) && key === "s") {
        e.preventDefault();
        return;
      }

      // Ctrl+P - Print
      if ((ctrl || meta) && key === "p") {
        e.preventDefault();
        return;
      }
    };
    document.addEventListener("keydown", handleKeydown);

    // 3. Detect DevTools via dimension monitoring
    const detectDevTools = () => {
      const widthThreshold = window.outerWidth - window.innerWidth > 160;
      const heightThreshold = window.outerHeight - window.innerHeight > 160;
      if (widthThreshold || heightThreshold) {
        document.body.style.display = "none";
      }
    };
    const devToolsInterval = setInterval(detectDevTools, 1000);

    // 4. Debugger statement loop - pauses execution when DevTools opens
    const debuggerInterval = setInterval(() => {
      // eslint-disable-next-line no-debugger
      debugger;
    }, 100);

    // Cleanup
    return () => {
      document.removeEventListener("contextmenu", handleContextMenu);
      document.removeEventListener("keydown", handleKeydown);
      clearInterval(devToolsInterval);
      clearInterval(debuggerInterval);
    };
  }, []);

  return null;
}
