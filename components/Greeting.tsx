import { Key } from "./Key";
import { Panel } from "./Panel";

/** The first screen: a line of text and the button that turns the monitor on. */
export function Greeting({ children }: { children: string }) {
  return (
    <Panel section="boot" isFirst>
      <p>{children}</p>
      <Key data-action="power">Turn on</Key>
    </Panel>
  );
}
