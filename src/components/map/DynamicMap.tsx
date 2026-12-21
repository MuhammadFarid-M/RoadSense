"use client";
import dynamic from "next/dynamic";
import { Spinner } from "../ui";

/** Leaflet touches `window`, so it is only ever loaded in the browser. */
export const MapView = dynamic(() => import("./MapView"), { ssr: false, loading: () => <div className="grid h-full w-full place-items-center bg-brand-50"><Spinner label="Loading map…" /></div> });
