import * as React from "react";
import { Button } from "./button";
type CodeBlockVariant = "default" | "destructive";
declare function CodeBlock({ className, variant, size, ...props }: React.ComponentProps<"div"> & {
    variant?: CodeBlockVariant | null;
    size?: "default" | "sm";
}): React.JSX.Element;
declare function CodeBlockHeader({ className, ...props }: React.ComponentProps<"div">): React.JSX.Element;
declare function CodeBlockTitle({ className, ...props }: React.ComponentProps<"div">): React.JSX.Element;
declare function CodeBlockActions({ className, ...props }: React.ComponentProps<"div">): React.JSX.Element;
declare function CodeBlockCopyButton({ value, variant, size, className, onClick, ...props }: React.ComponentProps<typeof Button> & {
    value: string;
}): React.JSX.Element;
declare function CodeBlockContent({ className, children, style, wrap, lineNumbers, startLine, ...props }: React.ComponentProps<"pre"> & {
    wrap?: boolean;
    lineNumbers?: boolean;
    startLine?: number;
}): React.JSX.Element;
type CodeBlockLineVariant = "default" | "added" | "removed" | "highlighted";
declare function CodeBlockLine({ className, variant, children, ...props }: React.ComponentProps<"span"> & {
    variant?: CodeBlockLineVariant | null;
}): React.JSX.Element;
declare function CodeBlockFooter({ className, ...props }: React.ComponentProps<"div">): React.JSX.Element;
export { CodeBlock, CodeBlockHeader, CodeBlockTitle, CodeBlockActions, CodeBlockCopyButton, CodeBlockContent, CodeBlockLine, CodeBlockFooter, };
