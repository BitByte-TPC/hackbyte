import { SITE } from "@/content/site";
import { SignUpKey } from "./SignUpKey";

/** Shown when the 3D cannot run: no WebGL, or a file that did not arrive. */
export function Fallback() {
  return (
    <div className="fallback">
      <h2>{SITE.name}</h2>
      <p>36 hours of hacking at IIITDM Jabalpur, 2 to 4 April 2027. Free to enter.</p>
      <p>The 3D part of this site did not start in your browser. Signing up still works.</p>
      <p>
        <SignUpKey />
      </p>
    </div>
  );
}
