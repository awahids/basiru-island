"use client";
import dynamic from "next/dynamic";
import { online } from "../cloud";
import { Boot, Loading } from "./Gate";

const Game = dynamic(() => import("./IslandGame"), { ssr: false, loading: Loading });
export const Island = () => (online ? <Boot><Game /></Boot> : <Game />);
