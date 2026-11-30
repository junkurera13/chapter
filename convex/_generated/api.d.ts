/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as accounts from "../accounts.js";
import type * as chapterAgent from "../chapterAgent.js";
import type * as chapterValidators from "../chapterValidators.js";
import type * as connections from "../connections.js";
import type * as crons from "../crons.js";
import type * as goalValidators from "../goalValidators.js";
import type * as goals from "../goals.js";
import type * as http from "../http.js";
import type * as lib_auth from "../lib/auth.js";
import type * as lib_togetherUnlock from "../lib/togetherUnlock.js";
import type * as messaging from "../messaging.js";
import type * as people from "../people.js";
import type * as sharedExperiences from "../sharedExperiences.js";
import type * as waitlist from "../waitlist.js";
import type * as webExperiences from "../webExperiences.js";
import type * as webMemory from "../webMemory.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  accounts: typeof accounts;
  chapterAgent: typeof chapterAgent;
  chapterValidators: typeof chapterValidators;
  connections: typeof connections;
  crons: typeof crons;
  goalValidators: typeof goalValidators;
  goals: typeof goals;
  http: typeof http;
  "lib/auth": typeof lib_auth;
  "lib/togetherUnlock": typeof lib_togetherUnlock;
  messaging: typeof messaging;
  people: typeof people;
  sharedExperiences: typeof sharedExperiences;
  waitlist: typeof waitlist;
  webExperiences: typeof webExperiences;
  webMemory: typeof webMemory;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
