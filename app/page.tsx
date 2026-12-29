import { Greeting } from "@/components/Greeting";
import { EVENT_DATA, homeMetadata } from "./metadata";

export const metadata = homeMetadata;

/** The rest of the home page is in the layout. */
export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(EVENT_DATA) }}
      />
      <Greeting>Someone is in there.</Greeting>
    </>
  );
}
