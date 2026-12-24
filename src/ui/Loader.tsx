"use client";
import dynamic from "next/dynamic";
import { Loading } from "./Hud";

export const Island = dynamic(() => import("./IslandGame"), { ssr: false, loading: Loading });
