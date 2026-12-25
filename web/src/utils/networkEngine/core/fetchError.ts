import type { FetchConfig } from "../types/fetch";
import { ApiError } from "./apiError";

export class FetchError extends ApiError<FetchConfig> {
  constructor(
    message: string,
    options: {
      status?: number;
      response?: Response;
      data?: any;
      config?: FetchConfig;
    },
  ) {
    super(message, {
      ...options,
      type: "FetchError",
    });

    Object.setPrototypeOf(this, FetchError.prototype);
  }
}
