import Image from "next/image";
import { ROUTES, SITE } from "@/content/site";
import { Key } from "./Key";
import { SignUpKey } from "./SignUpKey";

export function Header() {
  return (
    <header id="header" className="header" data-tone="dark">
      <a className="logo" href={ROUTES.home} aria-label={`${SITE.name}, back to the start`}>
        <Image src="/brand/logo.svg" alt="" width={176} height={51} priority unoptimized />
      </a>
      <div className="header-tools">
        <button
          className="play-button"
          type="button"
          data-action="autoplay"
          data-play
          aria-pressed="false"
          aria-label="Auto scroll"
        >
          <i />
        </button>
        <button
          id="sound-button"
          className="sound-button"
          type="button"
          data-action="sound"
          aria-pressed="false"
          aria-label="Sound"
        >
          <i />
          <i />
          <i />
          <i />
        </button>
        <Key id="menu-button" size="small" tone="ink" data-action="menu" aria-expanded="false">
          <i className="menu-icon" />
          <span id="menu-label">Menu</span>
        </Key>
        <SignUpKey size="small" />
      </div>
    </header>
  );
}
