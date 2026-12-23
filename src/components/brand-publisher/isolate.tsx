"use client";

import { AlertTriangle } from "lucide-react";
import { Component, type ReactNode } from "react";
import { t } from "@/lib/brand-publisher/text";
import { Button } from "./ui";

/**
 * Brand Publisher is a separate app that changes on its own schedule. Whatever it sends, a failure
 * while drawing it stays in here: without this, React would take down the whole of Mithra with it.
 * Another section that shows an app of ours uses it the same way, under its own `title`.
 */
export class Isolate extends Component<{ children: ReactNode; title?: string }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="panel rounded-xl p-8 text-center">
        <AlertTriangle size={26} className="mx-auto text-warning" aria-hidden />
        <h2 className="mt-3 text-[15px] font-semibold">{this.props.title ?? t("Brand Publisher gösterilemedi")}</h2>
        <p className="mx-auto mt-1 max-w-md text-[12px] leading-5 text-muted">{t("Sorun yalnızca bu bölümde. Mithra'nın diğer sayfaları ve verileri etkilenmedi.")}</p>
        <Button className="mt-5" onClick={() => this.setState({ failed: false })}>{t("Yeniden dene")}</Button>
      </div>
    );
  }
}
