import { useEffect, useState } from "react";

export type View = "generator" | "kohonen" | "odmiana";

export interface Route {
  view: View;
  params: URLSearchParams;
}

const VIEWS: View[] = ["generator", "kohonen", "odmiana"];

export function parseHash(hash: string): Route {
  const [name, query = ""] = hash.replace(/^#/, "").split("?");
  const view = (VIEWS as string[]).includes(name) ? (name as View) : "generator";
  return { view, params: new URLSearchParams(query) };
}

export function href(view: View, params?: Record<string, string>): string {
  const query = params ? new URLSearchParams(params).toString() : "";
  return `#${view}${query ? `?${query}` : ""}`;
}

export function navigate(view: View, params?: Record<string, string>) {
  location.hash = href(view, params);
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseHash(location.hash));
  useEffect(() => {
    const onHash = () => setRoute(parseHash(location.hash));
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  return route;
}
