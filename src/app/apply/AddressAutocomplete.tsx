"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  ApiError,
  fetchAddressDetails,
  suggestAddresses,
  type AddressPrediction,
} from "@/lib/api";
import {
  extractCivicNumber,
  formattedAddressWithPostal,
  resolvePickedAddress,
} from "@/lib/canadianPostal";
import { Locale, t } from "@/lib/i18n";
import { moveSuggestionIndex } from "./addressSuggestNav";

type Props = {
  locale: Locale;
  label: string;
  value: string;
  onChange: (address: string, placeId?: string) => void;
  required?: boolean;
  inputClass: string;
  manualOnly?: boolean;
  /** Stable id per field — required when multiple autocompletes share a page. */
  fieldKey: string;
};

declare global {
  interface Window {
    google?: typeof google;
    __surecapMapsInit?: () => void;
  }
}

const MAPS_LOAD_ERROR = new Error("Failed to load Google Maps");
const SUGGEST_DEBOUNCE_MS = 300;
const MIN_QUERY_LEN = 3;

/** Shared readiness promise so concurrent callers await the callback, not script `load`. */
let mapsLoadPromise: Promise<void> | null = null;
let placesAttrDiv: HTMLDivElement | null = null;

function markMapsScriptFailed(script: HTMLScriptElement) {
  script.dataset.surecapMapsFailed = "1";
}

function loadGoogleMaps(apiKey: string): Promise<void> {
  if (window.google?.maps?.places) {
    return Promise.resolve();
  }

  const existing = document.querySelector<HTMLScriptElement>(
    'script[data-surecap-maps="1"]'
  );
  if (existing?.dataset.surecapMapsFailed === "1") {
    return Promise.reject(MAPS_LOAD_ERROR);
  }

  if (mapsLoadPromise) {
    return mapsLoadPromise;
  }

  mapsLoadPromise = new Promise<void>((resolve, reject) => {
    const settleOk = () => {
      if (window.google?.maps?.places) {
        resolve();
        return;
      }
      mapsLoadPromise = null;
      reject(MAPS_LOAD_ERROR);
    };
    const settleErr = (script: HTMLScriptElement) => {
      markMapsScriptFailed(script);
      mapsLoadPromise = null;
      reject(MAPS_LOAD_ERROR);
    };

    if (window.google?.maps?.places) {
      resolve();
      return;
    }

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[data-surecap-maps="1"]'
    );
    if (existingScript) {
      if (existingScript.dataset.surecapMapsFailed === "1") {
        settleErr(existingScript);
        return;
      }
      const previous = window.__surecapMapsInit;
      window.__surecapMapsInit = () => {
        previous?.();
        settleOk();
      };
      existingScript.addEventListener(
        "error",
        () => settleErr(existingScript),
        { once: true }
      );
      return;
    }

    window.__surecapMapsInit = () => settleOk();
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places&loading=async&callback=__surecapMapsInit`;
    script.async = true;
    script.dataset.surecapMaps = "1";
    script.onerror = () => settleErr(script);
    document.head.appendChild(script);
  });

  return mapsLoadPromise;
}

function newMapsSessionToken(): google.maps.places.AutocompleteSessionToken {
  return new google.maps.places.AutocompleteSessionToken();
}

function newServerSessionToken(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `sess-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function postalFromComponents(
  components: Array<{ long_name?: string; types?: string[] }> | undefined
): string | undefined {
  return components?.find((component) => component.types?.includes("postal_code"))
    ?.long_name;
}

function getPlacesAttrDiv(): HTMLDivElement {
  if (placesAttrDiv && placesAttrDiv.isConnected) return placesAttrDiv;
  placesAttrDiv = document.createElement("div");
  placesAttrDiv.setAttribute("aria-hidden", "true");
  placesAttrDiv.style.display = "none";
  document.body.appendChild(placesAttrDiv);
  return placesAttrDiv;
}

function clientPredict(
  query: string,
  opts: {
    sessionToken: google.maps.places.AutocompleteSessionToken;
    language: string;
  }
): Promise<AddressPrediction[]> {
  return new Promise((resolve, reject) => {
    const service = new google.maps.places.AutocompleteService();
    service.getPlacePredictions(
      {
        input: query,
        types: ["address"],
        componentRestrictions: { country: "ca" },
        sessionToken: opts.sessionToken,
        language: opts.language,
      },
      (predictions, status) => {
        if (status === "ZERO_RESULTS" || !predictions?.length) {
          resolve([]);
          return;
        }
        if (status !== "OK") {
          reject(new Error(`Places autocomplete status=${status}`));
          return;
        }
        resolve(
          predictions
            .filter((row) => row.place_id && row.description)
            .map((row) => ({
              place_id: row.place_id as string,
              description: row.description as string,
            }))
        );
      }
    );
  });
}

function clientPlaceDetails(
  placeId: string,
  opts: {
    sessionToken: google.maps.places.AutocompleteSessionToken;
    language: string;
  }
): Promise<{
  place_id: string;
  formatted_address: string;
  address_components?: Array<{ long_name?: string; types?: string[] }>;
}> {
  return new Promise((resolve, reject) => {
    const service = new google.maps.places.PlacesService(getPlacesAttrDiv());
    service.getDetails(
      {
        placeId,
        fields: ["place_id", "formatted_address", "address_components"],
        sessionToken: opts.sessionToken,
        language: opts.language,
      },
      (place, status) => {
        if (status !== "OK" || !place?.formatted_address) {
          reject(new Error(`Places details status=${status}`));
          return;
        }
        const formatted = formattedAddressWithPostal(
          place.formatted_address,
          postalFromComponents(place.address_components)
        );
        resolve({
          place_id: place.place_id || placeId,
          formatted_address: formatted,
          address_components: place.address_components,
        });
      }
    );
  });
}

export default function AddressAutocomplete({
  locale,
  label,
  value,
  onChange,
  required,
  inputClass,
  manualOnly = false,
  fieldKey,
}: Props) {
  const reactId = useId();
  const inputId = `${fieldKey}-${reactId.replace(/:/g, "")}`;
  const listId = `${inputId}-list`;
  const inputRef = useRef<HTMLInputElement>(null);
  const onChangeRef = useRef(onChange);
  const debounceRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const serverSessionTokenRef = useRef(newServerSessionToken());
  const mapsSessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(
    null
  );
  const skipSuggestRef = useRef(false);
  /** Skip blur→prop sync after a list pick (blur often wins the race on mobile). */
  const suppressBlurSyncRef = useRef(false);
  const blurSyncTimeoutRef = useRef<number | null>(null);
  const [mapsReady, setMapsReady] = useState(false);
  const [mapsFailed, setMapsFailed] = useState(false);
  const [predictions, setPredictions] = useState<AddressPrediction[]>([]);
  const [listOpen, setListOpen] = useState(false);
  const [suggestError, setSuggestError] = useState(false);
  const [missingStreetNumber, setMissingStreetNumber] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  const useClientPlaces = Boolean(apiKey && mapsReady && !mapsFailed && !manualOnly);
  const useSuggestUi = !manualOnly;

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    return () => {
      if (blurSyncTimeoutRef.current != null) {
        window.clearTimeout(blurSyncTimeoutRef.current);
      }
    };
  }, []);

  const syncInputFromProp = useCallback(() => {
    const el = inputRef.current;
    if (!el || el.value === value) return;
    el.value = value;
  }, [value]);

  useEffect(() => {
    if (document.activeElement === inputRef.current) return;
    syncInputFromProp();
  }, [syncInputFromProp]);

  // Prefer browser Places AutocompleteService; fall back to API if Maps fails.
  useEffect(() => {
    if (!apiKey || manualOnly) {
      setMapsReady(false);
      if (manualOnly) setMapsFailed(false);
      return;
    }
    let cancelled = false;
    void loadGoogleMaps(apiKey)
      .then(() => {
        if (cancelled) return;
        mapsSessionTokenRef.current = newMapsSessionToken();
        setMapsReady(true);
        setMapsFailed(false);
      })
      .catch(() => {
        if (cancelled) return;
        setMapsReady(false);
        setMapsFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [apiKey, manualOnly, fieldKey]);

  useEffect(() => {
    if (!useSuggestUi) {
      setPredictions([]);
      setListOpen(false);
      return;
    }
    if (skipSuggestRef.current) {
      skipSuggestRef.current = false;
      return;
    }
    // Wait for Maps when a browser key exists (avoid a flash of server calls).
    if (apiKey && !mapsFailed && !mapsReady) {
      return;
    }

    const query = value.trim();
    if (query.length < MIN_QUERY_LEN) {
      setPredictions([]);
      setListOpen(false);
      setSuggestError(false);
      return;
    }

    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(() => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const applyPredictions = (rows: AddressPrediction[]) => {
        if (controller.signal.aborted) return;
        setPredictions(rows);
        setListOpen(rows.length > 0);
        setActiveIndex(-1);
        setSuggestError(false);
      };

      const failSuggest = () => {
        if (controller.signal.aborted) return;
        setPredictions([]);
        setListOpen(false);
        setSuggestError(true);
      };

      const runServerSuggest = () =>
        suggestAddresses(query, {
          sessionToken: serverSessionTokenRef.current,
          language: locale,
        }).then((data) => applyPredictions(data.predictions ?? []));

      if (useClientPlaces && window.google?.maps?.places) {
        if (!mapsSessionTokenRef.current) {
          mapsSessionTokenRef.current = newMapsSessionToken();
        }
        void clientPredict(query, {
          sessionToken: mapsSessionTokenRef.current,
          language: locale,
        })
          .then(applyPredictions)
          .catch(() => {
            // Browser key restricted / quota — use API suggest for this query.
            void runServerSuggest().catch(failSuggest);
          });
        return;
      }

      void runServerSuggest().catch(failSuggest);
    }, SUGGEST_DEBOUNCE_MS);

    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
      abortRef.current?.abort();
    };
  }, [
    useSuggestUi,
    useClientPlaces,
    apiKey,
    mapsFailed,
    mapsReady,
    value,
    locale,
  ]);

  const pickPrediction = async (prediction: AddressPrediction) => {
    suppressBlurSyncRef.current = true;
    if (blurSyncTimeoutRef.current != null) {
      window.clearTimeout(blurSyncTimeoutRef.current);
      blurSyncTimeoutRef.current = null;
    }

    const commit = (formatted: string, placeId: string, hasCivic: boolean) => {
      skipSuggestRef.current = true;
      if (inputRef.current) inputRef.current.value = formatted;
      setMissingStreetNumber(!hasCivic);
      onChange(formatted, placeId);
      setPredictions([]);
      setListOpen(false);
      setSuggestError(false);
    };

    try {
      if (useClientPlaces && window.google?.maps?.places) {
        if (!mapsSessionTokenRef.current) {
          mapsSessionTokenRef.current = newMapsSessionToken();
        }
        const details = await clientPlaceDetails(prediction.place_id, {
          sessionToken: mapsSessionTokenRef.current,
          language: locale,
        });
        mapsSessionTokenRef.current = newMapsSessionToken();
        const resolved = resolvePickedAddress({
          detailsFormatted: details.formatted_address,
          predictionDescription: prediction.description,
          components: details.address_components,
        });
        commit(resolved.formatted, details.place_id, resolved.hasCivic);
        return;
      }

      const details = await fetchAddressDetails(prediction.place_id, {
        sessionToken: serverSessionTokenRef.current,
        language: locale,
      });
      serverSessionTokenRef.current = newServerSessionToken();
      const resolved = resolvePickedAddress({
        detailsFormatted: details.formatted_address,
        predictionDescription: prediction.description,
      });
      commit(resolved.formatted, details.place_id, resolved.hasCivic);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const incomplete =
        (error instanceof ApiError && error.status === 400) ||
        /street number/i.test(message);
      // Server details often 400 on route-only place_ids; if the tapped row
      // text has a civic, keep that text + place_id instead of failing.
      if (incomplete && extractCivicNumber(prediction.description)) {
        const resolved = resolvePickedAddress({
          detailsFormatted: prediction.description,
          predictionDescription: prediction.description,
        });
        commit(resolved.formatted, prediction.place_id, resolved.hasCivic);
        return;
      }
      if (incomplete) {
        setMissingStreetNumber(true);
        setSuggestError(false);
        if (inputRef.current) inputRef.current.value = prediction.description;
        onChange(prediction.description, "");
        setPredictions([]);
        setListOpen(false);
      } else {
        setSuggestError(true);
      }
    }
  };

  const showManualHint = manualOnly;

  return (
    <label className="relative block text-sm text-[#57534e]" htmlFor={inputId}>
      {label}
      <input
        id={inputId}
        ref={inputRef}
        type="text"
        required={required}
        role="combobox"
        aria-expanded={useSuggestUi && listOpen}
        aria-controls={useSuggestUi ? listId : undefined}
        aria-autocomplete={useSuggestUi ? "list" : undefined}
        autoComplete={useSuggestUi ? "off" : "street-address"}
        defaultValue={value}
        onChange={(e) => {
          const next = e.target.value;
          setMissingStreetNumber(false);
          onChange(next);
          if (useSuggestUi) setListOpen(true);
        }}
        onBlur={() => {
          if (blurSyncTimeoutRef.current != null) {
            window.clearTimeout(blurSyncTimeoutRef.current);
          }
          blurSyncTimeoutRef.current = window.setTimeout(() => {
            blurSyncTimeoutRef.current = null;
            setListOpen(false);
            if (suppressBlurSyncRef.current) {
              suppressBlurSyncRef.current = false;
              return;
            }
            syncInputFromProp();
          }, 300);
        }}
        onFocus={() => {
          if (useSuggestUi && predictions.length) setListOpen(true);
        }}
        onKeyDown={(e) => {
          if (!useSuggestUi || !listOpen || predictions.length === 0) return;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            const key = e.key;
            setActiveIndex((index) =>
              moveSuggestionIndex(index, key, predictions.length)
            );
          } else if (e.key === "Enter" && activeIndex >= 0) {
            e.preventDefault();
            void pickPrediction(predictions[activeIndex]);
          } else if (e.key === "Escape") {
            setListOpen(false);
          }
        }}
        className={inputClass}
        placeholder={
          showManualHint
            ? t(locale, "addressManualHint")
            : t(locale, "addressPickHint")
        }
      />
      {useSuggestUi && listOpen && predictions.length > 0 ? (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-md border border-[#e7e5e4] bg-white py-1 shadow-md"
        >
          {predictions.map((prediction, index) => (
            <li
              key={prediction.place_id}
              role="option"
              aria-selected={index === activeIndex}
            >
              <button
                type="button"
                className={`block w-full px-3 py-2 text-left text-sm ${
                  index === activeIndex ? "bg-[#f5f5f4]" : "hover:bg-[#f5f5f4]"
                }`}
                onMouseDown={(event) => {
                  event.preventDefault();
                  void pickPrediction(prediction);
                }}
              >
                {prediction.description}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {!manualOnly ? (
        <span className="mt-1 block text-xs text-[#78716c]">
          {t(locale, "addressStreetNumberHint")}
        </span>
      ) : null}
      {missingStreetNumber ? (
        <p className="mt-1 text-xs text-[#b45309]" role="alert">
          {t(locale, "validationAddressMissingStreetNumber")}
        </p>
      ) : null}
      {suggestError && useSuggestUi ? (
        <p className="mt-1 text-xs text-[#78716c]">
          {t(locale, "addressSuggestionsUnavailable")}
        </p>
      ) : null}
    </label>
  );
}
