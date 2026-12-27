"use client";
import dynamic from "next/dynamic";
import { online } from "../cloud";
import { keepOffline } from "../install";
import { Boot, Loading } from "./Gate";

const Game = dynamic(() => import("./IslandGame"), { ssr: false, loading: Loading });
keepOffline();
export const Island = () => (online ? <Boot><Game /></Boot> : <Game />);
