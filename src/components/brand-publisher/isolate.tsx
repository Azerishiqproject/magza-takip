"use client";

import { AlertTriangle } from "lucide-react";
import { Component, type ReactNode } from "react";
import { Button } from "./ui";

/**
 * Brand Publisher is a separate app that changes on its own schedule. Whatever it sends, a failure
 * while drawing it stays in here: without this, React would take down the whole of Mithra with it.
 */
export class Isolate extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="panel rounded-xl p-8 text-center">
        <AlertTriangle size={26} className="mx-auto text-warning" aria-hidden />
        <h2 className="mt-3 text-[15px] font-semibold">Brand Publisher gösterilemedi</h2>
        <p className="mx-auto mt-1 max-w-md text-[12px] leading-5 text-muted">Sorun yalnızca bu bölümde. Mithra&apos;nın diğer sayfaları ve verileri etkilenmedi.</p>
        <Button className="mt-5" onClick={() => this.setState({ failed: false })}>Yeniden dene</Button>
      </div>
    );
  }
}
