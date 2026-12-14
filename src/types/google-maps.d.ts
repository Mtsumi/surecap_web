declare namespace google.maps.places {
  class AutocompleteSessionToken {
    constructor();
  }

  class AutocompleteService {
    getPlacePredictions(
      request: {
        input: string;
        types?: string[];
        componentRestrictions?: { country: string | string[] };
        sessionToken?: AutocompleteSessionToken;
        language?: string;
      },
      callback: (
        predictions: Array<{
          place_id?: string;
          description?: string;
        }> | null,
        status: string
      ) => void
    ): void;
  }

  class PlacesService {
    constructor(attrContainer: HTMLDivElement);
    getDetails(
      request: {
        placeId: string;
        fields?: string[];
        sessionToken?: AutocompleteSessionToken;
        language?: string;
      },
      callback: (
        place: {
          formatted_address?: string;
          place_id?: string;
          address_components?: Array<{ long_name?: string; types?: string[] }>;
        } | null,
        status: string
      ) => void
    ): void;
  }
}

declare namespace google.maps {
  namespace places {
    class AutocompleteSessionToken {
      constructor();
    }
  }

  interface LatLngLiteral {
    lat: number;
    lng: number;
  }

  interface MapOptions {
    center?: LatLngLiteral;
    zoom?: number;
    mapTypeControl?: boolean;
    streetViewControl?: boolean;
    fullscreenControl?: boolean;
    clickableIcons?: boolean;
    gestureHandling?: string;
  }

  class Map {
    constructor(el: HTMLElement, opts?: MapOptions);
    fitBounds(bounds: LatLngBounds, padding?: number): void;
    setCenter(latlng: LatLngLiteral): void;
    setZoom(zoom: number): void;
  }

  interface MarkerLabel {
    text: string;
    color?: string;
    fontSize?: string;
    fontWeight?: string;
  }

  interface MarkerOptions {
    map?: Map | null;
    position?: LatLngLiteral;
    title?: string;
    label?: string | MarkerLabel;
  }

  class Marker {
    constructor(opts?: MarkerOptions);
    addListener(event: string, handler: () => void): { remove: () => void };
    setMap(map: Map | null): void;
  }

  class LatLngBounds {
    constructor();
    extend(point: LatLngLiteral): LatLngBounds;
    isEmpty(): boolean;
  }
}

declare const google: {
  maps: typeof google.maps & {
    places: typeof google.maps.places;
  };
};
