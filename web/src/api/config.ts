import { makeGetJson } from "./http";

export const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";
export const getJson = makeGetJson(API_URL);