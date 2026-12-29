"use client";

import Link from "next/link";
import { Menu } from "lucide-react";
import { useRef } from "react";

export function MobileSiteMenu({ links }: { links: { href: string; label: string }[] }) {
  const panel = useRef<HTMLDivElement>(null);
  return (
    <div className="mobile-site-menu 2xl:hidden">
      <button type="button" popoverTarget="clinic-mobile-menu" aria-label="Menu">
        <Menu size={22} aria-hidden />
      </button>
      <div id="clinic-mobile-menu" popover="auto" ref={panel}>
        <nav aria-label="Menu">
          {links.map(({ href, label }) => (
            <Link key={href} href={href} onClick={() => panel.current?.hidePopover()}>
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}
