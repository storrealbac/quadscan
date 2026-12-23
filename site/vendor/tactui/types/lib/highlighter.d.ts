import type * as React from "react";
import { type GrammarState } from "shiki/core";
export declare function loadHighlighter(language: string): Promise<{
    highlight(code: string, state?: GrammarState): {
        lines: React.JSX.Element[][];
        state: GrammarState | undefined;
    };
} | null>;
export declare function highlightCode(code: string, language: string): Promise<React.JSX.Element[][] | null>;
