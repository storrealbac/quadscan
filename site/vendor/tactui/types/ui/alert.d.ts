import type * as React from "react";
type AlertVariantProps = {
    variant?: "default" | "destructive" | null;
};
declare function Alert({ className, variant, ...props }: React.ComponentProps<"div"> & AlertVariantProps): React.JSX.Element;
declare function AlertTitle({ className, ...props }: React.ComponentProps<"div">): React.JSX.Element;
declare function AlertDescription({ className, ...props }: React.ComponentProps<"div">): React.JSX.Element;
declare function AlertAction({ className, ...props }: React.ComponentProps<"div">): React.JSX.Element;
export { Alert, AlertAction, AlertDescription, AlertTitle };
