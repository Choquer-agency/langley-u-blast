import type { HTMLAttributes } from "react";

export function ScrollArea(props: HTMLAttributes<HTMLDivElement>) {
  return <div {...props} style={{overflowY:"auto", ...props.style}} />;
}
