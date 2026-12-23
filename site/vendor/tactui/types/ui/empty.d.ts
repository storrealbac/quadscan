import type * as React from "react";
declare function Empty({ className, ...props }: React.ComponentProps<"div">): React.JSX.Element;
declare function EmptyHeader({ className, ...props }: React.ComponentProps<"div">): React.JSX.Element;
type EmptyMediaVariantProps = {
    variant?: "default" | "icon" | null;
};
declare function EmptyMedia({ className, variant, ...props }: React.ComponentProps<"div"> & EmptyMediaVariantProps): React.JSX.Element;
declare function EmptyTitle({ className, ...props }: React.ComponentProps<"div">): React.JSX.Element;
declare function EmptyDescription({ className, ...props }: React.ComponentProps<"p">): React.JSX.Element;
declare function EmptyContent({ className, ...props }: React.ComponentProps<"div">): React.JSX.Element;
export { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle, };
