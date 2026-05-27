import * as React from "react";

interface SlotProps extends React.HTMLAttributes<HTMLElement> {
  children?: React.ReactNode;
}

export const Slot = React.forwardRef<HTMLElement, SlotProps>(
  ({ children, ...props }, ref) => {
    if (React.isValidElement<Record<string, unknown>>(children)) {
      const childProps = children.props as Record<string, unknown>;
      return React.cloneElement(children, {
        ...props,
        ...childProps,
        ref,
        className: [props.className, childProps.className]
          .filter(Boolean)
          .join(" "),
      } as Record<string, unknown>);
    }
    return <>{children}</>;
  }
);

Slot.displayName = "Slot";
