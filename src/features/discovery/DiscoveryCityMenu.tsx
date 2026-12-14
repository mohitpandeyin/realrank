"use client";

import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Check, ChevronDown, MapPin, Plus } from "lucide-react";
import { useEffect, useRef } from "react";
import { CityOpening } from "@/features/listing-entry/CityOpening";
import { discoveryCityCookie, type LiveCityOption } from "./city-preference";
import styles from "./DiscoveryHome.module.css";

function rememberCity(slug: string) {
  document.cookie = `${discoveryCityCookie}=${encodeURIComponent(slug)}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
}

export function DiscoveryCityMenu({
  current,
  cities,
}: {
  current: LiveCityOption;
  cities: LiveCityOption[];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    rememberCity(current.slug);
  }, [current.slug]);
  const options = cities.length ? cities : [current];
  return (
    <>
      <DropdownMenu.Root modal={false}>
        <DropdownMenu.Trigger
          className={styles.rrCityButton}
          ref={trigger}
          aria-label={`Current city: ${current.name}`}
        >
          <MapPin size={15} aria-hidden="true" />
          <span>{current.name}</span>
          <ChevronDown size={14} aria-hidden="true" />
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            className={styles.rrCityMenu}
            align="end"
            sideOffset={7}
            collisionPadding={14}
          >
            {options.map((city) => (
              <DropdownMenu.Item key={city.slug} className={styles.rrCityOption} asChild>
                <a
                  href={city.slug === "indore" ? "/" : `/${city.slug}`}
                  aria-current={city.slug === current.slug ? "true" : undefined}
                  onClick={(event) => {
                    if (
                      event.button === 0 &&
                      !event.ctrlKey &&
                      !event.metaKey &&
                      !event.shiftKey &&
                      !event.altKey
                    )
                      rememberCity(city.slug);
                  }}
                >
                  <span>{city.name}</span>
                  {city.slug === current.slug && <Check size={15} aria-hidden="true" />}
                </a>
              </DropdownMenu.Item>
            ))}
            <DropdownMenu.Separator className={styles.rrCitySeparator} />
            <DropdownMenu.Item
              className={`${styles.rrCityOption} ${styles.rrCityAdd}`}
              onSelect={() => {
                requestAnimationFrame(() => dialog.current?.showModal());
              }}
            >
              <span>Add a city</span>
              <Plus size={15} aria-hidden="true" />
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      <CityOpening dialog={dialog} onClose={() => trigger.current?.focus()} />
    </>
  );
}
